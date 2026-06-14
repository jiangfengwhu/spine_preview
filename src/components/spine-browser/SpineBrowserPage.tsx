import { useEffect, useMemo, useRef, useState } from 'react'

import { filterSpineCatalog, loadSpineCatalog } from '../../game/spineCatalog'
import type { SpineCatalogEntry, SpinePackOption } from '../../game/spineCatalog.types'
import type { WeaponPreset } from '../../game/weapon.types'
import { navigateTo } from '../../hooks/useHashRoute'
import { SpinePreviewStage } from './SpinePreviewStage'

const DEFAULT_SCALE = 1

function getEntryKey(entry: SpineCatalogEntry) {
  return `${entry.packId}/${entry.id}`
}

function findEntryByKey(entries: SpineCatalogEntry[], entryKey: string | null) {
  if (!entryKey) {
    return null
  }

  return entries.find((entry) => getEntryKey(entry) === entryKey) ?? null
}

type ViewportSize = {
  width: number
  height: number
}

export function SpineBrowserPage() {
  const previewRef = useRef<HTMLDivElement>(null)
  const [entries, setEntries] = useState<SpineCatalogEntry[]>([])
  const [packs, setPacks] = useState<SpinePackOption[]>([])
  const [packFilter, setPackFilter] = useState<string | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [animationName, setAnimationName] = useState('idle')
  const [animations, setAnimations] = useState<string[]>([])
  const [animationDuration, setAnimationDuration] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoadingSpine, setIsLoadingSpine] = useState(false)
  const [scale, setScale] = useState(DEFAULT_SCALE)
  const [flipX, setFlipX] = useState(false)
  const [supportedWeapons, setSupportedWeapons] = useState<WeaponPreset[]>([])
  const [weaponPresetId, setWeaponPresetId] = useState<string | null>(null)
  const [viewport, setViewport] = useState<ViewportSize>({ width: 0, height: 0 })

  useEffect(() => {
    void loadSpineCatalog()
      .then((catalog) => {
        setEntries(catalog.entries)
        setPacks(catalog.packs)
        setPackFilter(catalog.packs[0]?.packId ?? null)
        setSelectedKey(catalog.entries[0] ? getEntryKey(catalog.entries[0]) : null)
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : '目录加载失败'
        setCatalogError(message)
      })
  }, [])

  useEffect(() => {
    const previewElement = previewRef.current
    if (!previewElement) {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      setViewport({
        width: Math.floor(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      })
    })

    observer.observe(previewElement)
    return () => observer.disconnect()
  }, [])

  const filteredEntries = useMemo(
    () => filterSpineCatalog(entries, searchKeyword, packFilter),
    [entries, packFilter, searchKeyword],
  )

  const selectedEntry = useMemo(
    () => findEntryByKey(entries, selectedKey),
    [entries, selectedKey],
  )

  const handleSelectPack = (packId: string) => {
    setPackFilter(packId)
    const firstEntry = filterSpineCatalog(entries, searchKeyword, packId)[0]
    setSelectedKey(firstEntry ? getEntryKey(firstEntry) : null)
    setAnimationName('idle')
    setAnimations([])
    setAnimationDuration(null)
    setSupportedWeapons([])
    setWeaponPresetId(null)
    setLoadError(null)
    setIsLoadingSpine(true)
  }

  const handleSelectEntry = (entry: SpineCatalogEntry) => {
    setSelectedKey(getEntryKey(entry))
    setAnimationName('idle')
    setAnimations([])
    setAnimationDuration(null)
    setSupportedWeapons([])
    setWeaponPresetId(null)
    setLoadError(null)
    setIsLoadingSpine(true)
  }

  return (
    <div className="spine-browser">
      <header className="spine-browser__header">
        <div>
          <p className="spine-browser__eyebrow">Spine 素材库</p>
          <h1>角色动作浏览</h1>
        </div>

        <div className="spine-browser__header-actions">
          <span className="spine-browser__count">共 {entries.length} 个</span>
          <button
            type="button"
            className="spine-browser__link-btn"
            onClick={() => navigateTo('monster-browser')}
          >
            怪物浏览
          </button>
        </div>
      </header>

      <div className="spine-browser__layout">
        <aside className="spine-browser__sidebar">
          <section className="spine-browser__section">
            <h3>素材包</h3>
            <div className="spine-browser__animations">
              {packs.map((pack) => (
                <button
                  key={pack.packId}
                  type="button"
                  className={
                    packFilter === pack.packId
                      ? 'spine-browser__animation spine-browser__animation--active'
                      : 'spine-browser__animation'
                  }
                  onClick={() => handleSelectPack(pack.packId)}
                >
                  {pack.label}
                </button>
              ))}
            </div>
          </section>

          <label className="spine-browser__search-label">
            搜索角色
            <input
              className="spine-browser__search"
              value={searchKeyword}
              onChange={(event) => setSearchKeyword(event.target.value)}
              placeholder="输入文件夹名，如 azhu、sbody_445061"
            />
          </label>

          {catalogError ? (
            <p className="spine-browser__error">{catalogError}</p>
          ) : (
            <ul className="spine-browser__list">
              {filteredEntries.map((entry) => (
                <li key={getEntryKey(entry)}>
                  <button
                    type="button"
                    className={
                      selectedKey === getEntryKey(entry)
                        ? 'spine-browser__list-item spine-browser__list-item--active'
                        : 'spine-browser__list-item'
                    }
                    onClick={() => handleSelectEntry(entry)}
                  >
                    {entry.id}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="spine-browser__preview" ref={previewRef}>
          {selectedEntry && viewport.width > 0 && viewport.height > 0 ? (
            <>
              <SpinePreviewStage
                entry={selectedEntry}
                animationName={animationName}
                weaponPresetId={weaponPresetId}
                scale={scale}
                flipX={flipX}
                viewport={viewport}
                onReady={({
                  animations: loadedAnimations,
                  activeAnimation,
                  duration,
                  supportedWeapons: weapons,
                  initialWeaponId,
                }) => {
                  setAnimations(loadedAnimations)
                  setAnimationDuration(duration)
                  setSupportedWeapons(weapons)
                  setWeaponPresetId(initialWeaponId)
                  setLoadError(null)
                  setIsLoadingSpine(false)

                  if (!loadedAnimations.includes(animationName)) {
                    setAnimationName(activeAnimation)
                  }
                }}
                onError={(message) => {
                  setLoadError(message)
                  setAnimations([])
                  setAnimationDuration(null)
                  setIsLoadingSpine(false)
                }}
              />

              <div className="spine-browser__preview-meta">
                <h2>{selectedEntry.id}</h2>
                <p>
                  {packs.find((pack) => pack.packId === selectedEntry.packId)?.label ?? selectedEntry.packId}
                  {selectedEntry.group ? ` · ${selectedEntry.group}` : ''} · {selectedEntry.skeleton}
                </p>
                {selectedEntry.defaultScale !== undefined && (
                  <p className="spine-browser__hint">默认缩放 {selectedEntry.defaultScale.toFixed(2)}</p>
                )}
                {isLoadingSpine && <p className="spine-browser__loading">加载中…</p>}
                {loadError && <p className="spine-browser__error">{loadError}</p>}
              </div>
            </>
          ) : (
            <div className="spine-browser__empty">请选择一个 Spine 素材</div>
          )}
        </main>

        <aside className="spine-browser__inspector">
          <section className="spine-browser__section">
            <h3>预览控制</h3>
            <label className="spine-browser__control">
              缩放 {scale.toFixed(2)}
              <input
                type="range"
                min={0.4}
                max={2}
                step={0.05}
                value={scale}
                onChange={(event) => setScale(Number(event.target.value))}
              />
            </label>
            <label className="spine-browser__toggle">
              <input type="checkbox" checked={flipX} onChange={(event) => setFlipX(event.target.checked)} />
              水平翻转
            </label>
          </section>

          {supportedWeapons.length > 0 && (
            <section className="spine-browser__section">
              <h3>武器切换</h3>
              <p className="spine-browser__hint">男女角色（_nan/_nv）自动挂载 wuxia_q 武器</p>
              <div className="spine-browser__animations">
                {supportedWeapons.map((weapon) => (
                  <button
                    key={weapon.id}
                    type="button"
                    className={
                      weaponPresetId === weapon.id
                        ? 'spine-browser__animation spine-browser__animation--active'
                        : 'spine-browser__animation'
                    }
                    onClick={() => {
                      setWeaponPresetId(weapon.id)
                      setAnimationName(weapon.idleAnimation)
                    }}
                  >
                    {weapon.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="spine-browser__section">
            <h3>动作列表 {animations.length > 0 ? `(${animations.length})` : ''}</h3>
            {animations.length === 0 ? (
              <p className="spine-browser__hint">选中角色后显示可用动作</p>
            ) : (
              <div className="spine-browser__animations">
                {animations.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={
                      animationName === name
                        ? 'spine-browser__animation spine-browser__animation--active'
                        : 'spine-browser__animation'
                    }
                    onClick={() => setAnimationName(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </section>

          {animationDuration !== null && (
            <section className="spine-browser__section">
              <h3>当前动作</h3>
              <p className="spine-browser__hint">
                {animationName} · {animationDuration.toFixed(2)}s
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
