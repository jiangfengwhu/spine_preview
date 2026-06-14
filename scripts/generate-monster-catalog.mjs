import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { spinesRoot } from './spine-pack-paths.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const outputPath = path.join(spinesRoot, 'monsters', 'catalog.json')

const MONSTER_CATEGORIES = [
  { id: 'monsters', label: '怪物', dirName: 'monsters', scalePath: path.join(spinesRoot, 'monsters', 'scale.json') },
  { id: '神奇宝贝', label: '神奇宝贝', dirName: '神奇宝贝' },
]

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

function readAnimationNames(jsonPath) {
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

function getDefaultScale(categoryId) {
  if (categoryId === '神奇宝贝') {
    return 0.35
  }

  return 1
}

const entries = []

for (const category of MONSTER_CATEGORIES) {
  const categoryDir = path.join(spinesRoot, category.dirName)
  if (!fs.existsSync(categoryDir)) {
    continue
  }

  const scaleMap = loadScaleMap(category.scalePath)

  for (const dirName of fs.readdirSync(categoryDir).sort()) {
    const dirPath = path.join(categoryDir, dirName)
    if (!fs.statSync(dirPath).isDirectory()) {
      continue
    }

    const skeletonFile = fs
      .readdirSync(dirPath)
      .find((fileName) => fileName.endsWith('.skel') || fileName.endsWith('.json'))

    if (!skeletonFile) {
      continue
    }

    const skeletonPath = path.join(dirPath, skeletonFile)
    const animations = skeletonFile.endsWith('.json') ? readAnimationNames(skeletonPath) : []

    const scaleValue = scaleMap[dirName]
    const defaultScale =
      scaleValue !== undefined ? Number.parseFloat(scaleValue) : getDefaultScale(category.id)

    entries.push({
      id: `${category.id}/${dirName}`,
      category: category.id,
      label: dirName,
      skeleton: `/${category.dirName}/${dirName}/${skeletonFile}`,
      defaultScale,
      animations,
    })
  }
}

const catalog = {
  generatedAt: new Date().toISOString(),
  count: entries.length,
  categories: MONSTER_CATEGORIES.map(({ id, label }) => ({ id, label })),
  entries,
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true })
fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`)

for (const category of MONSTER_CATEGORIES) {
  const count = entries.filter((entry) => entry.category === category.id).length
  console.log(`  ${category.label} (${category.id}): ${count}`)
}

console.log(`Monster catalog generated: ${entries.length} entries -> ${outputPath}`)
