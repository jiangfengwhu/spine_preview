import type { Spine } from 'pixi-spine'
import { BLEND_MODES } from '@pixi/constants'
import { Assets, Container, Sprite, Texture } from 'pixi.js'

const WEAPON_GLOW_SPRITE_NAME = 'weapon-glow-overlay'

type SlotWithSprite = {
  currentSprite?: Sprite | null
}

type WeaponGlowBinding = {
  slotName: string
  glowTexture: Texture
}

type SpineWithGlow = Spine & {
  __weaponGlowBindings?: WeaponGlowBinding[] | null
  __weaponGlowSyncInstalled?: boolean
}

export async function loadWeaponGlowTexture(textureUrl: string) {
  const cached = Assets.get(textureUrl) as Texture | undefined
  if (cached) {
    return cached
  }

  return Assets.load<Texture>(textureUrl)
}

export async function applyWeaponGlowOverlay(
  spine: Spine,
  slotName: string,
  glowTextureUrl: string | undefined,
) {
  const spineWithGlow = spine as SpineWithGlow

  if (!glowTextureUrl) {
    clearWeaponGlowOverlay(spine)
    return
  }

  const glowTexture = await loadWeaponGlowTexture(glowTextureUrl)
  spineWithGlow.__weaponGlowBindings = [{ slotName, glowTexture }]
  installWeaponGlowSync(spine)
  syncWeaponGlowOverlays(spine)
}

export function clearWeaponGlowOverlay(spine: Spine) {
  const spineWithGlow = spine as SpineWithGlow
  spineWithGlow.__weaponGlowBindings = null

  for (const slotContainer of spine.slotContainers) {
    removeGlowSprite(slotContainer)
  }
}

export function syncWeaponGlowOverlays(spine: Spine) {
  const bindings = (spine as SpineWithGlow).__weaponGlowBindings
  if (!bindings?.length) {
    return
  }

  const activeSlots = new Set(bindings.map((binding) => binding.slotName))

  for (let slotIndex = 0; slotIndex < spine.slotContainers.length; slotIndex += 1) {
    const slotName = spine.spineData.slots[slotIndex]?.name
    if (slotName && !activeSlots.has(slotName)) {
      removeGlowSprite(spine.slotContainers[slotIndex])
    }
  }

  for (const binding of bindings) {
    const slotIndex = spine.spineData.slots.findIndex((slot) => slot.name === binding.slotName)
    if (slotIndex < 0) {
      continue
    }

    const slot = spine.skeleton.slots[slotIndex] as SlotWithSprite
    const slotContainer = spine.slotContainers[slotIndex]
    const weaponSprite = slot.currentSprite

    if (!weaponSprite?.renderable || !slotContainer.visible) {
      const glowSprite = findGlowSprite(slotContainer)
      if (glowSprite) {
        glowSprite.visible = false
      }
      continue
    }

    let glowSprite = findGlowSprite(slotContainer)
    if (!glowSprite) {
      glowSprite = new Sprite(binding.glowTexture)
      glowSprite.name = WEAPON_GLOW_SPRITE_NAME
      glowSprite.blendMode = BLEND_MODES.ADD
      slotContainer.addChildAt(glowSprite, 0)
    } else if (glowSprite.texture !== binding.glowTexture) {
      glowSprite.texture = binding.glowTexture
    }

    glowSprite.visible = true
    glowSprite.anchor.copyFrom(weaponSprite.anchor)
    glowSprite.position.copyFrom(weaponSprite.position)
    glowSprite.scale.copyFrom(weaponSprite.scale)
    glowSprite.rotation = weaponSprite.rotation
    glowSprite.tint = 0xffffff
  }
}

function installWeaponGlowSync(spine: Spine) {
  const spineWithGlow = spine as SpineWithGlow
  if (spineWithGlow.__weaponGlowSyncInstalled) {
    return
  }

  const originalUpdate = spine.update.bind(spine)
  spine.update = (deltaTime = 0) => {
    originalUpdate(deltaTime)
    syncWeaponGlowOverlays(spine)
  }

  spineWithGlow.__weaponGlowSyncInstalled = true
}

function findGlowSprite(slotContainer: Container) {
  return slotContainer.children.find((child) => child.name === WEAPON_GLOW_SPRITE_NAME) as
    | Sprite
    | undefined
}

function removeGlowSprite(slotContainer: Container) {
  const glowSprite = findGlowSprite(slotContainer)
  if (!glowSprite) {
    return
  }

  slotContainer.removeChild(glowSprite)
  glowSprite.destroy()
}
