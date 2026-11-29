import React, { useEffect, useRef, useState } from 'react'
import RealIcon from './RealIcon.jsx'

const DEFAULT_CV_MS = 4000

export default function ClairvoyanceBar({
  window: win,
  hidden = false,
  clairvoyanceCard = null,
  send,
  connected = true,
  isSpectator = false,
}) {
  const durationMs = (
    typeof win?.duration_ms === 'number' && Number.isFinite(win.duration_ms) && win.duration_ms > 0
      ? win.duration_ms
      : DEFAULT_CV_MS
  )

  const windowKey = win
    ? `${win.placer}:${win.bomb_type || ''}:${(win.activated || []).join(',')}:${win.ends_ms ?? ''}:${win.duration_ms ?? ''}`
    : ''

  const anchorRef = useRef({ key: '', startLocal: 0, initialMs: durationMs })
  const [remainingMs, setRemainingMs] = useState(durationMs)
  const [submittedKey, setSubmittedKey] = useState('')

  useEffect(() => {
    if (!win || hidden) {
      anchorRef.current = { key: '', startLocal: 0, initialMs: 0 }
      setRemainingMs(0)
      setSubmittedKey('')
      return undefined
    }
    const nowLocal = Date.now()
    let initialMs = durationMs
    if (typeof win.remaining_ms === 'number' && Number.isFinite(win.remaining_ms)) {
      initialMs = Math.max(0, win.remaining_ms)
    } else if (typeof win.server_now_ms === 'number' && typeof win.ends_ms === 'number') {
      initialMs = Math.max(0, win.ends_ms - win.server_now_ms)
    } else if (typeof win.ends_ms === 'number') {
      initialMs = Math.max(0, win.ends_ms - nowLocal)
    }
    anchorRef.current = { key: windowKey, startLocal: nowLocal, initialMs }
    setRemainingMs(initialMs)

    const t = setInterval(() => {
      const elapsed = Date.now() - anchorRef.current.startLocal
      setRemainingMs(Math.max(0, anchorRef.current.initialMs - elapsed))
    }, 100)
    return () => clearInterval(t)
  }, [windowKey, win, hidden, durationMs])

  if (!win || hidden) return null

  const secs = remainingMs / 1000
  const canAct = !isSpectator && !!win.you_can_act && !!clairvoyanceCard
  const responded = !!win.you_activated || !!win.you_passed || submittedKey === windowKey
  const bombLabel = win.label || 'Exploding Kitten'

  function handleActivate() {
    if (!connected || !canAct || responded) return
    setSubmittedKey(windowKey)
    send({ action: 'play_now', card_id: clairvoyanceCard.id })
  }

  function handlePass() {
    if (!connected || !canAct || responded) return
    setSubmittedKey(windowKey)
    send({ action: 'pass_clairvoyance' })
  }

  return (
    <div
      className={`nope-bar clairvoyance-bar ${secs < 1.2 ? 'urgent' : ''}`}
      role="region"
      aria-live="polite"
      aria-label="Cửa sổ phản ứng Clairvoyance"
    >
      <div className="cv-bar-orb" aria-hidden="true">
        <RealIcon name="peek" size={22} />
      </div>

      <div className="nope-info">
        <div className="nope-eyebrow cv-eyebrow">CLAIRVOYANCE WINDOW</div>
        <div className="nope-headline">
          <b>{win.placer}</b> vừa đặt <b>{bombLabel}</b> lại vào bộ bài!
          {!canAct && !win.you_activated && !win.you_passed && ' — chờ phản ứng…'}
        </div>
        <div className="nope-meta">
          {win.you_activated && (
            <span className="nope-done-pill cv-done-pill">✓ Đã kích hoạt Clairvoyance</span>
          )}
          {win.you_passed && (
            <span className="nope-done-pill">✓ Đã bỏ qua</span>
          )}
          {(win.activated || []).length > 0 && !win.you_activated && (
            <span className="nope-stack-count">🔮 {win.activated.length} người đã soi</span>
          )}
        </div>
      </div>

      <span className="timer" aria-label={`Còn ${secs.toFixed(1)} giây`}>{secs.toFixed(1)}s</span>

      {canAct && (
        <div className="nope-actions">
          <button
            type="button"
            className="primary cv-activate-btn"
            disabled={!connected || responded}
            title="Kích hoạt Clairvoyance để đánh dấu vị trí lá bom vừa đặt"
            onClick={handleActivate}
          >
            🔮 Dùng Clairvoyance
          </button>
          <button
            type="button"
            disabled={!connected || responded}
            title="Bỏ qua cửa sổ phản ứng Clairvoyance"
            onClick={handlePass}
          >
            Bỏ qua
          </button>
        </div>
      )}

      <div
        className="nope-progress cv-progress"
        style={{ transform: `scaleX(${Math.min(1, Math.max(0, remainingMs / durationMs))})` }}
      />
    </div>
  )
}
