import { useApp } from '@pixi/react'
import { useEffect, useRef } from 'react'
import 'pixi-spine'
import { Spine } from 'pixi-spine'

import {
  applyWeaponToSpine,
  detectSupportedWeapons,
  prepareSpineWeaponSupport,
  resolveAnimationForWeapon,
} from '../../game/applyWeaponToSpine'
import type { SpineCatalogEntry } from '../../game/spineCatalog.types'
import {
  loadSpineAssetWithWeapons,
  preloadWeaponTextures,
} from '../../game/loadSpineAssetWithWeapons'
import { isSpineAlive, queueDisposeSpine } from '../../game/spineLifecycle'
import type { WeaponPreset } from '../../game/weapon.types'
import { findWeaponPresetFromList } from '../../game/weaponCatalog'

const DEFAULT_ANIMATION_CANDIDATES = [
  'idle',
  'idle_sword',
  'idle_fan',
  'idle_knife',
  'idle_crossbow',
  'idle_zhanshi',
  'standby_loop',
  'standby',
  'stand2',
  'stand',
  'autorush',
  'run',
  'holdon',
  'animation',
  'appear',
] as const

type SpinePreviewActorProps = {
  entry: SpineCatalogEntry
  animationName: string
  weaponPresetId: string | null
  scale: number
  flipX: boolean
  stageHeight: number
  stageWidth: number
  onReady: (payload: {
    animations: string[]
    activeAnimation: string
    duration: number | null
    supportedWeapons: WeaponPreset[]
    initialWeaponId: string | null
  }) => void
  onError: (message: string) => void
}

export function SpinePreviewActor({
  entry,
  animationName,
  weaponPresetId,
  scale,
  flipX,
  stageHeight,
  stageWidth,
  onReady,
  onError,
}: SpinePreviewActorProps) {
  const app = useApp()
  const spineRef = useRef<Spine | null>(null)
  const callbacksRef = useRef({ onReady, onError })
  callbacksRef.current = { onReady, onError }

  useEffect(() => {
    let mounted = true
    let spine: Spine | null = null
    const skeletonUrl = entry.skeleton

    const loadSpine = async () => {
      try {
        await preloadWeaponTextures()
        const resource = await loadSpineAssetWithWeapons(skeletonUrl)

        if (!mounted) {
          return
        }

        if (!resource?.spineData) {
          throw new Error('Spine 数据解析失败')
        }

        spine = new Spine(resource.spineData)
        spine.zIndex = 10
        applyTransform(spine, scale, flipX, stageHeight, stageWidth, entry.defaultScale ?? 1)

        const supportedWeapons = await detectSupportedWeapons(spine.spineData, entry.id)
        const initialWeapon =
          weaponPresetId && supportedWeapons.some((item) => item.id === weaponPresetId)
            ? findWeaponPresetFromList(supportedWeapons, weaponPresetId)
            : supportedWeapons[0] ?? null

        let initialAnimation = pickAnimation(
          spine.spineData.animations.map((item) => item.name),
          animationName,
        )

        if (initialWeapon) {
          const weaponAnimation = resolveAnimationForWeapon(initialAnimation, initialWeapon)
          if (spine.spineData.findAnimation(weaponAnimation)) {
            initialAnimation = weaponAnimation
          }
        }

        if (initialWeapon) {
          await prepareSpineWeaponSupport(spine, skeletonUrl, supportedWeapons, entry.id)
          const resolvedAnimation = await applyWeaponToSpine(
            spine,
            skeletonUrl,
            initialWeapon,
            initialAnimation,
            entry.id,
          )
          if (resolvedAnimation) {
            initialAnimation = resolvedAnimation
          }
        } else {
          spine.state.setAnimation(0, initialAnimation, shouldLoop(initialAnimation))
        }

        app.stage.sortableChildren = true
        app.stage.addChild(spine)
        spineRef.current = spine

        const duration = spine.spineData.findAnimation(initialAnimation)?.duration ?? null
        callbacksRef.current.onReady({
          animations: spine.spineData.animations.map((item) => item.name),
          activeAnimation: initialAnimation,
          duration,
          supportedWeapons,
          initialWeaponId: initialWeapon?.id ?? null,
        })
      } catch (error) {
        if (!mounted) {
          return
        }

        const message = error instanceof Error ? error.message : 'Spine 加载失败'
        callbacksRef.current.onError(message)
      }
    }

    void loadSpine()

    return () => {
      mounted = false
      spineRef.current = null

      if (spine) {
        queueDisposeSpine(spine)
      }
    }
  }, [app, entry.defaultScale, entry.id, entry.skeleton, stageHeight, stageWidth])

  useEffect(() => {
    const spine = spineRef.current
    if (!spine || !isSpineAlive(spine)) {
      return
    }

    applyTransform(spine, scale, flipX, stageHeight, stageWidth, entry.defaultScale ?? 1)
  }, [entry.defaultScale, flipX, scale, stageHeight, stageWidth])

  useEffect(() => {
    const spine = spineRef.current
    if (!spine || !isSpineAlive(spine)) {
      return
    }

    void (async () => {
      const supportedWeapons = await detectSupportedWeapons(spine.spineData, entry.id)
      const weaponPreset = findWeaponPresetFromList(supportedWeapons, weaponPresetId)

      let resolvedAnimation = animationName
      if (weaponPreset) {
        resolvedAnimation = resolveAnimationForWeapon(animationName, weaponPreset)
      }

      if (!spine.spineData.findAnimation(resolvedAnimation)) {
        resolvedAnimation = animationName
      }

      await applyWeaponToSpine(spine, entry.skeleton, weaponPreset, resolvedAnimation, entry.id)
    })()
  }, [animationName, entry.skeleton, weaponPresetId])

  return null
}

function applyTransform(
  spine: Spine,
  scale: number,
  flipX: boolean,
  stageHeight: number,
  stageWidth: number,
  defaultScale: number,
) {
  const fitScale = getFitScale(spine, stageHeight)
  const direction = flipX ? -1 : 1
  const finalScale = fitScale * scale * defaultScale
  spine.scale.set(finalScale * direction, finalScale)
  spine.x = stageWidth * 0.5
  spine.y = stageHeight * 0.78
}

function getFitScale(spine: Spine, stageHeight: number) {
  spine.update(0)
  const bounds = spine.getLocalBounds()
  const maxDimension = Math.max(bounds.width, bounds.height, 1)
  return (stageHeight * 0.55) / maxDimension
}

function pickAnimation(animationNames: string[], preferredAnimation: string) {
  if (animationNames.includes(preferredAnimation)) {
    return preferredAnimation
  }

  for (const candidate of DEFAULT_ANIMATION_CANDIDATES) {
    if (animationNames.includes(candidate)) {
      return candidate
    }
  }

  return animationNames[0] ?? 'idle'
}

function shouldLoop(animationName: string) {
  if (animationName.includes('idle') || animationName.includes('stand')) {
    return true
  }

  const onceKeywords = ['skill', 'death', 'appear', 'hit', 'attack']
  return !onceKeywords.some((keyword) => animationName.includes(keyword))
}
