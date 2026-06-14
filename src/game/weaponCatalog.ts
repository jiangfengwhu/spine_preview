import type { WeaponCatalog, WeaponPreset } from './weapon.types'
import { WUXIA_Q_WEAPON_CATALOG_URL } from './wuxiaQ.constants'

const CATALOG_URL = WUXIA_Q_WEAPON_CATALOG_URL

const WEAPON_SLOT_BY_TYPE: Record<WeaponPreset['id'], WeaponPreset['slot']> = {
  sword: 'jian',
  fan: 'jian2',
  knife: 'jian',
  crossbow: 'jian',
}

const WEAPON_LABEL_BY_TYPE: Record<WeaponPreset['id'], string> = {
  sword: '剑',
  fan: '扇',
  knife: '刀',
  crossbow: '弩',
}

const WEAPON_ANIMATION_BY_TYPE: Record<
  WeaponPreset['id'],
  Pick<WeaponPreset, 'idleAnimation' | 'runAnimation'>
> = {
  sword: { idleAnimation: 'idle_sword', runAnimation: 'run_sword' },
  fan: { idleAnimation: 'idle_fan', runAnimation: 'run_fan' },
  knife: { idleAnimation: 'idle_knife', runAnimation: 'run_knife' },
  crossbow: { idleAnimation: 'idle_crossbow', runAnimation: 'run_crossbow' },
}

let catalogPromise: Promise<WeaponCatalog> | null = null

export function loadWeaponCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(CATALOG_URL).then(async (response) => {
      if (!response.ok) {
        return {
          packId: 'wuxia_q',
          presets: [],
          textures: [],
          characterSets: {},
        } satisfies WeaponCatalog
      }

      return response.json() as Promise<WeaponCatalog>
    })
  }

  return catalogPromise
}

export function getCharacterBaseId(characterId: string) {
  return characterId.replace(/_(nan|nv)$/, '')
}

export function buildCharacterWeaponPresets(
  catalog: WeaponCatalog,
  characterId: string,
): WeaponPreset[] | null {
  const characterBase = getCharacterBaseId(characterId)
  const characterSet = catalog.characterSets?.[characterBase]
  if (!characterSet) {
    return null
  }

  return (Object.keys(characterSet.weapons) as WeaponPreset['id'][]).map((weaponType) => {
    const weapon = characterSet.weapons[weaponType]
    if (!weapon) {
      throw new Error(`Missing weapon entry: ${characterBase}/${weaponType}`)
    }

    return {
      id: weaponType,
      label: WEAPON_LABEL_BY_TYPE[weaponType],
      attachment: weapon.attachment,
      slot: weapon.slot ?? characterSet.slots?.[weaponType] ?? WEAPON_SLOT_BY_TYPE[weaponType],
      texture: weapon.texture,
      idleAnimation: WEAPON_ANIMATION_BY_TYPE[weaponType].idleAnimation,
      runAnimation: WEAPON_ANIMATION_BY_TYPE[weaponType].runAnimation,
      ...(weapon.glowTexture
        ? {
            glowTexture: weapon.glowTexture,
            glowAttachment: weapon.glowAttachment,
          }
        : {}),
    }
  })
}

export async function resolveCharacterWeaponPresets(characterId: string) {
  const catalog = await loadWeaponCatalog()
  return buildCharacterWeaponPresets(catalog, characterId) ?? catalog.presets
}

export function findWeaponPreset(catalog: WeaponCatalog, weaponId: string | null) {
  if (!weaponId) {
    return null
  }

  return catalog.presets.find((preset) => preset.id === weaponId) ?? null
}

export function findWeaponPresetFromList(
  presets: WeaponPreset[],
  weaponId: string | null,
) {
  if (!weaponId) {
    return null
  }

  return presets.find((preset) => preset.id === weaponId) ?? null
}
