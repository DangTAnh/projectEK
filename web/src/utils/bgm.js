// bgm.js: ambient tabletop lounge/noir background music manager with live volume & voice ducking
import {
  getEffectiveBgmVolume,
  getUserSettings,
  subscribeUserSettings,
  updateUserSettings,
} from './userSettings.js'

const BGM_CEILING = 0.55
const DUCK_MULTIPLIER = 0.42
const DUCK_SAFETY_MS = 6000

export const BGM_TRACKS = [
  {
    id: 'kool-kats',
    label: 'Kool Kats',
    mood: 'Lounge jazz nhẹ, tinh nghịch',
    src: '/bgm/kool-kats.mp3',
  },
  {
    id: 'dances-and-dames',
    label: 'Dances & Dames',
    mood: 'Noir bí ẩn, kịch tính nhẹ',
    src: '/bgm/dances-and-dames.mp3',
  },
  {
    id: 'night-on-the-docks',
    label: 'Night on the Docks',
    mood: 'Sax đêm khuya, trầm ấm',
    src: '/bgm/night-on-the-docks.mp3',
  },
]

let audioEl = null
let initialized = false
let unlocked = false
let activeIndex = 0
let loadedTrackId = ''
let isDucked = false
let duckTimer = null
let retryGestureArmed = false

function clampUnit(n) {
  return Math.max(0, Math.min(1, n))
}

function resolveTargetVolume(settings = getUserSettings()) {
  const eff = getEffectiveBgmVolume(settings)
  if (eff <= 0.001) return 0
  const duck = isDucked ? DUCK_MULTIPLIER : 1
  return clampUnit(eff * BGM_CEILING * duck)
}

function resolvedTrackForSettings(settings = getUserSettings()) {
  const pref = settings.bgmTrack || 'auto'
  if (pref !== 'auto') {
    const idx = BGM_TRACKS.findIndex((t) => t.id === pref)
    if (idx >= 0) {
      activeIndex = idx
      return BGM_TRACKS[idx]
    }
  }
  return BGM_TRACKS[activeIndex % BGM_TRACKS.length]
}

function clearDuckTimer() {
  if (duckTimer !== null) {
    clearTimeout(duckTimer)
    duckTimer = null
  }
}

function armGestureRetry() {
  if (retryGestureArmed || typeof window === 'undefined') return
  retryGestureArmed = true
  const retry = () => {
    retryGestureArmed = false
    window.removeEventListener('pointerdown', retry)
    window.removeEventListener('keydown', retry)
    unlocked = true
    syncBgmState(getUserSettings(), true)
  }
  window.addEventListener('pointerdown', retry, { once: true, passive: true })
  window.addEventListener('keydown', retry, { once: true, passive: true })
}

function ensureAudio() {
  if (initialized) return audioEl
  initialized = true
  if (typeof Audio === 'undefined') return null
  try {
    const el = new Audio()
    el.preload = 'none'
    el.addEventListener('ended', () => {
      const s = getUserSettings()
      if ((s.bgmTrack || 'auto') === 'auto') {
        activeIndex = (activeIndex + 1) % BGM_TRACKS.length
        syncBgmState(s, true)
      } else {
        el.currentTime = 0
        el.play().catch(() => {})
      }
    })
    audioEl = el
  } catch {
    audioEl = null
  }
  subscribeUserSettings((next) => syncBgmState(next, false))
  return audioEl
}

function syncBgmState(settings = getUserSettings(), allowPlay = false) {
  const el = ensureAudio()
  if (!el) return
  const targetVol = resolveTargetVolume(settings)
  el.volume = targetVol

  if (targetVol <= 0.001) {
    if (!el.paused) {
      try { el.pause() } catch { /* ignore */ }
    }
    return
  }

  const track = resolvedTrackForSettings(settings)
  const fixedTrack = (settings.bgmTrack || 'auto') !== 'auto'
  el.loop = fixedTrack

  if (loadedTrackId !== track.id) {
    loadedTrackId = track.id
    el.src = track.src
    try { el.load() } catch { /* ignore */ }
  }

  if (unlocked || allowPlay) {
    unlocked = true
    if (el.paused) {
      const p = el.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          armGestureRetry()
        })
      }
    }
  }
}

export function warmUpBgm() {
  unlocked = true
  syncBgmState(getUserSettings(), true)
}

export function previewBgm() {
  unlocked = true
  const s = getUserSettings()
  if (getEffectiveBgmVolume(s) <= 0.001) return
  syncBgmState(s, true)
}

export function nextBgmTrack() {
  unlocked = true
  const s = getUserSettings()
  const cur = resolvedTrackForSettings(s)
  const curIdx = Math.max(0, BGM_TRACKS.findIndex((t) => t.id === cur.id))
  const nextIdx = (curIdx + 1) % BGM_TRACKS.length
  activeIndex = nextIdx
  const nextTrack = BGM_TRACKS[nextIdx]
  if ((s.bgmTrack || 'auto') !== 'auto') {
    updateUserSettings({ bgmTrack: nextTrack.id })
  } else {
    syncBgmState(s, true)
  }
  return nextTrack
}

export function getCurrentBgmTrack(settings = getUserSettings()) {
  return resolvedTrackForSettings(settings)
}

export function setBgmDucked(ducked) {
  const next = Boolean(ducked)
  clearDuckTimer()
  isDucked = next
  if (next) {
    duckTimer = setTimeout(() => {
      isDucked = false
      duckTimer = null
      if (audioEl) {
        audioEl.volume = resolveTargetVolume()
      }
    }, DUCK_SAFETY_MS)
  }
  if (audioEl) {
    audioEl.volume = resolveTargetVolume()
  }
}
