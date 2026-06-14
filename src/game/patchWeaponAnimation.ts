import { AttachmentTimeline } from '@pixi-spine/runtime-3.8'

import type { SpineResource, WeaponPreset } from './weapon.types'

export function patchWeaponAnimationTimeline(
  spineData: SpineResource['spineData'],
  animationName: string,
  slotName: string,
  attachmentName: string,
) {
  const animation = spineData.findAnimation(animationName) as
    | {
        timelines: Array<{
          slotIndex?: number
          attachmentNames?: Array<string | null>
          setFrame?: (index: number, time: number, name: string | null) => void
          frames?: number[]
          getFrameCount?: () => number
        }>
      }
    | null

  if (!animation) {
    return false
  }

  const slotIndex = spineData.slots.findIndex((slot) => slot.name === slotName)
  if (slotIndex < 0) {
    return false
  }

  let patched = false

  for (const timeline of animation.timelines) {
    if (!(timeline instanceof AttachmentTimeline) || timeline.slotIndex !== slotIndex) {
      continue
    }

    const frameCount = timeline.getFrameCount()
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      if (timeline.attachmentNames[frameIndex] != null) {
        continue
      }

      timeline.setFrame(frameIndex, timeline.frames[frameIndex], attachmentName)
      patched = true
    }
  }

  return patched
}

export function patchWeaponPresetAnimations(
  spineData: SpineResource['spineData'],
  weaponPreset: WeaponPreset,
  slotName: string,
) {
  let patched = false

  for (const animationName of [weaponPreset.idleAnimation, weaponPreset.runAnimation]) {
    if (
      patchWeaponAnimationTimeline(spineData, animationName, slotName, weaponPreset.attachment)
    ) {
      patched = true
    }
  }

  return patched
}
