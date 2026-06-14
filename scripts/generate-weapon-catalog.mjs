import fs from 'node:fs'
import path from 'node:path'

import {
  CHARACTER_WEAPON_PREFIXES,
  getCharacterBaseId,
} from './character-weapon-prefixes.mjs'
import { wuxiaQPaths } from './wuxia-q-paths.mjs'
import {
  buildWeaponPrefixIndex,
  inferPrefixesForCharacter,
} from './weapon-prefix-discovery.mjs'
import {
  findWeaponGlowTextureFile,
  findWeaponTextureFile,
  normalizeAttachmentName,
} from './weapon-texture-resolver.mjs'
import {
  extractWeaponSlotMapping,
  getPresetSlotFromMapping,
  hasWeaponAnimations,
  loadSkeletonDataFromDirectory,
} from './weapon-slot-resolver.mjs'

function hasWeaponAssets() {
  if (!fs.existsSync(wuxiaQPaths.weaponsDir)) {
    return false
  }

  return fs
    .readdirSync(wuxiaQPaths.weaponsDir)
    .some((fileName) => /\.(png|webp|jpe?g)$/i.test(fileName))
}

if (!hasWeaponAssets()) {
  const emptyCatalog = {
    packId: wuxiaQPaths.packId,
    generatedAt: new Date().toISOString(),
    presets: [],
    textures: [],
    characterSets: {},
  }

  fs.mkdirSync(path.dirname(wuxiaQPaths.weaponsCatalogPath), { recursive: true })
  fs.writeFileSync(wuxiaQPaths.weaponsCatalogPath, `${JSON.stringify(emptyCatalog, null, 2)}\n`)
  console.log(`Weapon catalog skipped (no weapons dir): ${wuxiaQPaths.weaponsCatalogPath}`)
  process.exit(0)
}

const WEAPON_TYPES = ['sword', 'fan', 'knife', 'crossbow']

const WEAPON_LABEL_BY_TYPE = {
  sword: '剑',
  fan: '扇',
  knife: '刀',
  crossbow: '弩',
}

const WEAPON_ANIMATION_BY_TYPE = {
  sword: { idle: 'idle_sword', run: 'run_sword' },
  fan: { idle: 'idle_fan', run: 'run_fan' },
  knife: { idle: 'idle_knife', run: 'run_knife' },
  crossbow: { idle: 'idle_crossbow', run: 'run_crossbow' },
}

const WEAPON_TEXTURE_PATTERN = /^hy-(sword|fan|knife|crossbow)/

function inferWeaponType(fileName) {
  if (fileName.includes('crossbow')) return 'crossbow'
  if (fileName.includes('sword')) return 'sword'
  if (fileName.includes('fan')) return 'fan'
  if (fileName.includes('knife')) return 'knife'
  return null
}

function buildGlowFields(files, prefixes, weaponType, weaponFileName, attachmentPrefix) {
  const glowMatch = findWeaponGlowTextureFile(files, prefixes, weaponType, weaponFileName)
  if (!glowMatch) {
    return {}
  }

  return {
    glowAttachment: `${normalizeAttachmentName(attachmentPrefix, weaponType)}-glow`,
    glowTexture: `${wuxiaQPaths.weaponsUrlPrefix}/${glowMatch.fileName}`,
    glowFileName: glowMatch.fileName,
  }
}

function buildDefaultPresets(files) {
  const hyFiles = files.filter(
    (fileName) => fileName.endsWith('.png') && WEAPON_TEXTURE_PATTERN.test(fileName),
  )

  const textures = hyFiles.map((fileName) => ({
    fileName,
    url: `${wuxiaQPaths.weaponsUrlPrefix}/${fileName}`,
    weaponType: inferWeaponType(fileName),
  }))

  const presetMap = new Map()

  for (const texture of textures) {
    if (!texture.weaponType) {
      continue
    }

    const current = presetMap.get(texture.weaponType)
    const priority = texturePriorityForCatalog(texture.fileName)
    if (!current || priority < texturePriorityForCatalog(current.textureFile)) {
      const glowFields = buildGlowFields(files, 'hy', texture.weaponType, texture.fileName, 'hy')
      presetMap.set(texture.weaponType, {
        id: texture.weaponType,
        label: WEAPON_LABEL_BY_TYPE[texture.weaponType],
        attachment: `hy-${texture.weaponType}`,
        slot: null,
        texture: texture.url,
        textureFile: texture.fileName,
        idleAnimation: WEAPON_ANIMATION_BY_TYPE[texture.weaponType].idle,
        runAnimation: WEAPON_ANIMATION_BY_TYPE[texture.weaponType].run,
        ...glowFields,
      })
    }
  }

  return {
    presets: [...presetMap.values()].map(({ textureFile, ...preset }) => preset),
    textures,
  }
}

function texturePriorityForCatalog(fileName) {
  if (fileName.includes('glow')) return 10
  if (fileName.includes('1-tex') || fileName.endsWith('1.png')) return 0
  if (fileName.includes('-tex') || fileName.endsWith('.png')) return 1
  return 5
}

function buildWeaponEntry(files, prefixes, weaponType, slotName) {
  const match = findWeaponTextureFile(files, prefixes, weaponType)
  if (!match) {
    return null
  }

  return {
    attachment: normalizeAttachmentName(match.prefix, weaponType),
    texture: `${wuxiaQPaths.weaponsUrlPrefix}/${match.fileName}`,
    fileName: match.fileName,
    slot: slotName,
    ...buildGlowFields(files, prefixes, weaponType, match.fileName, match.prefix),
  }
}

function mergeSlotMapping(currentMapping, nextMapping) {
  const merged = { ...currentMapping }

  for (const weaponType of WEAPON_TYPES) {
    if (!merged[weaponType] && nextMapping[weaponType]) {
      merged[weaponType] = nextMapping[weaponType]
    }
  }

  return merged
}

async function collectCharacterSlotMappings() {
  const catalog = JSON.parse(fs.readFileSync(wuxiaQPaths.playersCatalogPath, 'utf8'))
  const slotMappingsByBase = {}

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

      const characterBase = getCharacterBaseId(entry.id)
      const slotMapping = extractWeaponSlotMapping(spineData)
      slotMappingsByBase[characterBase] = mergeSlotMapping(
        slotMappingsByBase[characterBase] ?? {},
        slotMapping,
      )
    } catch {
      // 部分角色 atlas 不完整，跳过
    }
  }

  return slotMappingsByBase
}

function buildCharacterWeaponSets(files, slotMappingsByBase, prefixIndex) {
  const characterSets = {}
  const characterBases = new Set([
    ...Object.keys(CHARACTER_WEAPON_PREFIXES),
    ...Object.keys(slotMappingsByBase),
  ])

  for (const characterBase of characterBases) {
    const prefixes = inferPrefixesForCharacter(characterBase, prefixIndex)
    const slotMapping = slotMappingsByBase[characterBase]
    if (!prefixes || !slotMapping) {
      continue
    }

    const weapons = {}

    for (const weaponType of WEAPON_TYPES) {
      const slotName = getPresetSlotFromMapping(weaponType, slotMapping)
      if (!slotName) {
        continue
      }

      const weaponEntry = buildWeaponEntry(files, prefixes, weaponType, slotName)
      if (weaponEntry) {
        weapons[weaponType] = weaponEntry
      }
    }

    if (Object.keys(weapons).length > 0) {
      characterSets[characterBase] = {
        prefixes,
        slots: slotMapping,
        weapons,
      }
    }
  }

  return characterSets
}

function buildCharacterPresetsFromSet(characterSet) {
  return WEAPON_TYPES.filter((weaponType) => characterSet.weapons[weaponType]).map((weaponType) => {
    const weapon = characterSet.weapons[weaponType]

    return {
      id: weaponType,
      label: WEAPON_LABEL_BY_TYPE[weaponType],
      attachment: weapon.attachment,
      slot: weapon.slot,
      texture: weapon.texture,
      idleAnimation: WEAPON_ANIMATION_BY_TYPE[weaponType].idle,
      runAnimation: WEAPON_ANIMATION_BY_TYPE[weaponType].run,
      ...(weapon.glowTexture
        ? {
            glowTexture: weapon.glowTexture,
            glowAttachment: weapon.glowAttachment,
          }
        : {}),
    }
  })
}

const files = fs.readdirSync(wuxiaQPaths.weaponsDir).sort()
const prefixIndex = buildWeaponPrefixIndex(files)
const slotMappingsByBase = await collectCharacterSlotMappings()
const { presets, textures } = buildDefaultPresets(files)
const characterSets = buildCharacterWeaponSets(files, slotMappingsByBase, prefixIndex)

const catalog = {
  packId: wuxiaQPaths.packId,
  generatedAt: new Date().toISOString(),
  presets,
  textures,
  characterSets,
}

fs.writeFileSync(wuxiaQPaths.weaponsCatalogPath, `${JSON.stringify(catalog, null, 2)}\n`)

const characterCount = Object.keys(characterSets).length
console.log(
  `Weapon catalog generated: ${presets.length} default presets, ${characterCount} character sets -> ${wuxiaQPaths.weaponsCatalogPath}`,
)

if (process.argv.includes('--verbose')) {
  for (const [base, set] of Object.entries(characterSets)) {
    const presetSummary = buildCharacterPresetsFromSet(set)
      .map((preset) => `${preset.id}:${preset.attachment}@${preset.slot}`)
      .join(', ')
    console.log(`  ${base} -> ${presetSummary}`)
  }
}

export { buildCharacterPresetsFromSet, getCharacterBaseId }
