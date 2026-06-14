import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'

import { TextureAtlas } from '@pixi-spine/base'
import { AtlasAttachmentLoader, AttachmentTimeline, SkeletonBinary } from '@pixi-spine/runtime-3.8'

import { wuxiaQPaths } from './wuxia-q-paths.mjs'

export const WEAPON_IDLE_ANIMATIONS = {
  sword: 'idle_sword',
  fan: 'idle_fan',
  knife: 'idle_knife',
  crossbow: 'idle_crossbow',
}

export const LEFT_WEAPON_SLOT_CANDIDATES = [
  'jian',
  'sword',
  'weapon',
  'weapon_L',
  'jian3',
  'jian5',
  'jian6',
  'sword3',
]

export const RIGHT_WEAPON_SLOT_CANDIDATES = [
  'jian2',
  'sword2',
  'weapon2',
  'weapon_R',
  'jian4',
  'sword4',
]

const SKIP_SLOT_PATTERN =
  /jianjia|pijian|jiandai|guajian|jianguan|zhongjianfa|zuojian|youjian|houjian|jianmao|jianbing/i

const WEAPON_ATTACHMENT_PATTERN = /sword|fan|knife|crossbow|dao|shan|nu|gong|gun|wuqi|weapon|jian/i

function mockBaseTexture() {
  return Object.assign(new EventEmitter(), {
    valid: true,
    realWidth: 512,
    realHeight: 512,
    alphaMode: 0,
    setSize(width, height) {
      this.realWidth = width
      this.realHeight = height
    },
  })
}

export function isWeaponSlotName(slotName) {
  if (!slotName || SKIP_SLOT_PATTERN.test(slotName)) {
    return false
  }

  return /^(jian|sword|weapon)(?:\d+|_[LR])?$/i.test(slotName)
}

export function loadSkeletonDataFromDirectory(directoryPath, fileName) {
  const atlasText = fs.readFileSync(path.join(directoryPath, `${fileName}.atlas`), 'utf8')
  const skelBuffer = fs.readFileSync(path.join(directoryPath, `${fileName}.skel`))

  return new Promise((resolve, reject) => {
    new TextureAtlas(
      atlasText,
      (_pageName, callback) => {
        callback(mockBaseTexture())
      },
      (atlas) => {
        try {
          const binary = new SkeletonBinary(new AtlasAttachmentLoader(atlas))
          resolve(binary.readSkeletonData(new Uint8Array(skelBuffer)))
        } catch (error) {
          reject(error)
        }
      },
    )
  })
}

function findFirstExistingSlot(slotNames, candidates) {
  for (const candidate of candidates) {
    if (slotNames.has(candidate)) {
      return candidate
    }
  }

  return findFirstMatchingSlot(slotNames, /^(jian|sword|weapon)\d*$/i)
}

function findFirstMatchingSlot(slotNames, pattern) {
  for (const slotName of slotNames) {
    if (pattern.test(slotName) && isWeaponSlotName(slotName)) {
      return slotName
    }
  }

  return null
}

function scoreWeaponTimeline(timeline) {
  const attachmentNames = timeline.attachmentNames.filter(Boolean)
  if (attachmentNames.length === 0) {
    return 1
  }

  if (attachmentNames.some((name) => WEAPON_ATTACHMENT_PATTERN.test(name))) {
    return 0
  }

  return 2
}

function findWeaponSlotInAnimation(spineData, animationName) {
  const animation = spineData.findAnimation(animationName)
  if (!animation) {
    return null
  }

  const candidates = []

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

export function extractWeaponSlotMapping(spineData) {
  const slotNames = new Set(spineData.slots.map((slot) => slot.name))

  const leftSlot =
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.sword) ??
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.knife) ??
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.crossbow) ??
    findFirstExistingSlot(slotNames, LEFT_WEAPON_SLOT_CANDIDATES)

  const rightSlot =
    findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.fan) ??
    findFirstExistingSlot(slotNames, RIGHT_WEAPON_SLOT_CANDIDATES)

  return {
    sword: leftSlot,
    fan: rightSlot,
    knife:
      findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.knife) ??
      leftSlot,
    crossbow:
      findWeaponSlotInAnimation(spineData, WEAPON_IDLE_ANIMATIONS.crossbow) ??
      leftSlot,
  }
}

export function hasWeaponAnimations(spineData) {
  const animationNames = new Set(spineData.animations.map((animation) => animation.name))
  return Object.values(WEAPON_IDLE_ANIMATIONS).some((animationName) =>
    animationNames.has(animationName),
  )
}

export function getPresetSlotFromMapping(weaponType, mapping) {
  if (weaponType === 'fan') {
    return mapping.fan
  }

  return mapping[weaponType] ?? mapping.sword
}

export async function scanPlayerWeaponSlots() {
  const catalog = JSON.parse(fs.readFileSync(wuxiaQPaths.playersCatalogPath, 'utf8'))
  const slotMappings = {}

  for (const entry of catalog.entries) {
    const directoryPath = path.join(wuxiaQPaths.playersDir, entry.id)
    const skelPath = path.join(directoryPath, `${entry.id}.skel`)
    if (!fs.existsSync(skelPath)) {
      continue
    }

    try {
      const spineData = await loadSkeletonDataFromDirectory(directoryPath, entry.id)
      if (!hasWeaponAnimations(spineData)) {
        continue
      }

      slotMappings[entry.id] = extractWeaponSlotMapping(spineData)
    } catch {
      // 部分资源 atlas 不完整，跳过即可
    }
  }

  return slotMappings
}
