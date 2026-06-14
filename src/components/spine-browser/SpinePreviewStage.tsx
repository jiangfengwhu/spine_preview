import { Stage } from '@pixi/react'

import type { SpineCatalogEntry } from '../../game/spineCatalog.types'
import type { WeaponPreset } from '../../game/weapon.types'
import { SpineDisposalFlush } from '../SpineDisposalFlush'
import { SpinePreviewActor } from './SpinePreviewActor'

type ViewportSize = {
  width: number
  height: number
}

type SpinePreviewStageProps = {
  entry: SpineCatalogEntry
  animationName: string
  weaponPresetId: string | null
  scale: number
  flipX: boolean
  viewport: ViewportSize
  onReady: (payload: {
    animations: string[]
    activeAnimation: string
    duration: number | null
    supportedWeapons: WeaponPreset[]
    initialWeaponId: string | null
  }) => void
  onError: (message: string) => void
}

export function SpinePreviewStage({
  entry,
  animationName,
  weaponPresetId,
  scale,
  flipX,
  viewport,
  onReady,
  onError,
}: SpinePreviewStageProps) {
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
      <SpinePreviewActor
        key={entry.id}
        entry={entry}
        animationName={animationName}
        weaponPresetId={weaponPresetId}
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
