import fs from 'node:fs'
import path from 'node:path'

import { spinesRoot } from './spine-pack-paths.mjs'

const PRESERVED_JSON_NAMES = new Set(['catalog.json', 'scale.json'])
const JUNK_FILE_NAMES = new Set(['免责声明.txt'])

function collectAtlasPageNames(directoryPath) {
  const pageNames = new Set()

  for (const fileName of fs.readdirSync(directoryPath)) {
    if (!fileName.endsWith('.atlas')) {
      continue
    }

    const atlasText = fs.readFileSync(path.join(directoryPath, fileName), 'utf8')
    for (const line of atlasText.split('\n')) {
      const trimmed = line.trim()
      if (trimmed.endsWith('.png')) {
        pageNames.add(trimmed)
        pageNames.add(path.basename(trimmed))
      }
    }
  }

  return pageNames
}

function isSkeletonFile(fileName) {
  if (fileName.endsWith('.skel')) {
    return true
  }

  return fileName.endsWith('.json') && !PRESERVED_JSON_NAMES.has(fileName)
}

function directoryHasSkeleton(directoryPath) {
  for (const fileName of fs.readdirSync(directoryPath)) {
    if (isSkeletonFile(fileName)) {
      return true
    }
  }

  return false
}

function isAtlasDirectory(directoryPath) {
  return fs.readdirSync(directoryPath).some((fileName) => fileName.endsWith('.atlas'))
}

function shouldCleanupDirectory(directoryPath) {
  return isAtlasDirectory(directoryPath)
}

function cleanupAssetDirectory(directoryPath) {
  const referencedPages = collectAtlasPageNames(directoryPath)
  const stats = {
    removedSpine: 0,
    removedPng: 0,
    removedImagesDirs: 0,
    removedImagesPng: 0,
  }

  for (const fileName of fs.readdirSync(directoryPath)) {
    const filePath = path.join(directoryPath, fileName)
    const stat = fs.statSync(filePath)

    if (stat.isDirectory()) {
      if (fileName === 'images') {
        const imageCount = fs.readdirSync(filePath).filter((name) => name.endsWith('.png')).length
        fs.rmSync(filePath, { recursive: true, force: true })
        stats.removedImagesDirs += 1
        stats.removedImagesPng += imageCount
      }
      continue
    }

    if (fileName.endsWith('.spine')) {
      fs.unlinkSync(filePath)
      stats.removedSpine += 1
      continue
    }

    if (fileName.endsWith('.png') && !referencedPages.has(fileName)) {
      fs.unlinkSync(filePath)
      stats.removedPng += 1
    }
  }

  return stats
}

function walkAssetDirectories(directoryPath, totals) {
  if (shouldCleanupDirectory(directoryPath)) {
    const stats = cleanupAssetDirectory(directoryPath)
    totals.assetDirs += 1
    totals.removedSpine += stats.removedSpine
    totals.removedPng += stats.removedPng
    totals.removedImagesDirs += stats.removedImagesDirs
    totals.removedImagesPng += stats.removedImagesPng

    if (!directoryHasSkeleton(directoryPath)) {
      fs.rmSync(directoryPath, { recursive: true, force: true })
      totals.removedIncompleteDirs += 1
    }

    return
  }

  for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      walkAssetDirectories(path.join(directoryPath, entry.name), totals)
    }
  }
}

function cleanupJunkFiles(directoryPath, totals) {
  for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
    const entryPath = path.join(directoryPath, entry.name)

    if (entry.isDirectory()) {
      cleanupJunkFiles(entryPath, totals)
      continue
    }

    if (entry.name === '.DS_Store') {
      fs.unlinkSync(entryPath)
      totals.removedDsStore += 1
      continue
    }

    if (JUNK_FILE_NAMES.has(entry.name)) {
      fs.unlinkSync(entryPath)
      totals.removedTxt += 1
      continue
    }

    if (entry.name.endsWith('.gif')) {
      fs.unlinkSync(entryPath)
      totals.removedGif += 1
      continue
    }

    if (entry.name.endsWith('.txt') && entry.name !== 'catalog.json') {
      fs.unlinkSync(entryPath)
      totals.removedTxt += 1
    }
  }
}

function removeScaleJsonFiles(directoryPath, totals) {
  for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
    const entryPath = path.join(directoryPath, entry.name)

    if (entry.isDirectory()) {
      removeScaleJsonFiles(entryPath, totals)
      continue
    }

    if (entry.name === 'scale.json') {
      fs.unlinkSync(entryPath)
      totals.removedScaleJson += 1
    }
  }
}

const totals = {
  assetDirs: 0,
  removedSpine: 0,
  removedPng: 0,
  removedImagesDirs: 0,
  removedImagesPng: 0,
  removedDsStore: 0,
  removedTxt: 0,
  removedGif: 0,
  removedScaleJson: 0,
  removedIncompleteDirs: 0,
}

walkAssetDirectories(spinesRoot, totals)
cleanupJunkFiles(spinesRoot, totals)
removeScaleJsonFiles(spinesRoot, totals)

console.log('Spine 素材清理完成：')
console.log(`  资产目录: ${totals.assetDirs}`)
console.log(`  删除 .spine: ${totals.removedSpine}`)
console.log(`  删除未引用 PNG: ${totals.removedPng}`)
console.log(`  删除 images/ 目录: ${totals.removedImagesDirs}（含 ${totals.removedImagesPng} 张 PNG）`)
console.log(`  删除 .DS_Store: ${totals.removedDsStore}`)
console.log(`  删除 .txt: ${totals.removedTxt}`)
console.log(`  删除 .gif: ${totals.removedGif}`)
console.log(`  删除 scale.json: ${totals.removedScaleJson}`)
console.log(`  删除无 skel 的无效目录: ${totals.removedIncompleteDirs}`)
