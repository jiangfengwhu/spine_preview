import { BaseTexture, Texture } from 'pixi.js'
import type { Spine } from 'pixi-spine'
import type { TextureAtlasPage } from '@pixi-spine/base'

import { ORIGINAL_ATLAS_URL } from './outfit.types'

function findAtlasPage(spine: Spine): TextureAtlasPage | null {
  for (const container of spine.slotContainers) {
    for (const child of container.children) {
      const region = (child as { region?: { page?: TextureAtlasPage } }).region
      if (region?.page) {
        return region.page
      }
    }
  }
  return null
}

export async function applySpineAtlasTexture(spine: Spine, atlasSource: string | null) {
  const page = findAtlasPage(spine)
  if (!page) {
    return false
  }

  const source = atlasSource ?? ORIGINAL_ATLAS_URL
  const nextBase = BaseTexture.from(source)

  await new Promise<void>((resolve) => {
    if (nextBase.valid) {
      resolve()
      return
    }
    nextBase.once('loaded', () => resolve())
    nextBase.once('error', () => resolve())
  })

  const previousBase = page.baseTexture
  page.baseTexture = nextBase
  page.width = nextBase.width
  page.height = nextBase.height

  for (const container of spine.slotContainers) {
    for (const child of container.children) {
      const display = child as {
        region?: {
          page?: TextureAtlasPage
          texture?: Texture
          width?: number
          height?: number
          u?: number
          v?: number
          u2?: number
          v2?: number
          rotate?: boolean
        }
        texture?: Texture
      }

      const region = display.region
      if (!region?.texture) {
        continue
      }

      const frame = region.texture.frame.clone()
      region.texture = new Texture(nextBase, frame, region.texture.orig, region.texture.trim, region.texture.rotate)
      if (display.texture) {
        display.texture = region.texture
      }
    }
  }

  spine.skeleton.setToSetupPose()
  spine.state.apply(spine.skeleton)
  spine.skeleton.updateWorldTransform()
  spine.update(0)

  if (previousBase && previousBase !== nextBase) {
    previousBase.destroy()
  }

  return true
}
