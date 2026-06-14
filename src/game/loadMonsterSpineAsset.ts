import { Assets, Texture } from 'pixi.js'
import { TextureAtlas } from '@pixi-spine/base'

import { readSkelSkeletonData } from './readSkelSkeletonData'
import {
  dedupeSpineAssetLoad,
  getCachedSpineAsset,
  storeSpineAsset,
} from './spineAssetCache'

const MONSTER_ASSET_SUFFIX = '::monster-spine'

export function getMonsterSpineAssetKey(skeletonUrl: string) {
  return `${skeletonUrl}${MONSTER_ASSET_SUFFIX}`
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

async function loadMonsterSpineAssetInternal(skeletonUrl: string) {
  const assetKey = getMonsterSpineAssetKey(skeletonUrl)
  const cached = getCachedSpineAsset(assetKey)
  if (cached) {
    return cached
  }

  if (skeletonUrl.endsWith('.json')) {
    await Assets.load(skeletonUrl)
    return Assets.get(skeletonUrl)
  }

  if (!skeletonUrl.endsWith('.skel')) {
    throw new Error(`不支持的怪物 Spine 格式: ${skeletonUrl}`)
  }

  const basePath = getSpineBasePath(skeletonUrl)
  const fileName = getSpineFileName(skeletonUrl)
  const atlasPath = `${basePath}${fileName}.atlas`
  const atlasResponse = await fetch(atlasPath)

  if (!atlasResponse.ok) {
    throw new Error(`怪物 atlas 加载失败: ${atlasPath}`)
  }

  const atlasText = await atlasResponse.text()
  const textureAtlas = await loadTextureAtlas(atlasText, basePath)
  const skeletonResponse = await fetch(skeletonUrl)

  if (!skeletonResponse.ok) {
    throw new Error(`怪物 skeleton 加载失败: ${skeletonUrl}`)
  }

  const skeletonBinary = new Uint8Array(await skeletonResponse.arrayBuffer())
  const spineData = readSkelSkeletonData(textureAtlas, skeletonBinary)

  return storeSpineAsset(assetKey, {
    spineData,
    spineAtlas: textureAtlas,
  })
}

export async function loadMonsterSpineAsset(skeletonUrl: string) {
  const assetKey = getMonsterSpineAssetKey(skeletonUrl)
  return dedupeSpineAssetLoad(assetKey, () => loadMonsterSpineAssetInternal(skeletonUrl))
}

export async function unloadMonsterSpineAsset(skeletonUrl: string) {
  const assetKey = getMonsterSpineAssetKey(skeletonUrl)
  if (Assets.cache.has(assetKey)) {
    await Assets.unload(assetKey)
  }

  if (Assets.cache.has(skeletonUrl)) {
    await Assets.unload(skeletonUrl)
  }
}
