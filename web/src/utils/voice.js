// voice.js: low-latency, non-overlapping voice-over playback (Web Audio API + HTMLAudio fallback)
import { getEffectiveVoiceVolume, subscribeUserSettings } from './userSettings.js'
import { VOICE_ASSET_VERSION, VOICE_FILES, voiceCueForCard } from './voiceManifest.js'

const DEFAULT_VOLUME = 1
const DEDUPE_WINDOW_MS = 250
const PRIORITY_PROTECT_MS = 350

function voiceUrl(cue) {
  const base = VOICE_FILES[cue]
  return base ? `${base}?v=${VOICE_ASSET_VERSION}` : ''
}

let audioCtx = null
const bufferCache = new Map() // cue -> AudioBuffer
const inflightLoads = new Map() // cue -> Promise<AudioBuffer | null>
const failedDecodeCues = new Set()

let playToken = 0
let activeSource = null
let activeGain = null
let activeAudioEl = null
let activeCue = ''
let activePriority = 0
let activeStartedAt = 0
let isLoadingActive = false

let pendingTimer = null
let pendingCue = ''
let pendingPriority = 0
let pendingScheduledAt = 0

let lastTriggered = { cue: '', at: 0 }
let activeBaseVolume = DEFAULT_VOLUME

function clampVolume(v) {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : DEFAULT_VOLUME
  return Math.max(0, Math.min(1, n))
}

function resolvedVoiceVolume(baseVolume = DEFAULT_VOLUME) {
  return clampVolume(baseVolume) * getEffectiveVoiceVolume()
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!audioCtx) {
    try {
      audioCtx = new AC()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function clearPendingTimer() {
  if (pendingTimer !== null) {
    clearTimeout(pendingTimer)
    pendingTimer = null
  }
  pendingCue = ''
  pendingPriority = 0
  pendingScheduledAt = 0
}

function stopActivePlayback() {
  if (activeSource) {
    const src = activeSource
    activeSource = null
    try {
      src.onended = null
      src.stop(0)
    } catch { /* ignore already-stopped source */ }
    try {
      src.disconnect()
    } catch { /* ignore */ }
  }
  if (activeGain) {
    const gain = activeGain
    activeGain = null
    try {
      gain.disconnect()
    } catch { /* ignore */ }
  }
  if (activeAudioEl) {
    const el = activeAudioEl
    activeAudioEl = null
    try {
      el.onended = null
      el.onerror = null
      el.pause()
      el.currentTime = 0
    } catch { /* ignore */ }
  }
  activeCue = ''
  activePriority = 0
  activeStartedAt = 0
  isLoadingActive = false
}

export function stopVoice() {
  clearPendingTimer()
  playToken += 1
  stopActivePlayback()
  lastTriggered = { cue: '', at: 0 }
}

export function warmUpVoice() {
  if (getEffectiveVoiceVolume() <= 0.001) return
  getAudioContext()
}

function loadCueBuffer(cue, ac) {
  if (bufferCache.has(cue)) {
    return Promise.resolve(bufferCache.get(cue))
  }
  if (failedDecodeCues.has(cue)) {
    return Promise.resolve(null)
  }
  const existing = inflightLoads.get(cue)
  if (existing) return existing

  const url = voiceUrl(cue)
  if (!url || typeof fetch !== 'function') {
    return Promise.resolve(null)
  }

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.arrayBuffer()
    })
    .then((arrayBuf) => {
      if (!ac || typeof ac.decodeAudioData !== 'function') {
        return null
      }
      return ac.decodeAudioData(arrayBuf.slice(0))
    })
    .then((decoded) => {
      if (decoded) {
        bufferCache.set(cue, decoded)
        return decoded
      }
      failedDecodeCues.add(cue)
      return null
    })
    .catch(() => {
      failedDecodeCues.add(cue)
      return null
    })
    .finally(() => {
      inflightLoads.delete(cue)
    })

  inflightLoads.set(cue, promise)
  return promise
}

function playWebAudioBuffer(ac, buffer, baseVolume, token) {
  const eff = resolvedVoiceVolume(baseVolume)
  if (token !== playToken || eff <= 0.001) return
  try {
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {})
    }
    const src = ac.createBufferSource()
    src.buffer = buffer
    const gain = ac.createGain()
    gain.gain.setValueAtTime(eff, ac.currentTime)
    src.connect(gain)
    gain.connect(ac.destination)

    activeSource = src
    activeGain = gain
    activeBaseVolume = clampVolume(baseVolume)
    isLoadingActive = false

    src.onended = () => {
      if (activeSource === src) {
        activeSource = null
        activeGain = null
        activeCue = ''
        activePriority = 0
        activeStartedAt = 0
      }
      try { gain.disconnect() } catch { /* ignore */ }
    }
    src.start(0)
  } catch {
    if (token === playToken) {
      isLoadingActive = false
    }
  }
}

function playHtmlAudioFallback(url, baseVolume, token) {
  const eff = resolvedVoiceVolume(baseVolume)
  if (token !== playToken || eff <= 0.001 || typeof Audio === 'undefined') {
    if (token === playToken) {
      isLoadingActive = false
    }
    return
  }
  try {
    const audio = new Audio(url)
    audio.volume = eff
    activeAudioEl = audio
    activeBaseVolume = clampVolume(baseVolume)
    isLoadingActive = false

    const clearIfCurrent = () => {
      if (activeAudioEl === audio) {
        activeAudioEl = null
        activeCue = ''
        activePriority = 0
        activeStartedAt = 0
      }
    }
    audio.onended = clearIfCurrent
    audio.onerror = clearIfCurrent
    const p = audio.play()
    if (p && typeof p.catch === 'function') {
      p.catch(clearIfCurrent)
    }
  } catch {
    if (token === playToken) {
      isLoadingActive = false
    }
  }
}

function isProtectedByHigherPriority(priority, now, delayMs = 0) {
  const effectiveTime = now + delayMs
  const active = Boolean(activeSource || activeAudioEl || isLoadingActive)
  if (active && activePriority > priority && (effectiveTime - activeStartedAt) < PRIORITY_PROTECT_MS) {
    return true
  }
  if (pendingTimer !== null && pendingPriority > priority) {
    return true
  }
  return false
}

function startCueNow(cue, { priority = 1, volume = DEFAULT_VOLUME } = {}) {
  if (getEffectiveVoiceVolume() <= 0.001) return false
  const url = voiceUrl(cue)
  if (!url) return false

  const now = Date.now()
  const active = Boolean(activeSource || activeAudioEl || isLoadingActive)
  if (active && activePriority > priority && (now - activeStartedAt) < PRIORITY_PROTECT_MS) {
    return false
  }

  stopActivePlayback()
  playToken += 1
  const token = playToken

  activeCue = cue
  activePriority = priority
  activeStartedAt = now
  activeBaseVolume = clampVolume(volume)
  isLoadingActive = true

  const ac = failedDecodeCues.has(cue) ? null : getAudioContext()
  if (ac) {
    const cached = bufferCache.get(cue)
    if (cached) {
      playWebAudioBuffer(ac, cached, volume, token)
      return true
    }
    loadCueBuffer(cue, ac).then((decoded) => {
      if (token !== playToken || getEffectiveVoiceVolume() <= 0.001) return
      if (decoded) {
        playWebAudioBuffer(ac, decoded, volume, token)
      } else {
        playHtmlAudioFallback(url, volume, token)
      }
    })
    return true
  }

  playHtmlAudioFallback(url, volume, token)
  return true
}

export function playVoice(cue, opts = {}) {
  if (getEffectiveVoiceVolume() <= 0.001) return false
  if (!cue || typeof cue !== 'string' || !VOICE_FILES[cue]) return false

  const priority = typeof opts.priority === 'number' ? opts.priority : 1
  const delayMs = typeof opts.delayMs === 'number' && opts.delayMs > 0 ? opts.delayMs : 0
  const volume = clampVolume(opts.volume)
  const bypassDedupe = Boolean(opts.bypassDedupe)
  const now = Date.now()

  // Deduplicate rapid identical triggers
  if (!bypassDedupe && lastTriggered.cue === cue && (now - lastTriggered.at) < DEDUPE_WINDOW_MS) {
    return false
  }

  // Respect higher-priority cues within their protection window
  if (isProtectedByHigherPriority(priority, now, delayMs)) {
    return false
  }

  lastTriggered = { cue, at: now }

  if (delayMs > 0) {
    clearPendingTimer()
    pendingCue = cue
    pendingPriority = priority
    pendingScheduledAt = now
    pendingTimer = setTimeout(() => {
      pendingTimer = null
      pendingCue = ''
      pendingPriority = 0
      pendingScheduledAt = 0
      startCueNow(cue, { priority, volume })
    }, delayMs)
    return true
  }

  clearPendingTimer()
  return startCueNow(cue, { priority, volume })
}

export function playCardVoice(cardType, variant = null, opts = {}) {
  const cue = voiceCueForCard(cardType, variant)
  if (!cue) return false
  return playVoice(cue, opts)
}

export function preloadVoices(cues) {
  if (typeof window === 'undefined' || !Array.isArray(cues) || cues.length === 0) return
  if (getEffectiveVoiceVolume() <= 0.001) return
  const ac = getAudioContext()
  for (const cue of cues) {
    if (!cue || !VOICE_FILES[cue]) continue
    if (bufferCache.has(cue) || inflightLoads.has(cue) || failedDecodeCues.has(cue)) continue
    if (ac) {
      loadCueBuffer(cue, ac)
    }
  }
}

subscribeUserSettings((next) => {
  const eff = resolvedVoiceVolume(activeBaseVolume)
  if (getEffectiveVoiceVolume(next) <= 0.001 || eff <= 0.001) {
    stopVoice()
    return
  }
  if (activeGain && audioCtx) {
    try {
      activeGain.gain.setValueAtTime(eff, audioCtx.currentTime)
    } catch { /* ignore */ }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.volume = eff
    } catch { /* ignore */ }
  }
})
