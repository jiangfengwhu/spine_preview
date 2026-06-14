import { useEffect, useMemo, useRef, useState } from 'react'

import { filterMonsterCatalog, loadMonsterCatalog } from '../../game/monsterCatalog'
import type { MonsterCatalogEntry } from '../../game/monsterCatalog.types'
import { navigateTo } from '../../hooks/useHashRoute'
import { MonsterPreviewStage } from './MonsterPreviewStage'

const DEFAULT_SCALE = 1

type ViewportSize = {
  width: number
  height: number
}

export function MonsterBrowserPage() {
  const previewRef = useRef<HTMLDivElement>(null)
  const [entries, setEntries] = useState<MonsterCatalogEntry[]>([])
  const [categories, setCategories] = useState<Array<{ id: string; label: string }>>([])
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [animationName, setAnimationName] = useState('idle')
  const [animations, setAnimations] = useState<string[]>([])
  const [animationDuration, setAnimationDuration] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoadingSpine, setIsLoadingSpine] = useState(false)
  const [scale, setScale] = useState(DEFAULT_SCALE)
  const [flipX, setFlipX] = useState(false)
  const [viewport, setViewport] = useState<ViewportSize>({ width: 0, height: 0 })

  useEffect(() => {
    void loadMonsterCatalog()
      .then((catalog) => {
        setEntries(catalog.entries)
        setCategories(catalog.categories)
        setCategoryFilter(catalog.categories[0]?.id ?? null)
        setSelectedId(catalog.entries[0]?.id ?? null)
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
    () => filterMonsterCatalog(entries, searchKeyword, categoryFilter),
    [categoryFilter, entries, searchKeyword],
  )

  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedId) ?? null,
    [entries, selectedId],
  )

  const selectedCategoryLabel = useMemo(
    () => categories.find((category) => category.id === selectedEntry?.category)?.label ?? '',
    [categories, selectedEntry?.category],
  )

  const handleSelectEntry = (entryId: string) => {
    setSelectedId(entryId)
    setAnimationName('idle')
    setAnimations([])
    setAnimationDuration(null)
    setLoadError(null)
    setIsLoadingSpine(true)
  }

  const handleSelectCategory = (categoryId: string) => {
    setCategoryFilter(categoryId)
    const nextEntry = entries.find((entry) => entry.category === categoryId)
    if (nextEntry) {
      handleSelectEntry(nextEntry.id)
    }
  }

  return (
    <div className="spine-browser">
      <header className="spine-browser__header">
        <div>
          <p className="spine-browser__eyebrow">Spine 素材库</p>
          <h1>怪物动作浏览</h1>
        </div>

        <div className="spine-browser__header-actions">
          <span className="spine-browser__count">共 {entries.length} 个</span>
          <button
            type="button"
            className="spine-browser__link-btn"
            onClick={() => navigateTo('spine-browser')}
          >
            角色浏览
          </button>
        </div>
      </header>

      <div className="spine-browser__layout">
        <aside className="spine-browser__sidebar">
          <section className="spine-browser__section">
            <h3>怪物类型</h3>
            <div className="spine-browser__animations">
              {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={
                  categoryFilter === category.id
                    ? 'spine-browser__animation spine-browser__animation--active'
                    : 'spine-browser__animation'
                }
                onClick={() => handleSelectCategory(category.id)}
              >
                {category.label}
              </button>
              ))}
            </div>
          </section>

          <label className="spine-browser__search-label">
            搜索怪物
            <input
              className="spine-browser__search"
              value={searchKeyword}
              onChange={(event) => setSearchKeyword(event.target.value)}
              placeholder="输入目录名，如 spine_151_01、mh_1001"
            />
          </label>

          {catalogError ? (
            <p className="spine-browser__error">{catalogError}</p>
          ) : (
            <ul className="spine-browser__list">
              {filteredEntries.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={
                      selectedId === entry.id
                        ? 'spine-browser__list-item spine-browser__list-item--active'
                        : 'spine-browser__list-item'
                    }
                    onClick={() => handleSelectEntry(entry.id)}
                  >
                    {entry.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="spine-browser__preview" ref={previewRef}>
          {selectedEntry && viewport.width > 0 && viewport.height > 0 ? (
            <>
              <MonsterPreviewStage
                entry={selectedEntry}
                animationName={animationName}
                scale={scale}
                flipX={flipX}
                viewport={viewport}
                onReady={({ animations: loadedAnimations, duration }) => {
                  setAnimations(loadedAnimations)
                  setAnimationDuration(duration)
                  setLoadError(null)
                  setIsLoadingSpine(false)

                  if (!loadedAnimations.includes(animationName)) {
                    setAnimationName(loadedAnimations[0] ?? 'idle')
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
                <h2>{selectedEntry.label}</h2>
                <p>
                  {selectedCategoryLabel} · {selectedEntry.skeleton}
                </p>
                <p className="spine-browser__hint">默认缩放 {selectedEntry.defaultScale.toFixed(2)}</p>
                {isLoadingSpine && <p className="spine-browser__loading">加载中…</p>}
                {loadError && <p className="spine-browser__error">{loadError}</p>}
              </div>
            </>
          ) : (
            <div className="spine-browser__empty">请选择一个怪物 Spine</div>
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

          <section className="spine-browser__section">
            <h3>动作列表 {animations.length > 0 ? `(${animations.length})` : ''}</h3>
            {animations.length === 0 ? (
              <p className="spine-browser__hint">选中怪物后显示全部动作</p>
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
