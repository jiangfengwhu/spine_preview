import { AttachmentTimeline } from '@pixi-spine/runtime-3.8'

import type { SpineResource, WeaponPreset } from './weapon.types'

export const WEAPON_IDLE_ANIMATIONS = {
  sword: 'idle_sword',
  fan: 'idle_fan',
  knife: 'idle_knife',
  crossbow: 'idle_crossbow',
} as const

export const WEAPON_LEFT_SLOT_CANDIDATES = [
  'jian',
  'sword',
  'weapon',
  'weapon_L',
  'jian3',
  'jian5',
  'jian6',
  'sword3',
] as const

export const WEAPON_RIGHT_SLOT_CANDIDATES = [
  'jian2',
  'sword2',
  'weapon2',
  'weapon_R',
  'jian4',
  'sword4',
] as const

export type WeaponSlotMapping = {
  leftSlot: string | null
  rightSlot: string | null
  byType: Partial<Record<WeaponPreset['id'], string>>
}

const SKIP_SLOT_PATTERN =
  /jianjia|pijian|jiandai|guajian|jianguan|zhongjianfa|zuojian|youjian|houjian|jianmao|jianbing/i

const WEAPON_ATTACHMENT_PATTERN = /sword|fan|knife|crossbow|dao|shan|nu|gong|gun|wuqi|weapon|jian/i

export function isGenderedPlayerCharacter(characterId: string) {
  return /_(nan|nv)$/.test(characterId)
}

export function isWeaponSlotName(slotName: string) {
  if (!slotName || SKIP_SLOT_PATTERN.test(slotName)) {
    return false
  }

  return /^(jian|sword|weapon)(?:\d+|_[LR])?$/i.test(slotName)
}

export function resolveWeaponSlotMapping(spineData: SpineResource['spineData']): WeaponSlotMapping {
  const slotNames = new Set(spineData.slots.map((slot) => slot.name))

  const leftSlot =
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.sword) ??
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.knife) ??
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.crossbow) ??
    findFirstExistingSlot(slotNames, WEAPON_LEFT_SLOT_CANDIDATES)

  const rightSlot =
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.fan) ??
    findFirstExistingSlot(slotNames, WEAPON_RIGHT_SLOT_CANDIDATES)

  const byType: Partial<Record<WeaponPreset['id'], string>> = {
    sword: leftSlot ?? undefined,
    fan: rightSlot ?? undefined,
    knife:
      findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.knife) ??
      leftSlot ??
      undefined,
    crossbow:
      findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.crossbow) ??
      leftSlot ??
      undefined,
  }

  return { leftSlot, rightSlot, byType }
}

export function getPresetSlotName(preset: WeaponPreset, mapping: WeaponSlotMapping) {
  if (mapping.byType[preset.id as WeaponPreset['id']]) {
    return mapping.byType[preset.id as WeaponPreset['id']] ?? null
  }

  if (preset.id === 'fan') {
    return mapping.rightSlot
  }

  return mapping.leftSlot
}

export function collectWeaponSlotNames(mapping: WeaponSlotMapping) {
  const slotNames = new Set<string>([
    ...WEAPON_LEFT_SLOT_CANDIDATES,
    ...WEAPON_RIGHT_SLOT_CANDIDATES,
  ])

  if (mapping.leftSlot) {
    slotNames.add(mapping.leftSlot)
  }

  if (mapping.rightSlot) {
    slotNames.add(mapping.rightSlot)
  }

  for (const slotName of Object.values(mapping.byType)) {
    if (slotName) {
      slotNames.add(slotName)
    }
  }

  return [...slotNames]
}

export function hasGenderedWeaponSupport(
  spineData: SpineResource['spineData'],
  characterId: string,
) {
  if (!isGenderedPlayerCharacter(characterId)) {
    return false
  }

  const animationNames = new Set(spineData.animations.map((animation) => animation.name))
  const hasWeaponAnimation = Object.values(WEAPON_IDLE_ANIMATIONS).some((animationName) =>
    animationNames.has(animationName),
  )
  if (!hasWeaponAnimation) {
    return false
  }

  const mapping = resolveWeaponSlotMapping(spineData)
  return mapping.leftSlot !== null || mapping.rightSlot !== null
}

function findFirstExistingSlot(slotNames: Set<string>, candidates: readonly string[]) {
  for (const candidate of candidates) {
    if (slotNames.has(candidate)) {
      return candidate
    }
  }

  for (const slotName of slotNames) {
    if (isWeaponSlotName(slotName)) {
      return slotName
    }
  }

  return null
}

function scoreWeaponTimeline(timeline: AttachmentTimeline) {
  const attachmentNames = timeline.attachmentNames.filter(Boolean)
  if (attachmentNames.length === 0) {
    return 1
  }

  if (attachmentNames.some((name) => WEAPON_ATTACHMENT_PATTERN.test(name))) {
    return 0
  }

  return 2
}

function findWeaponSlotInAnimation(spineData: SpineResource['spineData'], animationName: string) {
  const animation = spineData.findAnimation(animationName) as
    | { timelines: AttachmentTimeline[] }
    | null

  if (!animation) {
    return null
  }

  const candidates: Array<{ slotName: string; score: number }> = []

  for (const timeline of animation.timelines) {
    if (!(timeline instanceof AttachmentTimeline)) {
      continue
    }

    const slotName = spineData.slots[timeline.slotIndex]?.name
    if (!slotName || !isWeaponSlotName(slotName)) {
      continue
    }

    candidates.push({
      slotName,
      score: scoreWeaponTimeline(timeline),
    })
  }

  if (candidates.length === 0) {
    return null
  }

  candidates.sort((left, right) => left.score - right.score)
  return candidates[0].slotName
}

export function slotExists(spineData: SpineResource['spineData'], slotName: string | null) {
  if (!slotName) {
    return false
  }

  return spineData.slots.some((slot) => slot.name === slotName)
}
