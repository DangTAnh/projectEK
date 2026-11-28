import React, { useMemo, useState } from 'react'
import RealIcon from './RealIcon.jsx'
import CatAvatar from './CatAvatar.jsx'
import CustomDeskModal from './CustomDeskModal.jsx'
import RoomSettingsModal from './RoomSettingsModal.jsx'

const FALLBACK_META = {
  original: {
    title: 'Original Classic',
    deck_type: 'Standalone',
    description: 'Bộ bài gốc cổ điển — nhanh gọn, dễ làm quen',
    theme_color: '#e65c2c',
  },
  web: {
    title: 'Web Full Expansion',
    deck_type: 'Standalone',
    description: 'Bộ mở rộng đầy đủ — nhiều lá bài & combo kịch tính',
    theme_color: '#22c55e',
  },
}

function SettingsIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

function normalizeDesk(raw) {
  const isStr = typeof raw === 'string'
  const obj = isStr ? { id: raw } : (raw || {})
  const id = String(obj.id || obj.name || '').trim()
  const fb = FALLBACK_META[id] || {}
  const rawType = String(obj.deck_type || fb.deck_type || 'Standalone').trim()
  const isExpansion = rawType.toLowerCase() === 'expansion'
  const deckType = isExpansion ? 'Expansion' : 'Standalone'
  const title = String(obj.title || fb.title || id).trim()
  const baseMerged = Boolean(obj.base_merged)
  const cardCount = Number.isFinite(Number(obj.card_count)) && obj.card_count !== null
    ? Number(obj.card_count)
    : null
  const expansionCardCount = Number.isFinite(Number(obj.expansion_card_count)) && obj.expansion_card_count !== null
    ? Number(obj.expansion_card_count)
    : null
  const description = String(obj.description || fb.description || `Bộ bài ${title}`).trim()
  const themeColor = String(obj.theme_color || fb.theme_color || '').trim()

  return {
    id,
    title,
    deck_type: deckType,
    isExpansion,
    base_merged: baseMerged,
    card_count: cardCount,
    expansion_card_count: expansionCardCount,
    description,
    theme_color: themeColor,
  }
}

export default function LobbyPanel({
  code,
  players = [],
  desks = [],
  customDesks = [],
  catalog = {},
  votes = {},
  host = null,
  ready = [],
  settings = null,
  name,
  connected,
  onVoteDesk,
  onSaveCustomDesk = null,
  onDeleteCustomDesk = null,
  onToggleReady = null,
  onUpdateSettings = null,
  onStart,
  onCopyCode,
  onCopyLink,
  onEditAvatar = null,
}) {
  const [filter, setFilter] = useState('all')
  const [customModal, setCustomModal] = useState(null) // { mode, preset, desk }
  const [settingsOpen, setSettingsOpen] = useState(false)

  const effectiveHost = host || players.find((p) => p.is_host)?.name || players[0]?.name || null
  const isHost = Boolean(effectiveHost && name === effectiveHost)

  const readySet = useMemo(() => {
    const s = new Set(Array.isArray(ready) ? ready : [])
    for (const p of players) {
      if (p?.ready && p.name !== effectiveHost) s.add(p.name)
    }
    return s
  }, [ready, players, effectiveHost])

  const effectiveSettings = useMemo(() => ({
    nope_seconds: Number(settings?.nope_seconds ?? 2),
    turn_seconds: Number(settings?.turn_seconds ?? 30),
    initial_hand_size: Number(settings?.initial_hand_size ?? 4),
    max_players: Number(settings?.max_players ?? 9),
    allow_spectators: settings?.allow_spectators !== undefined ? Boolean(settings.allow_spectators) : true,
  }), [settings])

  const otherPlayers = useMemo(
    () => players.filter((p) => p.name !== effectiveHost && p.connected !== false),
    [players, effectiveHost],
  )
  const readyOthersCount = useMemo(
    () => otherPlayers.filter((p) => readySet.has(p.name)).length,
    [otherPlayers, readySet],
  )
  const allOthersReady = otherPlayers.length > 0 && readyOthersCount === otherPlayers.length
  const isMyReady = !isHost && readySet.has(name)
  const canStart = isHost && players.length >= 2 && allOthersReady && connected

  const settingsSummary = useMemo(() => {
    const turnPart = effectiveSettings.turn_seconds > 0
      ? `Lượt ${effectiveSettings.turn_seconds}s`
      : 'Lượt ∞'
    const base = `Nope ${effectiveSettings.nope_seconds}s · ${turnPart} · ${effectiveSettings.initial_hand_size} lá`
    return effectiveSettings.allow_spectators ? base : `${base} · Khóa khán giả`
  }, [effectiveSettings])

  const normalizedPresets = useMemo(
    () => (Array.isArray(desks) ? desks : []).map(normalizeDesk).filter((d) => d.id),
    [desks],
  )

  const normalizedCustom = useMemo(
    () => (Array.isArray(customDesks) ? customDesks : []).map((raw) => ({
      id: String(raw?.id || '').trim(),
      title: String(raw?.title || 'Custom Desk').trim(),
      deck_type: 'Custom',
      isCustom: true,
      isExpansion: false,
      base_merged: false,
      preset: raw?.preset || null,
      created_by: raw?.created_by || '',
      card_count: Number.isFinite(Number(raw?.card_count)) ? Number(raw.card_count) : null,
      expansion_card_count: null,
      description: String(raw?.description || '').trim(),
      theme_color: String(raw?.theme_color || '#f25c3b').trim(),
      counts: raw?.counts || {},
    })).filter((d) => d.id),
    [customDesks],
  )

  const allDesks = useMemo(
    () => [...normalizedCustom, ...normalizedPresets],
    [normalizedCustom, normalizedPresets],
  )

  const counts = useMemo(() => {
    let standalone = 0
    let expansion = 0
    for (const d of normalizedPresets) {
      if (d.isExpansion) expansion += 1
      else standalone += 1
    }
    return {
      all: allDesks.length,
      Standalone: standalone,
      Expansion: expansion,
      Custom: normalizedCustom.length,
    }
  }, [allDesks.length, normalizedPresets, normalizedCustom.length])

  const filteredDesks = useMemo(() => {
    if (filter === 'Custom') return normalizedCustom
    if (filter === 'Standalone') return normalizedPresets.filter((d) => !d.isExpansion)
    if (filter === 'Expansion') return normalizedPresets.filter((d) => d.isExpansion)
    return allDesks
  }, [allDesks, normalizedPresets, normalizedCustom, filter])

  const filterTabs = [
    { key: 'all', label: `Tất cả (${counts.all})` },
    { key: 'Standalone', label: `Standalone (${counts.Standalone})` },
    { key: 'Expansion', label: `Expansion (${counts.Expansion})` },
    ...(counts.Custom > 0 ? [{ key: 'Custom', label: `Custom (${counts.Custom})` }] : []),
  ]

  const hostStatusText = players.length < 2
    ? 'Đang chờ thêm người chơi…'
    : !allOthersReady
      ? `Chờ sẵn sàng (${readyOthersCount}/${otherPlayers.length})…`
      : 'Tất cả người chơi đã sẵn sàng!'

  return (
    <section className="lobby-stage" aria-label="Sảnh chờ">
      <div className="lobby-panel">
        <div className="lobby-head">
          <div className="lobby-head-main">
            <span className="lobby-eyebrow">Sảnh chờ</span>
            <div className="lobby-title-row">
              <h2>Phòng <span className="lobby-code">{code}</span></h2>
              <p>{players.length}/{effectiveSettings.max_players} người · Cần ít nhất 2 người</p>
            </div>
          </div>
          <div className="lobby-share">
            <span className="lobby-settings-pill" title="Cài đặt phòng hiện tại">
              {settingsSummary}
            </span>
            {isHost && onUpdateSettings && (
              <button
                type="button"
                className="secondary-btn lobby-settings-btn"
                disabled={!connected}
                onClick={() => setSettingsOpen(true)}
              >
                <SettingsIcon size={14} /> Cài đặt
              </button>
            )}
            <button type="button" className="secondary-btn" onClick={onCopyCode}>Sao chép mã</button>
            <button type="button" className="secondary-btn" onClick={onCopyLink}>
              <RealIcon name="link" size={15} /> Sao chép link mời
            </button>
          </div>
        </div>

        <div className="lobby-body">
          <aside className="lobby-side">
            <div className="lobby-block lobby-players-block">
              <div className="lobby-block-head">
                <span>Người chơi</span>
                <div className="lobby-roster-head-right">
                  {onEditAvatar && (
                    <button
                      type="button"
                      className="lobby-cat-edit-btn"
                      onClick={onEditAvatar}
                    >
                      Tùy chỉnh mèo
                    </button>
                  )}
                  <span className="lobby-pill-count">{players.length} / {effectiveSettings.max_players}</span>
                </div>
              </div>
              <div className="lobby-roster">
                {players.map((p) => {
                  const isMe = p.name === name
                  const isPlayerHost = p.name === effectiveHost
                  const isPlayerReady = !isPlayerHost && readySet.has(p.name)
                  return (
                    <div
                      key={p.name}
                      className={`lobby-player ${isMe ? 'me' : ''} ${isPlayerHost ? 'is-host' : ''} ${isPlayerReady ? 'is-ready' : ''} ${p.connected === false ? 'offline' : ''}`}
                    >
                      {isMe && onEditAvatar ? (
                        <button
                          type="button"
                          className="lobby-cat-perch editable"
                          title="Bấm để tùy chỉnh mèo"
                          aria-label="Tùy chỉnh nhân vật mèo"
                          onClick={onEditAvatar}
                        >
                          <CatAvatar avatar={p.avatar} name={p.name} size={38} />
                        </button>
                      ) : (
                        <div className="lobby-cat-perch">
                          <CatAvatar avatar={p.avatar} name={p.name} size={38} />
                        </div>
                      )}
                      <div className="lobby-player-plate">
                        <span className="lobby-player-name">{p.name}</span>
                        {isMe && <em className="me-tag">Bạn</em>}
                        {p.connected === false && (
                          <span className="offline-tag" title="Mất kết nối">
                            <span className="offline-pulse-dot" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <span className={`lobby-role-badge ${isPlayerHost ? 'host' : isPlayerReady ? 'ready' : 'waiting'}`}>
                        {isPlayerHost ? 'Host' : isPlayerReady ? 'Sẵn sàng' : 'Chờ'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="lobby-actions">
              {isHost ? (
                <>
                  <span className={`lobby-action-status ${canStart ? 'ready' : ''}`}>
                    {hostStatusText}
                  </span>
                  <button
                    type="button"
                    className="primary lobby-start-btn"
                    disabled={!canStart}
                    onClick={onStart}
                  >
                    Bắt đầu ván mới
                  </button>
                </>
              ) : (
                <>
                  <span className={`lobby-action-status ${isMyReady ? 'ready' : ''}`}>
                    {isMyReady
                      ? 'Đã sẵn sàng — chờ Host bắt đầu…'
                      : 'Bấm Sẵn sàng để Host bắt đầu ván'}
                  </span>
                  <button
                    type="button"
                    className={`${isMyReady ? 'secondary-btn is-ready' : 'primary'} lobby-start-btn lobby-ready-btn`}
                    disabled={!connected || !onToggleReady}
                    onClick={() => onToggleReady?.()}
                  >
                    {isMyReady ? 'Hủy sẵn sàng' : 'Sẵn sàng'}
                  </button>
                </>
              )}
            </div>
          </aside>

          <div className="lobby-block lobby-desks-col">
            <div className="lobby-block-head desk-block-head">
              <div className="desk-head-title">
                <span>Chọn bộ bài</span>
                <span className="desk-hint">Bỏ trống để chọn ngẫu nhiên</span>
              </div>
              <div className="desk-head-controls">
                <div className="desk-filter-tabs" role="tablist" aria-label="Lọc loại bộ bài">
                  {filterTabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={filter === tab.key}
                      className={`desk-filter-tab ${filter === tab.key ? 'active' : ''}`}
                      onClick={() => setFilter(tab.key)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {isHost && onSaveCustomDesk && (
                  <button
                    type="button"
                    className="lobby-custom-btn"
                    disabled={!connected}
                    onClick={() => setCustomModal({ mode: 'new', preset: '', desk: null })}
                  >
                    + Custom Desk
                  </button>
                )}
              </div>
            </div>
            <div className="desk-votes">
              {filteredDesks.map((d) => {
                const voters = Object.entries(votes || {}).filter(([, v]) => v === d.id).map(([n]) => n)
                const mine = voters.includes(name)
                const typeLabel = d.isCustom
                  ? 'Custom'
                  : d.isExpansion
                    ? (d.base_merged ? 'Expansion + Base' : 'Expansion')
                    : 'Standalone'
                const typeClass = d.isCustom ? 'custom' : d.isExpansion ? 'expansion' : 'standalone'
                const countHint = d.isExpansion && d.expansion_card_count
                  ? `${d.expansion_card_count} lá mở rộng + bộ gốc`
                  : undefined
                return (
                  <div
                    key={d.id}
                    className={`desk-card ${mine ? 'mine' : ''} ${d.isCustom ? 'is-custom' : ''}`}
                    style={d.theme_color ? { '--desk-accent': d.theme_color } : undefined}
                  >
                    <button
                      type="button"
                      className="desk-card-main"
                      disabled={!connected}
                      title={voters.length ? `${d.description} (Đã vote: ${voters.join(', ')})` : d.description}
                      onClick={() => onVoteDesk(d.id)}
                    >
                      <div className="desk-card-top">
                        <span className="desk-card-name">{d.title}</span>
                        <span className="desk-card-badges">
                          {voters.length > 0 && <span className="desk-vote-badge">{voters.length}</span>}
                        </span>
                      </div>
                      <div className="desk-card-meta">
                        <span className={`desk-type-badge ${typeClass}`}>
                          {typeLabel}
                        </span>
                        {d.card_count !== null && (
                          <span className="desk-count-badge" title={countHint}>
                            {d.card_count} lá
                          </span>
                        )}
                      </div>
                      <span className="desk-card-desc">
                        {d.description}
                      </span>
                    </button>

                    {isHost && onSaveCustomDesk && (
                      <div className="desk-mini-actions">
                        {d.isCustom ? (
                          <>
                            <button
                              type="button"
                              className="desk-mini-btn"
                              disabled={!connected}
                              title="Chỉnh sửa Custom Desk"
                              onClick={() => setCustomModal({
                                mode: 'edit',
                                preset: d.preset || '',
                                desk: d,
                              })}
                            >
                              Sửa
                            </button>
                            {onDeleteCustomDesk && (
                              <button
                                type="button"
                                className="desk-mini-btn danger"
                                disabled={!connected}
                                title="Xóa Custom Desk này"
                                aria-label={`Xóa ${d.title}`}
                                onClick={() => onDeleteCustomDesk(d.id)}
                              >
                                ✕
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            className="desk-mini-btn"
                            disabled={!connected}
                            title={`Tạo Custom Desk từ preset ${d.title}`}
                            onClick={() => setCustomModal({ mode: 'preset', preset: d.id, desk: null })}
                          >
                            Từ preset
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              {allDesks.length === 0 && <span className="desk-hint">Đang tải danh sách bộ bài…</span>}
              {allDesks.length > 0 && filteredDesks.length === 0 && (
                <span className="desk-hint">Không có bộ bài nào trong mục này.</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {isHost && (
        <CustomDeskModal
          open={Boolean(customModal)}
          catalog={catalog}
          presets={normalizedPresets}
          initialMode={customModal?.mode || 'new'}
          initialPreset={customModal?.preset || ''}
          initialDesk={customModal?.desk || null}
          onClose={() => setCustomModal(null)}
          onSave={(payload) => {
            onSaveCustomDesk?.(payload)
            setCustomModal(null)
          }}
        />
      )}

      {isHost && (
        <RoomSettingsModal
          open={settingsOpen}
          settings={effectiveSettings}
          playerCount={players.length}
          onClose={() => setSettingsOpen(false)}
          onSave={(nextSettings) => {
            onUpdateSettings?.(nextSettings)
            setSettingsOpen(false)
          }}
        />
      )}
    </section>
  )
}
