import type { Spine } from 'pixi-spine'
import { Assets, Texture } from 'pixi.js'
import type { TextureAtlas } from '@pixi-spine/base'
import { Skin } from '@pixi-spine/runtime-3.8'

import { getSpineAssetKey } from './loadSpineAssetWithWeapons'
import { patchWeaponPresetAnimations } from './patchWeaponAnimation'
import type { SpineResource, WeaponPreset } from './weapon.types'
import { loadWeaponCatalog, resolveCharacterWeaponPresets } from './weaponCatalog'
import {
  collectWeaponSlotNames,
  getPresetSlotName,
  hasGenderedWeaponSupport,
  resolveWeaponSlotMapping,
  slotExists,
  type WeaponSlotMapping,
} from './weaponCharacterSupport'
import { createWeaponRegionAttachment, registerWeaponAtlasRegion } from './weaponRegion'
import {
  applyWeaponGlowOverlay,
  clearWeaponGlowOverlay,
} from './weaponGlowOverlay'

export function findSlotForAttachment(
  spineData: SpineResource['spineData'],
  attachmentName: string,
): string | null {
  for (let slotIndex = 0; slotIndex < spineData.slots.length; slotIndex += 1) {
    for (const skin of spineData.skins) {
      if (skin.getAttachment(slotIndex, attachmentName)) {
        return spineData.slots[slotIndex]?.name ?? null
      }
    }
  }

  return null
}

export async function detectSupportedWeapons(
  spineData: SpineResource['spineData'],
  characterId = '',
) {
  const animationNames = new Set(spineData.animations.map((animation) => animation.name))
  const catalogPresets = characterId
    ? await resolveCharacterWeaponPresets(characterId)
    : (await loadWeaponCatalog()).presets

  return catalogPresets.filter((preset) => {
    if (!animationNames.has(preset.idleAnimation)) {
      return false
    }

    const mapping = resolveWeaponSlotMapping(spineData)
    return getPresetSlotName(preset, mapping) !== null || slotExists(spineData, preset.slot ?? null)
  })
}

export async function prepareSpineWeaponSupport(
  spine: Spine,
  skeletonUrl: string,
  supportedWeapons: WeaponPreset[],
  characterId = '',
) {
  const mapping = resolveWeaponSlotMapping(spine.spineData)

  for (const preset of supportedWeapons) {
    const slotName = resolvePresetSlot(spine.spineData, preset, mapping, characterId)
    if (!slotName) {
      continue
    }

    await ensureWeaponPresetResources(spine, skeletonUrl, preset, slotName)
    patchWeaponPresetAnimations(spine.spineData, preset, slotName)
  }
}

export async function applyWeaponToSpine(
  spine: Spine,
  skeletonUrl: string,
  weaponPreset: WeaponPreset | null,
  currentAnimation = '',
  characterId = '',
) {
  const mapping = resolveWeaponSlotMapping(spine.spineData)

  if (!weaponPreset) {
    clearWeaponSlots(spine, mapping)
    clearWeaponGlowOverlay(spine)

    if (currentAnimation && spine.spineData.findAnimation(currentAnimation)) {
      spine.state.setAnimation(0, currentAnimation, shouldLoop(currentAnimation))
    }

    spine.update(0)
    return currentAnimation || null
  }

  const slotName = resolvePresetSlot(spine.spineData, weaponPreset, mapping, characterId)
  if (!slotName) {
    spine.update(0)
    return currentAnimation || null
  }

  await ensureWeaponPresetResources(spine, skeletonUrl, weaponPreset, slotName)
  const patched = patchWeaponPresetAnimations(spine.spineData, weaponPreset, slotName)

  const resolvedAnimation = resolveAnimationForWeapon(currentAnimation, weaponPreset)
  if (spine.spineData.findAnimation(resolvedAnimation)) {
    spine.state.setAnimation(0, resolvedAnimation, shouldLoop(resolvedAnimation))
  }

  spine.update(0)

  if (!patched) {
    spine.skeleton.setAttachment(slotName, weaponPreset.attachment)
    spine.update(0)
  }

  await applyWeaponGlowOverlay(spine, slotName, weaponPreset.glowTexture)

  return resolvedAnimation
}

async function ensureWeaponPresetResources(
  spine: Spine,
  skeletonUrl: string,
  weaponPreset: WeaponPreset,
  slotName: string,
) {
  const resource = Assets.get(getSpineAssetKey(skeletonUrl)) as SpineResource | undefined
  const atlas = resource?.spineAtlas as TextureAtlas | undefined

  if (!atlas) {
    return
  }

  const texture = await loadWeaponTexture(weaponPreset.texture)
  const region = registerWeaponAtlasRegion(atlas, weaponPreset.attachment, texture)

  const slotIndex = spine.spineData.slots.findIndex((slot) => slot.name === slotName)
  if (slotIndex < 0) {
    return
  }

  const skin = getDefaultSkin(spine)
  createWeaponRegionAttachment(weaponPreset.attachment, region, slotIndex, skin)
}

function resolvePresetSlot(
  spineData: SpineResource['spineData'],
  weaponPreset: WeaponPreset,
  mapping: WeaponSlotMapping,
  characterId: string,
) {
  const candidates = [
    weaponPreset.slot ?? null,
    getPresetSlotName(weaponPreset, mapping),
    findSlotForAttachment(spineData, weaponPreset.attachment),
  ]

  for (const slotName of candidates) {
    if (slotExists(spineData, slotName)) {
      return slotName
    }
  }

  if (characterId && hasGenderedWeaponSupport(spineData, characterId)) {
    return null
  }

  return null
}

function clearWeaponSlots(spine: Spine, mapping: WeaponSlotMapping) {
  const slotNames = collectWeaponSlotNames(mapping)

  for (const slotName of slotNames) {
    const slot = spine.skeleton.slots.find((item) => item.data.name === slotName) as
      | { setAttachment: (attachment: null) => void }
      | undefined
    slot?.setAttachment(null)
  }
}

function getDefaultSkin(spine: Spine) {
  const defaultSkin = spine.spineData.defaultSkin as Skin | null
  if (defaultSkin) {
    return defaultSkin
  }

  return spine.spineData.skins[0] as Skin
}

async function loadWeaponTexture(textureUrl: string) {
  const cached = Assets.get(textureUrl) as Texture | undefined
  if (cached) {
    return cached
  }

  return Assets.load<Texture>(textureUrl)
}

export function resolveAnimationForWeapon(currentAnimation: string, weaponPreset: WeaponPreset) {
  if (currentAnimation.startsWith('idle_') || currentAnimation === 'idle') {
    return weaponPreset.idleAnimation
  }

  if (currentAnimation.startsWith('run_') || currentAnimation === 'run') {
    return weaponPreset.runAnimation
  }

  return currentAnimation
}

export function isWeaponSpecificAnimation(animationName: string) {
  return /^(idle|run)_(sword|fan|knife|crossbow|mount)/.test(animationName)
}

function shouldLoop(animationName: string) {
  if (animationName.includes('idle') || animationName.includes('stand')) {
    return true
  }

  const onceKeywords = ['skill', 'death', 'appear', 'hit', 'attack']
  return !onceKeywords.some((keyword) => animationName.includes(keyword))
}
