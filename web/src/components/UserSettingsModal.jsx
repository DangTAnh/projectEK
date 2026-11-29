import React, { useEffect, useRef, useState } from 'react'
import {
  applyVfxPreset,
  getUserSettings,
  resetUserSettings,
  subscribeUserSettings,
  updateUserSettings,
} from '../utils/userSettings.js'
import { playSfx, warmUpSfx } from '../utils/sfx.js'
import { playVoice, warmUpVoice } from '../utils/voice.js'
import { BGM_TRACKS, getCurrentBgmTrack, nextBgmTrack, previewBgm, warmUpBgm } from '../utils/bgm.js'
import './UserSettingsModal.css'

const SAMPLE_VOICE_CUES = ['your_turn', 'seethefuture', 'attack', 'skip', 'defuse']

const TABS = [
  { id: 'audio', label: 'Âm thanh' },
  { id: 'vfx', label: 'Hiệu ứng VFX' },
  { id: 'ui', label: 'Giao diện' },
]

const VFX_PRESETS = [
  { id: 'full', label: 'Đầy đủ', desc: 'Tất cả cutscene & rung' },
  { id: 'lite', label: 'Nhẹ', desc: 'Giữ bom & bay bài, bỏ cutscene' },
  { id: 'off', label: 'Tắt', desc: 'Tối giản, không hiệu ứng' },
]

function ToggleSwitch({ checked, onChange, labelId }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      className={`usm-switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="usm-switch-thumb" aria-hidden="true" />
    </button>
  )
}

export default function UserSettingsModal({ open, onClose }) {
  const [tab, setTab] = useState('audio')
  const [settings, setSettings] = useState(() => getUserSettings())
  const [previewHint, setPreviewHint] = useState('')
  const [activeTrack, setActiveTrack] = useState(() => getCurrentBgmTrack(getUserSettings()))
  const sampleIdxRef = useRef(0)

  useEffect(() => subscribeUserSettings((next) => {
    setSettings(next)
    setActiveTrack(getCurrentBgmTrack(next))
  }), [])

  useEffect(() => {
    if (!open) {
      setPreviewHint('')
      return undefined
    }
    setSettings(getUserSettings())
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  function handlePreviewVoice() {
    if (settings.muted) {
      setPreviewHint('Đang bật Tắt toàn bộ âm thanh — hãy tắt Mute để nghe thử.')
      return
    }
    if (!settings.voiceEnabled || settings.masterVolume === 0 || settings.voiceVolume === 0) {
      setPreviewHint('Voice-Over đang tắt hoặc âm lượng bằng 0%.')
      return
    }
    setPreviewHint('')
    warmUpVoice()
    const cue = SAMPLE_VOICE_CUES[sampleIdxRef.current % SAMPLE_VOICE_CUES.length]
    sampleIdxRef.current += 1
    playVoice(cue, { bypassDedupe: true, priority: 3 })
  }

  function handlePreviewSfx() {
    if (settings.muted) {
      setPreviewHint('Đang bật Tắt toàn bộ âm thanh — hãy tắt Mute để nghe thử.')
      return
    }
    if (!settings.sfxEnabled || settings.masterVolume === 0 || settings.sfxVolume === 0) {
      setPreviewHint('Hiệu ứng âm thanh đang tắt hoặc âm lượng bằng 0%.')
      return
    }
    setPreviewHint('')
    warmUpSfx()
    playSfx('turn')
  }

  function handlePreviewBgm() {
    if (settings.muted) {
      setPreviewHint('Đang bật Tắt toàn bộ âm thanh — hãy tắt Mute để nghe thử.')
      return
    }
    if (!settings.bgmEnabled || settings.masterVolume === 0 || settings.bgmVolume === 0) {
      setPreviewHint('Nhạc nền (BGM) đang tắt hoặc âm lượng bằng 0%.')
      return
    }
    setPreviewHint('')
    previewBgm()
    setActiveTrack(getCurrentBgmTrack(settings))
  }

  function handleNextBgm() {
    if (settings.muted) {
      setPreviewHint('Đang bật Tắt toàn bộ âm thanh — hãy tắt Mute để đổi bài.')
      return
    }
    if (!settings.bgmEnabled || settings.masterVolume === 0 || settings.bgmVolume === 0) {
      setPreviewHint('Nhạc nền (BGM) đang tắt hoặc âm lượng bằng 0%.')
      return
    }
    setPreviewHint('')
    const next = nextBgmTrack()
    setActiveTrack(next)
  }

  return (
    <div
      className="zoom-overlay user-settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt"
      onClick={onClose}
    >
      <div className="user-settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="user-settings-head">
          <div>
            <span className="user-settings-eyebrow">TÙY CHỈNH CÁ NHÂN</span>
            <h3>Cài đặt</h3>
          </div>
          <button
            type="button"
            className="usm-close-btn"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            title="Đóng"
          >
            ×
          </button>
        </div>

        <div className="usm-tabs" role="tablist" aria-label="Nhóm cài đặt">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`usm-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => {
                setPreviewHint('')
                setTab(t.id)
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="user-settings-body">
          {tab === 'audio' && (
            <>
              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-muted" className="usm-label">Tắt toàn bộ âm thanh</span>
                  <span className="usm-desc">Đồng bộ với nút loa trên thanh công cụ</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-muted"
                  checked={settings.muted}
                  onChange={(v) => {
                    setPreviewHint('')
                    updateUserSettings({ muted: v })
                  }}
                />
              </div>

              <div className={`usm-row usm-row-col ${settings.muted ? 'is-dim' : ''}`}>
                <div className="usm-slider-top">
                  <div className="usm-copy">
                    <label htmlFor="usm-master-vol" className="usm-label">Âm lượng tổng</label>
                    <span className="usm-desc">Điều chỉnh mức âm thanh chung cho cả game</span>
                  </div>
                  <span className="usm-pct">{settings.masterVolume}%</span>
                </div>
                <input
                  id="usm-master-vol"
                  className="usm-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={settings.masterVolume}
                  onChange={(e) => updateUserSettings({ masterVolume: Number(e.target.value) })}
                />
              </div>

              <div className={`usm-card-group ${settings.muted ? 'is-dim' : ''}`}>
                <div className="usm-group-head">
                  <div className="usm-copy">
                    <span id="usm-lbl-voice" className="usm-label">Voice-Over MC</span>
                    <span className="usm-desc">Giọng quý ông MC đọc lượt và các lá bài</span>
                  </div>
                  <div className="usm-group-actions">
                    <button
                      type="button"
                      className="usm-preview-btn"
                      onClick={handlePreviewVoice}
                    >
                      Nghe thử
                    </button>
                    <ToggleSwitch
                      labelId="usm-lbl-voice"
                      checked={settings.voiceEnabled}
                      onChange={(v) => {
                        setPreviewHint('')
                        updateUserSettings({ voiceEnabled: v })
                      }}
                    />
                  </div>
                </div>
                <div className={`usm-slider-row ${!settings.voiceEnabled ? 'is-dim' : ''}`}>
                  <label htmlFor="usm-voice-vol" className="usm-sub-label">Âm lượng giọng đọc</label>
                  <input
                    id="usm-voice-vol"
                    className="usm-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={settings.voiceVolume}
                    disabled={!settings.voiceEnabled}
                    onChange={(e) => updateUserSettings({ voiceVolume: Number(e.target.value) })}
                  />
                  <span className="usm-pct">{settings.voiceVolume}%</span>
                </div>
              </div>

              <div className={`usm-card-group ${settings.muted ? 'is-dim' : ''}`}>
                <div className="usm-group-head">
                  <div className="usm-copy">
                    <span id="usm-lbl-bgm" className="usm-label">Nhạc nền (BGM)</span>
                    <span className="usm-desc">Nhạc jazz / noir nhẹ nhàng cho sảnh chờ và bàn đấu</span>
                  </div>
                  <div className="usm-group-actions">
                    <button
                      type="button"
                      className="usm-preview-btn"
                      onClick={handleNextBgm}
                      title="Chuyển sang bản nhạc nền kế tiếp"
                    >
                      Đổi bài
                    </button>
                    <button
                      type="button"
                      className="usm-preview-btn"
                      onClick={handlePreviewBgm}
                    >
                      Nghe thử
                    </button>
                    <ToggleSwitch
                      labelId="usm-lbl-bgm"
                      checked={settings.bgmEnabled}
                      onChange={(v) => {
                        setPreviewHint('')
                        const next = updateUserSettings({ bgmEnabled: v })
                        if (v && !next.muted && next.masterVolume > 0 && next.bgmVolume > 0) {
                          warmUpBgm()
                        }
                      }}
                    />
                  </div>
                </div>
                <div className={`usm-slider-row ${!settings.bgmEnabled ? 'is-dim' : ''}`}>
                  <label htmlFor="usm-bgm-vol" className="usm-sub-label">Âm lượng nhạc nền</label>
                  <input
                    id="usm-bgm-vol"
                    className="usm-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={settings.bgmVolume}
                    disabled={!settings.bgmEnabled}
                    onChange={(e) => updateUserSettings({ bgmVolume: Number(e.target.value) })}
                  />
                  <span className="usm-pct">{settings.bgmVolume}%</span>
                </div>
                <div className={`usm-bgm-picker ${!settings.bgmEnabled ? 'is-dim' : ''}`}>
                  <div className="usm-bgm-tracks" role="radiogroup" aria-label="Chọn nhạc nền">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={settings.bgmTrack === 'auto'}
                      className={`usm-track-chip ${settings.bgmTrack === 'auto' ? 'active' : ''}`}
                      disabled={!settings.bgmEnabled}
                      onClick={() => {
                        updateUserSettings({ bgmTrack: 'auto' })
                        if (!settings.muted && settings.bgmEnabled && settings.bgmVolume > 0) warmUpBgm()
                      }}
                    >
                      Tự động
                    </button>
                    {BGM_TRACKS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={settings.bgmTrack === t.id}
                        className={`usm-track-chip ${settings.bgmTrack === t.id ? 'active' : ''}`}
                        disabled={!settings.bgmEnabled}
                        onClick={() => {
                          updateUserSettings({ bgmTrack: t.id })
                          if (!settings.muted && settings.bgmEnabled && settings.bgmVolume > 0) warmUpBgm()
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <span className="usm-bgm-meta">
                    Đang chọn: <b>{activeTrack?.label}</b> — {activeTrack?.mood} · Kevin MacLeod (CC-BY)
                  </span>
                </div>
              </div>

              <div className={`usm-card-group ${settings.muted ? 'is-dim' : ''}`}>
                <div className="usm-group-head">
                  <div className="usm-copy">
                    <span id="usm-lbl-sfx" className="usm-label">Hiệu ứng âm thanh (SFX)</span>
                    <span className="usm-desc">Âm rút bài, đánh bài, nổ bom, Nope & chiến thắng</span>
                  </div>
                  <div className="usm-group-actions">
                    <button
                      type="button"
                      className="usm-preview-btn"
                      onClick={handlePreviewSfx}
                    >
                      Nghe thử
                    </button>
                    <ToggleSwitch
                      labelId="usm-lbl-sfx"
                      checked={settings.sfxEnabled}
                      onChange={(v) => {
                        setPreviewHint('')
                        updateUserSettings({ sfxEnabled: v })
                      }}
                    />
                  </div>
                </div>
                <div className={`usm-slider-row ${!settings.sfxEnabled ? 'is-dim' : ''}`}>
                  <label htmlFor="usm-sfx-vol" className="usm-sub-label">Âm lượng SFX</label>
                  <input
                    id="usm-sfx-vol"
                    className="usm-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={settings.sfxVolume}
                    disabled={!settings.sfxEnabled}
                    onChange={(e) => updateUserSettings({ sfxVolume: Number(e.target.value) })}
                  />
                  <span className="usm-pct">{settings.sfxVolume}%</span>
                </div>
              </div>

              <div className={`usm-row ${settings.muted || !settings.sfxEnabled ? 'is-dim' : ''}`}>
                <div className="usm-copy">
                  <span id="usm-lbl-tick" className="usm-label">Tiếng đếm ngược 5 giây cuối lượt</span>
                  <span className="usm-desc">Phát tiếng tick nhắc khi sắp hết giờ lượt của bạn</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-tick"
                  checked={settings.turnTickSound}
                  onChange={(v) => updateUserSettings({ turnTickSound: v })}
                />
              </div>

              {previewHint && (
                <div className="usm-hint" role="status">{previewHint}</div>
              )}
            </>
          )}

          {tab === 'vfx' && (
            <>
              <div className="usm-presets-block">
                <div className="usm-presets-head">
                  <span className="usm-label">Chế độ hiệu ứng nhanh</span>
                  {settings.vfxMode === 'custom' && (
                    <span className="usm-custom-badge">Tùy chỉnh</span>
                  )}
                </div>
                <div className="usm-preset-grid" role="group" aria-label="Preset hiệu ứng VFX">
                  {VFX_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`usm-preset-btn ${settings.vfxMode === p.id ? 'active' : ''}`}
                      onClick={() => applyVfxPreset(p.id)}
                    >
                      <b>{p.label}</b>
                      <small>{p.desc}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-cutscenes" className="usm-label">Cutscene lá bài</span>
                  <span className="usm-desc">Hoạt ảnh toàn màn hình cho lá hành động & lá huyền thoại</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-cutscenes"
                  checked={settings.cutscenes}
                  onChange={(v) => updateUserSettings({ cutscenes: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-boom" className="usm-label">Hiệu ứng nổ bom</span>
                  <span className="usm-desc">Chớp nổ khi Exploding, Imploding hoặc Devilcat kích hoạt</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-boom"
                  checked={settings.boomEffects}
                  onChange={(v) => updateUserSettings({ boomEffects: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-cardanim" className="usm-label">Hiệu ứng bay & đập bài</span>
                  <span className="usm-desc">Bài bay giữa người chơi và hiệu ứng đập bài lên bàn</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-cardanim"
                  checked={settings.cardAnimations}
                  onChange={(v) => updateUserSettings({ cardAnimations: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-shake" className="usm-label">Rung màn hình</span>
                  <span className="usm-desc">Rung nhẹ bàn chơi khi nổ bom hoặc rút phải mèo nổ</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-shake"
                  checked={settings.screenShake}
                  onChange={(v) => updateUserSettings({ screenShake: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-tilt" className="usm-label">Nghiêng bài 3D khi rê chuột</span>
                  <span className="usm-desc">Hiệu ứng nghiêng nổi lá bài trên tay (trên máy tính)</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-tilt"
                  checked={settings.cardTilt}
                  onChange={(v) => updateUserSettings({ cardTilt: v })}
                />
              </div>
            </>
          )}

          {tab === 'ui' && (
            <>
              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-banner" className="usm-label">Banner thông báo đổi lượt</span>
                  <span className="usm-desc">Hiển thị dải thông báo nổi khi chuyển sang lượt mới</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-banner"
                  checked={settings.showTurnBanner}
                  onChange={(v) => updateUserSettings({ showTurnBanner: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-autosort" className="usm-label">Tự động sắp xếp bài trên tay</span>
                  <span className="usm-desc">Luôn gom các lá bài cùng loại cạnh nhau tự động</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-autosort"
                  checked={settings.autoSortHand}
                  onChange={(v) => updateUserSettings({ autoSortHand: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-compact" className="usm-label">Thu gọn kích thước bài trên tay</span>
                  <span className="usm-desc">Hiển thị lá bài vừa vặn hơn khi cầm nhiều lá trên tay</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-compact"
                  checked={settings.compactHand}
                  onChange={(v) => updateUserSettings({ compactHand: v })}
                />
              </div>

              <div className="usm-row">
                <div className="usm-copy">
                  <span id="usm-lbl-log" className="usm-label">Mở sẵn nhật ký bàn chơi</span>
                  <span className="usm-desc">Tự động mở khung nhật ký lượt đánh khi vào ván</span>
                </div>
                <ToggleSwitch
                  labelId="usm-lbl-log"
                  checked={settings.showPlayLog}
                  onChange={(v) => updateUserSettings({ showPlayLog: v })}
                />
              </div>
            </>
          )}
        </div>

        <div className="user-settings-foot">
          <button
            type="button"
            className="usm-reset-btn"
            onClick={() => {
              setPreviewHint('')
              resetUserSettings()
            }}
          >
            Mặc định
          </button>
          <span className="usm-autosave-note">Tự động lưu và áp dụng ngay</span>
          <button type="button" className="primary usm-done-btn" onClick={onClose}>
            Xong
          </button>
        </div>
      </div>
    </div>
  )
}
