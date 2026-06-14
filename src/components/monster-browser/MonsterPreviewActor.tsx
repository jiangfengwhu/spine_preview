import { useApp } from '@pixi/react'
import { useEffect, useRef } from 'react'
import 'pixi-spine'
import { Spine } from 'pixi-spine'

import type { MonsterCatalogEntry } from '../../game/monsterCatalog.types'
import { loadMonsterSpineAsset } from '../../game/loadMonsterSpineAsset'
import { isSpineAlive, queueDisposeSpine } from '../../game/spineLifecycle'

const DEFAULT_ANIMATION_CANDIDATES = [
  'idle',
  'standby_loop',
  'standby',
  'stand',
  'appear',
  'run',
  'walk',
  'attack',
  'hit',
  'death',
] as const

type MonsterPreviewActorProps = {
  entry: MonsterCatalogEntry
  animationName: string
  scale: number
  flipX: boolean
  stageHeight: number
  stageWidth: number
  onReady: (payload: { animations: string[]; duration: number | null }) => void
  onError: (message: string) => void
}

export function MonsterPreviewActor({
  entry,
  animationName,
  scale,
  flipX,
  stageHeight,
  stageWidth,
  onReady,
  onError,
}: MonsterPreviewActorProps) {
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
        const resource = await loadMonsterSpineAsset(skeletonUrl)

        if (!mounted) {
          return
        }

        spine = new Spine(resource.spineData)
        spine.zIndex = 10
        applyTransform(spine, scale, flipX, stageHeight, stageWidth, entry.defaultScale)

        const animationNames = spine.spineData.animations.map((item) => item.name)
        const initialAnimation = pickAnimation(animationNames, animationName)

        if (spine.spineData.findAnimation(initialAnimation)) {
          spine.state.setAnimation(0, initialAnimation, shouldLoop(initialAnimation))
        }

        app.stage.sortableChildren = true
        app.stage.addChild(spine)
        spineRef.current = spine

        const duration = spine.spineData.findAnimation(initialAnimation)?.duration ?? null
        callbacksRef.current.onReady({
          animations: animationNames,
          duration,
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

    applyTransform(spine, scale, flipX, stageHeight, stageWidth, entry.defaultScale)
  }, [entry.defaultScale, flipX, scale, stageHeight, stageWidth])

  useEffect(() => {
    const spine = spineRef.current
    if (!spine || !isSpineAlive(spine)) {
      return
    }

    if (!spine.spineData.findAnimation(animationName)) {
      return
    }

    spine.state.setAnimation(0, animationName, shouldLoop(animationName))
  }, [animationName])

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

  const onceKeywords = ['skill', 'death', 'appear', 'hit', 'attack', 'hurt', 'born']
  return !onceKeywords.some((keyword) => animationName.includes(keyword))
}
