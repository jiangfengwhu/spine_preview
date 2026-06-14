import { Assets, Texture } from 'pixi.js'
import { TextureAtlas } from '@pixi-spine/base'

import { readSkelSkeletonData } from './readSkelSkeletonData'
import {
  dedupeSpineAssetLoad,
  getCachedSpineAsset,
  storeSpineAsset,
} from './spineAssetCache'
import { loadWeaponCatalog } from './weaponCatalog'

const WEAPON_ASSET_SUFFIX = '::with-weapons'

export function getSpineAssetKey(skeletonUrl: string) {
  return `${skeletonUrl}${WEAPON_ASSET_SUFFIX}`
}

function getSpineBasePath(skeletonUrl: string) {
  return skeletonUrl.slice(0, skeletonUrl.lastIndexOf('/') + 1)
}

function getSpineFileName(skeletonUrl: string) {
  return skeletonUrl.split('/').pop()?.replace(/\.(skel|json)$/, '') ?? 'spine'
}

async function loadTextureAtlas(atlasText: string, basePath: string) {
  return new Promise<TextureAtlas>((resolve, reject) => {
    new TextureAtlas(
      atlasText,
      (line, callback) => {
        const texturePath = `${basePath}${line.trim()}`
        void Assets.load<Texture>(texturePath)
          .then((texture) => callback(texture.baseTexture))
          .catch(reject)
      },
      (atlas) => {
        if (!atlas) {
          reject(new Error('Spine atlas 加载失败'))
          return
        }

        resolve(atlas)
      },
    )
  })
}

async function injectWeaponRegions(_atlas: TextureAtlas) {
  // 武器 region 按角色在 ensureWeaponPresetResources 中按需注入
}

async function loadSpineAssetWithWeaponsInternal(skeletonUrl: string) {
  const assetKey = getSpineAssetKey(skeletonUrl)
  const cached = getCachedSpineAsset(assetKey)
  if (cached) {
    return cached
  }

  const basePath = getSpineBasePath(skeletonUrl)
  const fileName = getSpineFileName(skeletonUrl)
  const atlasPath = `${basePath}${fileName}.atlas`
  const atlasResponse = await fetch(atlasPath)

  if (!atlasResponse.ok) {
    await Assets.load(skeletonUrl)
    return Assets.get(skeletonUrl)
  }

  const atlasText = await atlasResponse.text()
  const textureAtlas = await loadTextureAtlas(atlasText, basePath)
  await injectWeaponRegions(textureAtlas)

  if (skeletonUrl.endsWith('.skel')) {
    const skeletonResponse = await fetch(skeletonUrl)
    if (!skeletonResponse.ok) {
      throw new Error(`Spine skeleton 加载失败: ${skeletonUrl}`)
    }

    const skeletonBinary = new Uint8Array(await skeletonResponse.arrayBuffer())
    const spineData = readSkelSkeletonData(textureAtlas, skeletonBinary)

    return storeSpineAsset(assetKey, {
      spineData,
      spineAtlas: textureAtlas,
    })
  }

  await Assets.load({
    alias: assetKey,
    src: skeletonUrl,
    data: { spineAtlas: textureAtlas },
  })

  return Assets.get(assetKey)
}

export async function loadSpineAssetWithWeapons(skeletonUrl: string) {
  const assetKey = getSpineAssetKey(skeletonUrl)
  return dedupeSpineAssetLoad(assetKey, () => loadSpineAssetWithWeaponsInternal(skeletonUrl))
}

export async function preloadWeaponTextures() {
  const catalog = await loadWeaponCatalog()
  const textureUrls = new Set<string>()

  for (const preset of catalog.presets) {
    textureUrls.add(preset.texture)
    if (preset.glowTexture) {
      textureUrls.add(preset.glowTexture)
    }
  }

  for (const characterSet of Object.values(catalog.characterSets ?? {})) {
    for (const weapon of Object.values(characterSet.weapons)) {
      if (weapon?.texture) {
        textureUrls.add(weapon.texture)
      }
      if (weapon?.glowTexture) {
        textureUrls.add(weapon.glowTexture)
      }
    }
  }

  await Promise.all([...textureUrls].map((textureUrl) => Assets.load(textureUrl)))
}

export async function unloadSpineAssetWithWeapons(skeletonUrl: string) {
  const assetKey = getSpineAssetKey(skeletonUrl)
  await Promise.all([
    Assets.cache.has(assetKey) ? Assets.unload(assetKey) : Promise.resolve(),
    Assets.cache.has(skeletonUrl) ? Assets.unload(skeletonUrl) : Promise.resolve(),
  ])
}
