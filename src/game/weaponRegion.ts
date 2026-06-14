import type { Texture } from 'pixi.js'
import type { TextureAtlas, TextureAtlasRegion } from '@pixi-spine/base'
import { RegionAttachment, Skin } from '@pixi-spine/runtime-3.8'

export function configureWeaponAtlasRegion(region: TextureAtlasRegion, texture: Texture) {
  region.texture = texture
}

export function registerWeaponAtlasRegion(atlas: TextureAtlas, attachmentName: string, texture: Texture) {
  const existingRegion = atlas.findRegion(attachmentName)
  if (existingRegion) {
    configureWeaponAtlasRegion(existingRegion, texture)
    return existingRegion
  }

  const region = atlas.addTexture(attachmentName, texture)
  configureWeaponAtlasRegion(region, texture)
  return region
}

export function createWeaponRegionAttachment(
  attachmentName: string,
  region: TextureAtlasRegion,
  slotIndex: number,
  skin: Skin,
) {
  const existing = skin.getAttachment(slotIndex, attachmentName)
  if (existing instanceof RegionAttachment) {
    existing.setRegion(region)
    existing.width = region.width
    existing.height = region.height
    existing.updateOffset()
    return existing
  }

  const attachment = new RegionAttachment(attachmentName)
  attachment.width = region.width
  attachment.height = region.height
  attachment.setRegion(region)
  attachment.updateOffset()
  skin.setAttachment(slotIndex, attachmentName, attachment)
  return attachment
}
