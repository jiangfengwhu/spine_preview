export type WeaponPreset = {
  id: string
  label: string
  attachment: string
  slot?: string | null
  texture: string
  idleAnimation: string
  runAnimation: string
  glowTexture?: string
  glowAttachment?: string
}

export type CharacterWeaponEntry = {
  attachment: string
  texture: string
  fileName: string
  slot?: string
  glowTexture?: string
  glowAttachment?: string
  glowFileName?: string
}

export type CharacterWeaponSet = {
  prefixes: string[]
  slots?: Partial<Record<WeaponPreset['id'], string>>
  weapons: Partial<Record<WeaponPreset['id'], CharacterWeaponEntry>>
}

export type WeaponTextureEntry = {
  fileName: string
  url: string
  weaponType: string | null
}

export type WeaponCatalog = {
  packId?: string
  generatedAt: string
  presets: WeaponPreset[]
  textures: WeaponTextureEntry[]
  characterSets?: Record<string, CharacterWeaponSet>
}

export type SpineResource = {
  spineData: {
    slots: Array<{ name: string }>
    skins: Array<{
      getAttachment: (slotIndex: number, attachmentName: string) => unknown
      setAttachment?: (slotIndex: number, attachmentName: string, attachment: unknown) => void
    }>
    animations: Array<{ name: string }>
    defaultSkin?: {
      getAttachment: (slotIndex: number, attachmentName: string) => unknown
      setAttachment?: (slotIndex: number, attachmentName: string, attachment: unknown) => void
    }
    findAnimation: (name: string) => unknown
  }
  spineAtlas?: {
    addTexture: (name: string, texture: unknown) => unknown
    findRegion: (name: string) => unknown
  }
}

export const WEAPON_SLOTS = ['jian', 'jian2'] as const
