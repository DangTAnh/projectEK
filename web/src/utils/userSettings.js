// userSettings.js: persistent client preferences for Audio, Voice, VFX, and UI
import { store } from '../api.js'

const SETTINGS_KEY = 'ek_user_settings_v1'
const LEGACY_MUTE_KEY = 'ek_sfx_muted'

export const BGM_TRACK_IDS = Object.freeze([
  'auto',
  'kool-kats',
  'dances-and-dames',
  'night-on-the-docks',
])

export const DEFAULT_USER_SETTINGS = Object.freeze({
  muted: false,
  masterVolume: 100,
  bgmEnabled: true,
  bgmVolume: 35,
  bgmTrack: 'auto',
  voiceEnabled: true,
  voiceVolume: 88,
  sfxEnabled: true,
  sfxVolume: 85,
  turnTickSound: true,
  vfxMode: 'full', // 'full' | 'lite' | 'off' | 'custom'
  cutscenes: true,
  boomEffects: true,
  cardAnimations: true,
  screenShake: true,
  cardTilt: true,
  showTurnBanner: true,
  autoSortHand: false,
  compactHand: false,
  showPlayLog: true,
})

const listeners = new Set()
let memorySettings = null

function clampVol(val, fallback) {
  const n = Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(100, Math.round(n)))
}

function deriveVfxMode(s) {
  const flags = [s.cutscenes, s.boomEffects, s.cardAnimations, s.screenShake, s.cardTilt]
  if (flags.every(Boolean)) return 'full'
  if (flags.every((v) => !v)) return 'off'
  if (s.boomEffects && s.cardAnimations && !s.cutscenes && !s.screenShake && !s.cardTilt) {
    return 'lite'
  }
  return 'custom'
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const d = DEFAULT_USER_SETTINGS
  const out = {
    muted: src.muted !== undefined ? Boolean(src.muted) : d.muted,
    masterVolume: clampVol(src.masterVolume, d.masterVolume),
    bgmEnabled: src.bgmEnabled !== undefined ? Boolean(src.bgmEnabled) : d.bgmEnabled,
    bgmVolume: clampVol(src.bgmVolume, d.bgmVolume),
    bgmTrack: BGM_TRACK_IDS.includes(src.bgmTrack) ? src.bgmTrack : d.bgmTrack,
    voiceEnabled: src.voiceEnabled !== undefined ? Boolean(src.voiceEnabled) : d.voiceEnabled,
    voiceVolume: clampVol(src.voiceVolume, d.voiceVolume),
    sfxEnabled: src.sfxEnabled !== undefined ? Boolean(src.sfxEnabled) : d.sfxEnabled,
    sfxVolume: clampVol(src.sfxVolume, d.sfxVolume),
    turnTickSound: src.turnTickSound !== undefined ? Boolean(src.turnTickSound) : d.turnTickSound,
    vfxMode: 'full',
    cutscenes: src.cutscenes !== undefined ? Boolean(src.cutscenes) : d.cutscenes,
    boomEffects: src.boomEffects !== undefined ? Boolean(src.boomEffects) : d.boomEffects,
    cardAnimations: src.cardAnimations !== undefined ? Boolean(src.cardAnimations) : d.cardAnimations,
    screenShake: src.screenShake !== undefined ? Boolean(src.screenShake) : d.screenShake,
    cardTilt: src.cardTilt !== undefined ? Boolean(src.cardTilt) : d.cardTilt,
    showTurnBanner: src.showTurnBanner !== undefined ? Boolean(src.showTurnBanner) : d.showTurnBanner,
    autoSortHand: src.autoSortHand !== undefined ? Boolean(src.autoSortHand) : d.autoSortHand,
    compactHand: src.compactHand !== undefined ? Boolean(src.compactHand) : d.compactHand,
    showPlayLog: src.showPlayLog !== undefined ? Boolean(src.showPlayLog) : d.showPlayLog,
  }
  out.vfxMode = deriveVfxMode(out)
  return out
}

function readPersistedRaw() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage?.getItem(SETTINGS_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* localStorage unavailable */ }
  try {
    const fallback = store.get(SETTINGS_KEY)
    if (fallback) return JSON.parse(fallback)
  } catch { /* sessionStorage unavailable */ }
  return null
}

function writePersisted(next) {
  if (typeof window === 'undefined') return
  const json = JSON.stringify(next)
  try {
    window.localStorage?.setItem(SETTINGS_KEY, json)
  } catch { /* ignore */ }
  store.set(SETTINGS_KEY, json)
  store.set(LEGACY_MUTE_KEY, next.muted ? '1' : '0')
}

function loadInitial() {
  if (memorySettings) return memorySettings
  const persisted = readPersistedRaw()
  const legacyMuteRaw = store.get(LEGACY_MUTE_KEY)
  const base = persisted ? normalizeSettings(persisted) : { ...DEFAULT_USER_SETTINGS }
  if (!persisted && (legacyMuteRaw === '1' || legacyMuteRaw === '0')) {
    base.muted = legacyMuteRaw === '1'
  }
  memorySettings = base
  return memorySettings
}

function notify(next) {
  for (const fn of listeners) {
    try {
      fn(next)
    } catch { /* ignore subscriber error */ }
  }
}

export function getUserSettings() {
  return loadInitial()
}

export function updateUserSettings(patch) {
  const prev = loadInitial()
  const merged = typeof patch === 'function' ? patch(prev) : { ...prev, ...(patch || {}) }
  const next = normalizeSettings(merged)
  memorySettings = next
  writePersisted(next)
  notify(next)
  return next
}

export function applyVfxPreset(mode) {
  if (mode === 'off') {
    return updateUserSettings({
      cutscenes: false,
      boomEffects: false,
      cardAnimations: false,
      screenShake: false,
      cardTilt: false,
    })
  }
  if (mode === 'lite') {
    return updateUserSettings({
      cutscenes: false,
      boomEffects: true,
      cardAnimations: true,
      screenShake: false,
      cardTilt: false,
    })
  }
  return updateUserSettings({
    cutscenes: true,
    boomEffects: true,
    cardAnimations: true,
    screenShake: true,
    cardTilt: true,
  })
}

export function resetUserSettings() {
  const next = { ...DEFAULT_USER_SETTINGS }
  memorySettings = next
  writePersisted(next)
  notify(next)
  return next
}

export function subscribeUserSettings(listener) {
  if (typeof listener !== 'function') return () => {}
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getEffectiveSfxVolume(settings = loadInitial()) {
  if (settings.muted || !settings.sfxEnabled) return 0
  return Math.max(0, Math.min(1, (settings.masterVolume / 100) * (settings.sfxVolume / 100)))
}

export function getEffectiveVoiceVolume(settings = loadInitial()) {
  if (settings.muted || !settings.voiceEnabled) return 0
  return Math.max(0, Math.min(1, (settings.masterVolume / 100) * (settings.voiceVolume / 100)))
}

export function getEffectiveBgmVolume(settings = loadInitial()) {
  if (settings.muted || !settings.bgmEnabled) return 0
  return Math.max(0, Math.min(1, (settings.masterVolume / 100) * (settings.bgmVolume / 100)))
}
