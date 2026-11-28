import React, { useEffect, useState } from 'react'
import './RoomSettingsModal.css'

const DEFAULT_SETTINGS = {
  nope_seconds: 2,
  turn_seconds: 30,
  initial_hand_size: 4,
  max_players: 9,
  allow_spectators: true,
}

const NOPE_PRESETS = [2, 3, 5, 8, 10]
const TURN_PRESETS = [15, 30, 45, 60, 90]
const HAND_SIZES = [3, 4, 5, 6, 7]

function clampInt(val, min, max, fallback) {
  const n = Number.parseInt(val, 10)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function normalizeDraft(raw, minMaxPlayers) {
  const nope = clampInt(raw?.nope_seconds, 1, 15, DEFAULT_SETTINGS.nope_seconds)
  const rawTurn = Number(raw?.turn_seconds)
  const turnUnlimited = Number.isFinite(rawTurn) && rawTurn <= 0
  const turn = turnUnlimited
    ? 0
    : clampInt(raw?.turn_seconds, 10, 120, DEFAULT_SETTINGS.turn_seconds)
  const hand = clampInt(raw?.initial_hand_size, 3, 7, DEFAULT_SETTINGS.initial_hand_size)
  const maxP = clampInt(raw?.max_players, minMaxPlayers, 9, DEFAULT_SETTINGS.max_players)
  const allowSpec = raw?.allow_spectators !== undefined
    ? Boolean(raw.allow_spectators)
    : DEFAULT_SETTINGS.allow_spectators

  return {
    nope_seconds: nope,
    turn_seconds: turn,
    initial_hand_size: hand,
    max_players: maxP,
    allow_spectators: allowSpec,
  }
}

export default function RoomSettingsModal({
  open,
  settings = null,
  playerCount = 2,
  onClose,
  onSave,
}) {
  const minMaxPlayers = Math.max(2, Math.min(9, Number(playerCount) || 2))
  const [draft, setDraft] = useState(() => normalizeDraft(settings, minMaxPlayers))
  const [lastTurnSec, setLastTurnSec] = useState(() => (
    settings?.turn_seconds > 0 ? clampInt(settings.turn_seconds, 10, 120, 30) : 30
  ))

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const next = normalizeDraft(settings, minMaxPlayers)
    setDraft(next)
    if (next.turn_seconds > 0) {
      setLastTurnSec(next.turn_seconds)
    }
  }, [open, settings, minMaxPlayers])

  if (!open) return null

  const turnUnlimited = draft.turn_seconds === 0
  const safeNope = clampInt(draft.nope_seconds, 1, 15, DEFAULT_SETTINGS.nope_seconds)
  const safeTurn = turnUnlimited ? 0 : clampInt(draft.turn_seconds, 10, 120, lastTurnSec || 30)
  const safeMaxPlayers = clampInt(draft.max_players, minMaxPlayers, 9, DEFAULT_SETTINGS.max_players)

  function setNope(val) {
    setDraft((prev) => ({
      ...prev,
      nope_seconds: clampInt(val, 1, 15, DEFAULT_SETTINGS.nope_seconds),
    }))
  }

  function handleNopeInput(raw) {
    if (raw === '') {
      setDraft((prev) => ({ ...prev, nope_seconds: '' }))
      return
    }
    const n = Number.parseInt(raw, 10)
    if (Number.isFinite(n)) {
      setDraft((prev) => ({ ...prev, nope_seconds: n }))
    }
  }

  function setTurn(val) {
    const clamped = clampInt(val, 10, 120, lastTurnSec || 30)
    setLastTurnSec(clamped)
    setDraft((prev) => ({ ...prev, turn_seconds: clamped }))
  }

  function handleTurnInput(raw) {
    if (raw === '') {
      setDraft((prev) => ({ ...prev, turn_seconds: '' }))
      return
    }
    const n = Number.parseInt(raw, 10)
    if (Number.isFinite(n)) {
      setDraft((prev) => ({ ...prev, turn_seconds: n }))
    }
  }

  function toggleTurnUnlimited() {
    setDraft((prev) => {
      if (prev.turn_seconds === 0) {
        return { ...prev, turn_seconds: clampInt(lastTurnSec, 10, 120, 30) }
      }
      setLastTurnSec(clampInt(prev.turn_seconds, 10, 120, 30))
      return { ...prev, turn_seconds: 0 }
    })
  }

  function setHandSize(val) {
    setDraft((prev) => ({
      ...prev,
      initial_hand_size: clampInt(val, 3, 7, prev.initial_hand_size),
    }))
  }

  function setMaxPlayers(val) {
    setDraft((prev) => ({
      ...prev,
      max_players: clampInt(val, minMaxPlayers, 9, DEFAULT_SETTINGS.max_players),
    }))
  }

  function handleMaxPlayersInput(raw) {
    if (raw === '') {
      setDraft((prev) => ({ ...prev, max_players: '' }))
      return
    }
    const n = Number.parseInt(raw, 10)
    if (Number.isFinite(n)) {
      setDraft((prev) => ({ ...prev, max_players: n }))
    }
  }

  function handleRestoreDefaults() {
    setLastTurnSec(DEFAULT_SETTINGS.turn_seconds)
    setDraft({
      ...DEFAULT_SETTINGS,
      max_players: Math.max(minMaxPlayers, DEFAULT_SETTINGS.max_players),
    })
  }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = normalizeDraft({
      ...draft,
      turn_seconds: draft.turn_seconds === 0
        ? 0
        : clampInt(draft.turn_seconds, 10, 120, lastTurnSec || DEFAULT_SETTINGS.turn_seconds),
    }, minMaxPlayers)
    onSave?.(payload)
  }

  return (
    <div
      className="zoom-overlay room-settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt phòng"
      onClick={onClose}
    >
      <form className="room-settings-modal" onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
        <div className="room-settings-head">
          <div>
            <span className="room-settings-eyebrow">HOST ROOM SETTINGS</span>
            <h3>Cài đặt phòng</h3>
          </div>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>✕</button>
        </div>

        <div className="room-settings-body">
          {/* Nope window duration */}
          <div className="setting-row">
            <div className="setting-copy">
              <label htmlFor="setting-nope-seconds" className="setting-label">
                Thời gian cửa sổ Nope
              </label>
              <span className="setting-desc">Khoảng thời gian người chơi có thể bấm Nope (1–15 giây).</span>
            </div>
            <div className="setting-control-col">
              <div className="setting-stepper">
                <button
                  type="button"
                  aria-label="Giảm thời gian Nope"
                  disabled={safeNope <= 1}
                  onClick={() => setNope(safeNope - 1)}
                >
                  −
                </button>
                <input
                  id="setting-nope-seconds"
                  type="number"
                  min={1}
                  max={15}
                  value={draft.nope_seconds}
                  onChange={(e) => handleNopeInput(e.target.value)}
                  onBlur={() => setNope(draft.nope_seconds)}
                />
                <span className="setting-unit">giây</span>
                <button
                  type="button"
                  aria-label="Tăng thời gian Nope"
                  disabled={safeNope >= 15}
                  onClick={() => setNope(safeNope + 1)}
                >
                  +
                </button>
              </div>
              <div className="setting-chips">
                {NOPE_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`setting-chip ${safeNope === sec ? 'active' : ''}`}
                    onClick={() => setNope(sec)}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Turn timer duration */}
          <div className="setting-row">
            <div className="setting-copy">
              <label htmlFor="setting-turn-seconds" className="setting-label">
                Thời gian mỗi lượt
              </label>
              <span className="setting-desc">
                {turnUnlimited
                  ? 'Không giới hạn thời gian suy nghĩ mỗi lượt.'
                  : 'Tự động rút bài khi hết giờ (10–120 giây).'}
              </span>
            </div>
            <div className="setting-control-col">
              <div className="setting-turn-top">
                <button
                  type="button"
                  role="switch"
                  aria-checked={turnUnlimited}
                  className={`setting-toggle ${turnUnlimited ? 'on' : ''}`}
                  onClick={toggleTurnUnlimited}
                >
                  <span className="setting-toggle-knob" aria-hidden="true" />
                  <span>{turnUnlimited ? 'Không giới hạn (∞)' : 'Giới hạn giờ'}</span>
                </button>
                {!turnUnlimited && (
                  <div className="setting-stepper">
                    <button
                      type="button"
                      aria-label="Giảm thời gian lượt"
                      disabled={safeTurn <= 10}
                      onClick={() => setTurn(safeTurn - 5)}
                    >
                      −
                    </button>
                    <input
                      id="setting-turn-seconds"
                      type="number"
                      min={10}
                      max={120}
                      value={draft.turn_seconds}
                      onChange={(e) => handleTurnInput(e.target.value)}
                      onBlur={() => setTurn(draft.turn_seconds)}
                    />
                    <span className="setting-unit">giây</span>
                    <button
                      type="button"
                      aria-label="Tăng thời gian lượt"
                      disabled={safeTurn >= 120}
                      onClick={() => setTurn(safeTurn + 5)}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              {!turnUnlimited && (
                <div className="setting-chips">
                  {TURN_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`setting-chip ${safeTurn === sec ? 'active' : ''}`}
                      onClick={() => setTurn(sec)}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Initial hand size */}
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-label">Số lá khởi đầu</span>
              <span className="setting-desc">Số lá thường chia ban đầu cho mỗi người (chưa tính lá cứu).</span>
            </div>
            <div className="setting-control-col">
              <div className="setting-segments" role="radiogroup" aria-label="Số lá khởi đầu">
                {HAND_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    role="radio"
                    aria-checked={draft.initial_hand_size === sz}
                    className={`setting-seg-btn ${draft.initial_hand_size === sz ? 'active' : ''}`}
                    onClick={() => setHandSize(sz)}
                  >
                    {sz} lá
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Max players */}
          <div className="setting-row">
            <div className="setting-copy">
              <label htmlFor="setting-max-players" className="setting-label">
                Số người chơi tối đa
              </label>
              <span className="setting-desc">
                Giới hạn sức chứa phòng ({minMaxPlayers}–9 người).
              </span>
            </div>
            <div className="setting-control-col">
              <div className="setting-stepper">
                <button
                  type="button"
                  aria-label="Giảm số người tối đa"
                  disabled={safeMaxPlayers <= minMaxPlayers}
                  onClick={() => setMaxPlayers(safeMaxPlayers - 1)}
                >
                  −
                </button>
                <input
                  id="setting-max-players"
                  type="number"
                  min={minMaxPlayers}
                  max={9}
                  value={draft.max_players}
                  onChange={(e) => handleMaxPlayersInput(e.target.value)}
                  onBlur={() => setMaxPlayers(draft.max_players)}
                />
                <span className="setting-unit">người</span>
                <button
                  type="button"
                  aria-label="Tăng số người tối đa"
                  disabled={safeMaxPlayers >= 9}
                  onClick={() => setMaxPlayers(safeMaxPlayers + 1)}
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Allow spectators */}
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-label">Cho phép khán giả</span>
              <span className="setting-desc">Người vào sau khi ván bắt đầu có thể xem trực tiếp.</span>
            </div>
            <div className="setting-control-col">
              <button
                type="button"
                role="switch"
                aria-checked={draft.allow_spectators}
                aria-label="Cho phép khán giả"
                className={`setting-toggle ${draft.allow_spectators ? 'on' : ''}`}
                onClick={() => setDraft((prev) => ({ ...prev, allow_spectators: !prev.allow_spectators }))}
              >
                <span className="setting-toggle-knob" aria-hidden="true" />
                <span>{draft.allow_spectators ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="room-settings-foot">
          <button type="button" className="secondary-btn" onClick={handleRestoreDefaults}>
            Khôi phục mặc định
          </button>
          <div className="room-settings-foot-actions">
            <button type="button" onClick={onClose}>Hủy</button>
            <button type="submit" className="primary">Lưu cài đặt</button>
          </div>
        </div>
      </form>
    </div>
  )
}
