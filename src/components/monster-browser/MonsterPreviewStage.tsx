import { Stage } from '@pixi/react'

import type { MonsterCatalogEntry } from '../../game/monsterCatalog.types'
import { SpineDisposalFlush } from '../SpineDisposalFlush'
import { MonsterPreviewActor } from './MonsterPreviewActor'

type ViewportSize = {
  width: number
  height: number
}

type MonsterPreviewStageProps = {
  entry: MonsterCatalogEntry
  animationName: string
  scale: number
  flipX: boolean
  viewport: ViewportSize
  onReady: (payload: { animations: string[]; duration: number | null }) => void
  onError: (message: string) => void
}

export function MonsterPreviewStage({
  entry,
  animationName,
  scale,
  flipX,
  viewport,
  onReady,
  onError,
}: MonsterPreviewStageProps) {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return null
  }

  return (
    <Stage
      width={viewport.width}
      height={viewport.height}
      options={{
        backgroundAlpha: 0,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      }}
    >
      <SpineDisposalFlush />
      <MonsterPreviewActor
        key={entry.id}
        entry={entry}
        animationName={animationName}
        scale={scale}
        flipX={flipX}
        stageHeight={viewport.height}
        stageWidth={viewport.width}
        onReady={onReady}
        onError={onError}
      />
    </Stage>
  )
}
