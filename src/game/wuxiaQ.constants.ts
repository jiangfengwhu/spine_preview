export const WUXIA_Q_PACK_ID = 'wuxia_q' as const

export const WUXIA_Q_PLAYERS_ROOT = `/players/${WUXIA_Q_PACK_ID}` as const
export const WUXIA_Q_WEAPONS_ROOT = `/weapons/${WUXIA_Q_PACK_ID}` as const

export const WUXIA_Q_SPINE_CATALOG_URL = `${WUXIA_Q_PLAYERS_ROOT}/catalog.json` as const
export const WUXIA_Q_WEAPON_CATALOG_URL = `${WUXIA_Q_WEAPONS_ROOT}/catalog.json` as const

export function wuxiaQPlayerAsset(characterId: string, fileName: string) {
  return `${WUXIA_Q_PLAYERS_ROOT}/${characterId}/${fileName}`
}

export function wuxiaQWeaponAsset(fileName: string) {
  return `${WUXIA_Q_WEAPONS_ROOT}/${fileName}`
}
