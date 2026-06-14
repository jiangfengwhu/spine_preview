import { CHARACTER_WEAPON_PREFIXES } from './character-weapon-prefixes.mjs'

const WEAPON_TYPE_PATTERN = /(?:sword|fan|knife|crossbow|dao|shan|nu|gong|gun)/i

function inferWeaponType(fileName) {
  const lower = fileName.toLowerCase()
  if (lower.includes('crossbow') || lower.includes('nu') || lower.includes('gong')) {
    return 'crossbow'
  }
  if (lower.includes('sword') || lower.includes('dao')) {
    return 'sword'
  }
  if (lower.includes('fan') || lower.includes('shan')) {
    return 'fan'
  }
  if (lower.includes('knife')) {
    return 'knife'
  }

  return null
}

export function extractWeaponPrefix(fileName) {
  const match = fileName.match(/^([a-zA-Z0-9]+)[-_](?:sword|fan|knife|crossbow|dao|shan|nu|gong|gun)/i)
  if (!match) {
    return null
  }

  return match[1].replace(/[-_]+$/g, '').toLowerCase()
}

export function buildWeaponPrefixIndex(files) {
  const index = new Map()

  for (const fileName of files) {
    if (!fileName.endsWith('.png') || !WEAPON_TYPE_PATTERN.test(fileName)) {
      continue
    }

    const prefix = extractWeaponPrefix(fileName)
    const weaponType = inferWeaponType(fileName)
    if (!prefix || !weaponType) {
      continue
    }

    if (!index.has(prefix)) {
      index.set(prefix, new Set())
    }

    index.get(prefix).add(weaponType)
  }

  return index
}

function scorePrefixMatch(prefix, characterBase) {
  const normalizedPrefix = prefix.toLowerCase()
  const normalizedBase = characterBase.toLowerCase()

  if (normalizedBase.startsWith(normalizedPrefix) && normalizedPrefix.length >= 2) {
    return 12
  }

  if (normalizedBase.includes(normalizedPrefix) && normalizedPrefix.length >= 2) {
    return 10
  }

  const parts = normalizedBase.split(/[_-]/).filter(Boolean)
  const initials = parts.map((part) => part[0] ?? '').join('')
  if (normalizedPrefix === initials && normalizedPrefix.length >= 2) {
    return 14
  }

  const compact = parts.map((part) => part.slice(0, 2)).join('')
  if (compact.startsWith(normalizedPrefix) || normalizedPrefix.startsWith(compact.slice(0, 2))) {
    return 6
  }

  return 0
}

export function inferPrefixesForCharacter(characterBase, prefixIndex) {
  const manual = CHARACTER_WEAPON_PREFIXES[characterBase]
  if (manual !== undefined) {
    return manual
  }

  const candidates = []

  for (const [prefix, weaponTypes] of prefixIndex.entries()) {
    if (weaponTypes.size < 2) {
      continue
    }

    const score = scorePrefixMatch(prefix, characterBase)
    if (score <= 0) {
      continue
    }

    candidates.push({
      prefix,
      score,
      weaponTypes: weaponTypes.size,
    })
  }

  candidates.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score
    }

    return right.weaponTypes - left.weaponTypes
  })

  if (candidates.length === 0) {
    return null
  }

  return [candidates[0].prefix]
}
