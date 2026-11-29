import React, { useEffect, useState } from 'react'
import { createRoom, getHealth, getRoom, listRooms, store } from './api.js'
import RealIcon from './components/RealIcon.jsx'
import CatAvatar from './components/CatAvatar.jsx'
import CatCustomizerModal from './components/CatCustomizerModal.jsx'
import UserSettingsModal from './components/UserSettingsModal.jsx'
import { loadSavedAvatar, saveAvatar } from './utils/catAvatar.js'
import './Home.css'

const HERO_CARDS = [
  { type: 'seethefuture3x', label: 'See the Future', rot: '-16deg', y: '10px', z: 1, outer: true },
  { type: 'nope', label: 'Nope', rot: '-8deg', y: '3px', z: 2, outer: false },
  { type: 'explodingkitten', label: 'Exploding Kitten', rot: '0deg', y: '0px', z: 5, outer: false },
  { type: 'defuse', label: 'Defuse', rot: '8deg', y: '3px', z: 3, outer: false },
  { type: 'attack2x', label: 'Attack 2x', rot: '16deg', y: '10px', z: 1, outer: true },
]

export default function Home() {
  const [name, setName] = useState(() => store.get('ek_name'))
  const [avatar, setAvatar] = useState(() => loadSavedAvatar(store.get('ek_name')))
  const [catOpen, setCatOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const [rooms, setRooms] = useState([])
  const [roomTab, setRoomTab] = useState('open')
  const [loadingRooms, setLoadingRooms] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [debugEnabled, setDebugEnabled] = useState(false)

  useEffect(() => {
    let mounted = true
    getHealth()
      .then((h) => {
        if (mounted && h?.debug_enabled) setDebugEnabled(true)
      })
      .catch(() => {})
    const load = () => listRooms()
      .then((d) => {
        if (!mounted) return
        setRooms(Array.isArray(d) ? d : [])
        setLoadingRooms(false)
      })
      .catch(() => {
        if (mounted) setLoadingRooms(false)
      })
    load()
    const t = setInterval(load, 3000)
    return () => { mounted = false; clearInterval(t) }
  }, [])

  function requireName() {
    const clean = name.trim()
    if (!clean) {
      setError('Vui lòng nhập tên của bạn trước!')
      return ''
    }
    store.set('ek_name', clean)
    return clean
  }

  async function joinCode(rawCode, skipCheck = false) {
    const cleanName = requireName()
    if (!cleanName) return
    const cleanCode = (rawCode || '').trim().toUpperCase()
    if (!cleanCode) {
      setError('Vui lòng nhập mã phòng (4 ký tự).')
      return
    }
    setError('')
    if (!skipCheck) {
      setBusy(true)
      try {
        const info = await getRoom(cleanCode)
        if (!info) {
          setError(`Không tìm thấy phòng ${cleanCode}.`)
          return
        }
        const maxPlayers = info.max_players ?? 9
        if (!info.started && (info.player_count ?? 0) >= maxPlayers) {
          setError(`Phòng ${cleanCode} đã đầy (${info.player_count}/${maxPlayers}).`)
          return
        }
      } catch {
        // Nếu endpoint kiểm tra chưa sẵn sàng hoặc lỗi mạng tạm thời, để WS xử lý tiếp
      } finally {
        setBusy(false)
      }
    }
    location.href = `/?room=${encodeURIComponent(cleanCode)}`
  }

  async function onCreate() {
    if (!requireName()) return
    setBusy(true)
    setError('')
    try {
      const code = await createRoom()
      location.href = `/?room=${encodeURIComponent(code)}`
    } catch (e) {
      setError(e?.message || 'Không tạo được phòng — kiểm tra server rồi thử lại.')
    } finally {
      setBusy(false)
    }
  }

  const openRooms = rooms.filter((r) => !r.started)
  const playingRooms = rooms.filter((r) => r.started)
  const visibleRooms = roomTab === 'open'
    ? openRooms
    : roomTab === 'playing'
      ? playingRooms
      : rooms

  return (
    <main className="home-stage">
      <div className="home-shell">
        <header className="home-topbar">
          <div className="home-brand">
            <span className="home-brand-mark" aria-hidden="true">
              <RealIcon name="bomb" size={20} />
            </span>
            <span className="home-brand-name">Exploding Kitty</span>
            <span className="home-live-pill">
              <i className="home-live-dot" aria-hidden="true" />
              2–9 người chơi · Trực tuyến
            </span>
          </div>

          <div className="home-topbar-actions">
            <button
              type="button"
              className="home-settings-btn"
              title="Cài đặt âm thanh, giọng đọc & hiệu ứng"
              onClick={() => setSettingsOpen(true)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.44 1.07H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Cài đặt
            </button>
            {debugEnabled && (
              <a className="home-debug-link" href="/?debug=1" title="Mở Debug Studio">
                <RealIcon name="wrench" size={14} /> Debug Studio
              </a>
            )}
          </div>
        </header>

        <section className="home-hero-band" aria-label="Giới thiệu Exploding Kitty">
          <div className="home-hero-copy">
            <span className="home-eyebrow">PARLOR CARD GAME · PHIÊN BẢN TRỰC TUYẾN</span>
            <h1 className="home-hero-title">
              Exploding <span className="home-title-accent">Kitty</span>
            </h1>
            <p className="home-hero-tagline">
              Rút bài chiến thuật, chặn chiêu bằng Nope, giữ Defuse đúng lúc — và sống sót đến cuối bàn.
            </p>
            <div className="home-highlights">
              <span className="home-highlight-chip">13+ bộ bài</span>
              <span className="home-highlight-chip">45 loại lá</span>
              <span className="home-highlight-chip">Voice-Over MC</span>
            </div>
          </div>

          <div className="home-card-fan" aria-label="Thẻ bài tiêu biểu">
            {HERO_CARDS.map((card) => (
              <div
                key={card.type}
                className={`home-fan-card ${card.outer ? 'is-outer' : ''}`}
                style={{ '--fan-rot': card.rot, '--fan-y': card.y, '--fan-z': card.z }}
                title={card.label}
              >
                <img
                  src={`/static/cards/${card.type}/0.jpg`}
                  alt={card.label}
                  draggable={false}
                />
              </div>
            ))}
          </div>
        </section>

        <div className="home-workspace">
          <section className="home-play-card" aria-label="Tạo hoặc vào phòng">
            <div className="home-cat-stage">
              <button
                type="button"
                className="home-cat-pedestal"
                onClick={() => setCatOpen(true)}
                title="Bấm để tùy chỉnh nhân vật mèo"
              >
                <CatAvatar avatar={avatar} name={name || 'Mèo'} size={70} className="home-cat-svg" />
                <span className="home-cat-plate">{name.trim() || 'Mèo của bạn'}</span>
              </button>
              <div className="home-cat-meta">
                <strong>Mèo đại diện của bạn</strong>
                <span className="home-cat-sub">Tùy chỉnh màu lông, phụ kiện &amp; biểu cảm</span>
                <button type="button" className="secondary-btn home-cat-edit-btn" onClick={() => setCatOpen(true)}>
                  Độ mèo ngay
                </button>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="player-name-input">Tên người chơi</label>
              <input
                id="player-name-input"
                aria-label="Tên của bạn"
                placeholder="Nhập tên hiển thị…"
                value={name}
                onChange={(e) => {
                  const next = e.target.value
                  setName(next)
                  if (next.trim()) store.set('ek_name', next)
                  else store.remove('ek_name')
                  if (error) setError('')
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !busy) onCreate() }}
                maxLength={64}
                autoFocus
              />
            </div>

            <button type="button" className="primary full-btn home-create-btn" onClick={onCreate} disabled={busy}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {busy ? 'Đang xử lý…' : 'Tạo phòng mới'}
            </button>

            <div className="home-divider" aria-hidden="true">
              <span>hoặc vào bằng mã phòng</span>
            </div>

            <form
              className="join-row"
              onSubmit={(e) => {
                e.preventDefault()
                joinCode(roomCode)
              }}
            >
              <input
                aria-label="Mã phòng"
                placeholder="MÃ PHÒNG (VD: ABCD)"
                maxLength={4}
                value={roomCode}
                style={{ textTransform: 'uppercase' }}
                onChange={(e) => {
                  setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  if (error) setError('')
                }}
              />
              <button type="submit" className="secondary-btn" disabled={busy}>Vào phòng</button>
            </form>

            {error && <p className="error" role="alert" aria-live="assertive">{error}</p>}
          </section>

          <section className="home-rooms-card" aria-label="Danh sách phòng">
            <div className="home-rooms-head">
              <div className="home-rooms-title-wrap">
                <h2>Sảnh phòng trực tuyến</h2>
                <span className="home-refresh-badge" title="Tự động cập nhật mỗi 3 giây">
                  Tự động làm mới
                </span>
              </div>
              <div className="home-room-tabs" role="tablist" aria-label="Lọc phòng">
                <button
                  type="button"
                  role="tab"
                  aria-selected={roomTab === 'open'}
                  className={`home-room-tab ${roomTab === 'open' ? 'active' : ''}`}
                  onClick={() => setRoomTab('open')}
                >
                  Đang chờ ({openRooms.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roomTab === 'playing'}
                  className={`home-room-tab ${roomTab === 'playing' ? 'active' : ''}`}
                  onClick={() => setRoomTab('playing')}
                >
                  Đang chơi ({playingRooms.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roomTab === 'all'}
                  className={`home-room-tab ${roomTab === 'all' ? 'active' : ''}`}
                  onClick={() => setRoomTab('all')}
                >
                  Tất cả ({rooms.length})
                </button>
              </div>
            </div>

            <div className="home-rooms-scroll">
              {visibleRooms.map((r) => {
                const isPlaying = Boolean(r.started)
                const displayCode = r.display_code || r.code
                const maxP = r.max_players ?? 9
                const count = r.player_count ?? 0
                const pct = Math.min(100, Math.round((count / Math.max(1, maxP)) * 100))
                const full = !isPlaying && count >= maxP
                const specCount = r.spectator_count ?? 0
                const statusClass = !isPlaying
                  ? 'open'
                  : r.phase === 'ended'
                    ? 'ended'
                    : 'live'
                const statusText = !isPlaying
                  ? 'Đang chờ'
                  : r.phase === 'ended'
                    ? 'Đã kết thúc'
                    : r.phase === 'loading'
                      ? 'Đang tải bài'
                      : 'Đang chơi'
                return (
                  <div key={r.code} className={`home-room-row ${isPlaying ? 'is-playing' : ''}`}>
                    <span className="home-room-code">{displayCode}</span>
                    <div className="home-room-meta">
                      <div className="home-room-meta-top">
                        <span>{count}/{maxP} người</span>
                        <span className={`home-room-status ${statusClass}`}>
                          <span className={`status-dot ${statusClass}`} aria-hidden="true" />
                          {statusText}
                        </span>
                        {isPlaying && specCount > 0 && (
                          <span className="home-room-spec">· {specCount} khán giả</span>
                        )}
                      </div>
                      <div className="home-seat-bar" aria-hidden="true">
                        <div className="home-seat-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="secondary-btn home-room-action"
                      disabled={busy || full}
                      title={isPlaying ? 'Vào xem ván đấu hoặc kết nối lại ghế cũ' : 'Tham gia phòng này'}
                      onClick={() => joinCode(displayCode, true)}
                    >
                      {isPlaying ? 'Vào xem / Chơi lại' : full ? 'Đầy' : 'Tham gia'}
                    </button>
                  </div>
                )
              })}

              {!loadingRooms && visibleRooms.length === 0 && (
                <div className="home-rooms-empty">
                  <RealIcon name="turn" size={26} />
                  <p>
                    {roomTab === 'playing'
                      ? 'Hiện chưa có ván đấu nào đang diễn ra.'
                      : 'Chưa có phòng nào đang chờ — hãy tạo phòng mới để rủ bạn chơi ngay.'}
                  </p>
                  {roomTab !== 'playing' && (
                    <button type="button" className="secondary-btn" onClick={onCreate} disabled={busy}>
                      Tạo phòng ngay
                    </button>
                  )}
                </div>
              )}

              {loadingRooms && (
                <div className="home-rooms-empty">
                  <p>Đang tải danh sách phòng…</p>
                </div>
              )}
            </div>

            <footer className="home-quick-tips" aria-label="Mẹo nhanh">
              <span className="home-tip-item">
                <RealIcon name="bomb" size={16} /> Tránh Mèo Nổ
              </span>
              <span className="home-tip-item">
                <RealIcon name="defuse" size={16} /> Giữ Defuse cứu mạng
              </span>
              <span className="home-tip-item">
                <RealIcon name="nope" size={16} /> Chặn chiêu bằng Nope
              </span>
            </footer>
          </section>
        </div>
      </div>

      <CatCustomizerModal
        open={catOpen}
        avatar={avatar}
        playerName={name.trim() || 'Mèo của bạn'}
        onClose={() => setCatOpen(false)}
        onSave={(next) => setAvatar(saveAvatar(next))}
      />
      <UserSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  )
}
