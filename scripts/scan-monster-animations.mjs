import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { TextureAtlas } from '@pixi-spine/base'
import { AtlasAttachmentLoader } from '@pixi-spine/runtime-3.8'

import { readSpine36SkeletonData } from '../src/game/spine36/skeletonBinary36.ts'

import { spinesRoot } from './spine-pack-paths.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const monstersRoot = path.join(spinesRoot, 'monsters')
const HIT_PATTERN = /hit|hurt|damage|behit|shouji|injured|wound/i

function mockBaseTexture(width, height) {
  const baseTexture = Object.assign(new EventEmitter(), {
    valid: true,
    realWidth: width,
    realHeight: height,
    alphaMode: 0,
    setSize(nextWidth, nextHeight) {
      this.realWidth = nextWidth
      this.realHeight = nextHeight
    },
  })

  return baseTexture
}

function loadAtlasFromDirectory(directoryPath, fileName) {
  const atlasText = fs.readFileSync(path.join(directoryPath, `${fileName}.atlas`), 'utf8')

  return new Promise((resolve, reject) => {
    new TextureAtlas(
      atlasText,
      (_pageName, callback) => {
        callback(mockBaseTexture(512, 512))
      },
      (atlas) => {
        if (!atlas) {
          reject(new Error(`Atlas 解析失败: ${directoryPath}`))
          return
        }

        resolve(atlas)
      },
    )
  })
}

async function readSkelAnimations(directoryPath, fileName) {
  const skel = fs.readFileSync(path.join(directoryPath, `${fileName}.skel`))
  const atlas = await loadAtlasFromDirectory(directoryPath, fileName)
  const attachmentLoader = new AtlasAttachmentLoader(atlas)
  const skeletonData = readSpine36SkeletonData(attachmentLoader, new Uint8Array(skel))

  return skeletonData.animations.map((animation) => animation.name)
}

function readJsonAnimations(jsonPath) {
  const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  return Object.keys(json.animations ?? {}).sort()
}

async function scanCategory(categoryId) {
  const categoryDir = path.join(monstersRoot, categoryId)
  const summary = {
    total: 0,
    withHit: 0,
    samples: [],
  }

  for (const dirName of fs.readdirSync(categoryDir).sort()) {
    const directoryPath = path.join(categoryDir, dirName)
    if (!fs.statSync(directoryPath).isDirectory()) {
      continue
    }

    const jsonPath = path.join(directoryPath, `${dirName}.json`)
    const skelPath = path.join(directoryPath, `${dirName}.skel`)

    let animations = []
    if (jsonPath.endsWith('.json') && fs.existsSync(jsonPath)) {
      animations = readJsonAnimations(jsonPath)
    } else if (fs.existsSync(skelPath)) {
      animations = await readSkelAnimations(directoryPath, dirName)
    } else {
      continue
    }

    summary.total += 1
    const hitAnimations = animations.filter((name) => HIT_PATTERN.test(name))
    if (hitAnimations.length > 0) {
      summary.withHit += 1
      if (summary.samples.length < 5) {
        summary.samples.push({ id: dirName, hitAnimations, animations })
      }
    }
  }

  return summary
}

const categories = ['small', 'normal']

for (const categoryId of categories) {
  const summary = await scanCategory(categoryId)
  console.log(`\n[${categoryId}] 共 ${summary.total} 个`)
  console.log(`  含受击类动画: ${summary.withHit}`)
  if (summary.samples.length > 0) {
    for (const sample of summary.samples) {
      console.log(`  示例 ${sample.id}: hit=${sample.hitAnimations.join(', ')}`)
    }
  } else {
    const example = fs
      .readdirSync(path.join(monstersRoot, categoryId))
      .find((dirName) => fs.statSync(path.join(monstersRoot, categoryId, dirName)).isDirectory())
    if (example) {
      const jsonPath = path.join(monstersRoot, categoryId, example, `${example}.json`)
      const skelPath = path.join(monstersRoot, categoryId, example, `${example}.skel`)
      const animations = fs.existsSync(jsonPath)
        ? readJsonAnimations(jsonPath)
        : await readSkelAnimations(path.join(monstersRoot, categoryId, example), example)
      console.log(`  示例 ${example} 动画: ${animations.join(', ')}`)
    }
  }
}
