import fs from 'node:fs'
import path from 'node:path'

import {
  FZJX_SPINE_PACK,
  HHXLL_SPINE_PACK,
  SPINE_PLAYER_PACKS,
  TCX_SPINE_PACK,
  YZR3_SPINE_PACK,
} from './spine-pack-paths.mjs'

function findSkeletonFile(directoryPath) {
  return fs
    .readdirSync(directoryPath)
    .find((fileName) => fileName.endsWith('.skel') || fileName.endsWith('.json'))
}

function loadScaleMap(scalePath) {
  if (!scalePath || !fs.existsSync(scalePath)) {
    return {}
  }

  try {
    return JSON.parse(fs.readFileSync(scalePath, 'utf8'))
  } catch {
    return {}
  }
}

function readJsonAnimationNames(jsonPath) {
  try {
    const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
    if (!json.animations || typeof json.animations !== 'object') {
      return []
    }

    return Object.keys(json.animations).sort()
  } catch {
    return []
  }
}

function buildFlatPackEntries(pack) {
  const entries = []
  const scaleMap = loadScaleMap(pack.scalePath)

  for (const dirName of fs.readdirSync(pack.playersDir).sort()) {
    const directoryPath = path.join(pack.playersDir, dirName)
    if (!fs.statSync(directoryPath).isDirectory()) {
      continue
    }

    const skeletonFile = findSkeletonFile(directoryPath)
    if (!skeletonFile) {
      continue
    }

    const skeletonPath = path.join(directoryPath, skeletonFile)
    const entry = {
      id: dirName,
      packId: pack.packId,
      skeleton: `${pack.urlPrefix}/${dirName}/${skeletonFile}`,
      animations: skeletonFile.endsWith('.json') ? readJsonAnimationNames(skeletonPath) : [],
    }

    const scaleValue = scaleMap[dirName]
    if (scaleValue !== undefined) {
      entry.defaultScale = Number.parseFloat(scaleValue)
    }

    entries.push(entry)
  }

  return entries
}

function buildNestedPackEntries(pack) {
  const entries = []

  for (const groupId of fs.readdirSync(pack.playersDir).sort()) {
    const groupDir = path.join(pack.playersDir, groupId)
    if (!fs.statSync(groupDir).isDirectory()) {
      continue
    }

    for (const dirName of fs.readdirSync(groupDir).sort()) {
      const directoryPath = path.join(groupDir, dirName)
      if (!fs.statSync(directoryPath).isDirectory()) {
        continue
      }

      const skeletonFile = findSkeletonFile(directoryPath)
      if (!skeletonFile) {
        continue
      }

      const skeletonPath = path.join(directoryPath, skeletonFile)
      entries.push({
        id: `${groupId}/${dirName}`,
        packId: pack.packId,
        group: groupId,
        skeleton: `${pack.urlPrefix}/${groupId}/${dirName}/${skeletonFile}`,
        animations: skeletonFile.endsWith('.json') ? readJsonAnimationNames(skeletonPath) : [],
      })
    }
  }

  return entries
}

function buildPackCatalog(pack) {
  const entries = pack.nested ? buildNestedPackEntries(pack) : buildFlatPackEntries(pack)

  return {
    packId: pack.packId,
    label: pack.label,
    generatedAt: new Date().toISOString(),
    count: entries.length,
    entries,
  }
}

for (const pack of SPINE_PLAYER_PACKS) {
  const catalog = buildPackCatalog(pack)
  fs.writeFileSync(pack.catalogPath, `${JSON.stringify(catalog, null, 2)}\n`)
  console.log(`${pack.label} (${pack.packId}): ${catalog.count} -> ${pack.catalogPath}`)
}

export { buildPackCatalog, YZR3_SPINE_PACK, FZJX_SPINE_PACK, HHXLL_SPINE_PACK, TCX_SPINE_PACK }
