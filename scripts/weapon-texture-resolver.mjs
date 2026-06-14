const WEAPON_TYPE_ALIASES = {
  sword: ['sword', 'dao'],
  fan: ['fan', 'shan'],
  knife: ['knife'],
  crossbow: ['crossbow', 'nu', 'gong', 'gun'],
}

const SKIP_TEXTURE_PATTERN =
  /glow|mask|breast|tou_|mas_\d|_zd|arrow|dilie|yh_|pf_huo|bihsou|shu\d|maozi|doumao|jianjia/i

export function normalizeAttachmentName(prefix, weaponType) {
  const normalizedPrefix = prefix.replace(/[-_]+$/g, '').replace(/_/g, '-')
  return `${normalizedPrefix}-${weaponType}`
}

export function texturePriority(fileName, weaponType) {
  const lower = fileName.toLowerCase()

  if (SKIP_TEXTURE_PATTERN.test(lower)) {
    return 100
  }

  if (lower.includes('glow')) {
    return 90
  }

  if (lower.includes('mask') && !lower.includes('mas_tex')) {
    return 80
  }

  const aliases = WEAPON_TYPE_ALIASES[weaponType]
  const hasPrimaryAlias = aliases.some((alias, index) => index === 0 && lower.includes(alias))
  if (hasPrimaryAlias && (lower.includes('1-tex') || lower.includes('1_tex') || lower.endsWith('1.png'))) {
    return 0
  }

  if (hasPrimaryAlias && (lower.includes('-tex') || lower.includes('_tex') || lower.endsWith('.png'))) {
    return 1
  }

  if (hasPrimaryAlias) {
    return 2
  }

  return 10
}

function matchesPrefix(fileName, prefix) {
  const lower = fileName.toLowerCase()
  const normalizedPrefix = prefix.toLowerCase().replace(/[-_]+$/, '')

  return (
    lower.startsWith(`${normalizedPrefix}-`) ||
    lower.startsWith(`${normalizedPrefix}_`) ||
    lower.startsWith(normalizedPrefix)
  )
}

function matchesWeaponType(fileName, weaponType) {
  const lower = fileName.toLowerCase()
  return WEAPON_TYPE_ALIASES[weaponType].some((alias) => lower.includes(alias))
}

function stripExtension(fileName) {
  return fileName.replace(/\.png$/i, '')
}

function extractVariantNumber(fileName) {
  const stem = stripExtension(fileName).toLowerCase()
  const glowMatch = stem.match(/glow(\d+)/i)
  if (glowMatch) {
    return Number.parseInt(glowMatch[1], 10)
  }

  const weaponMatch = stem.match(
    /(?:sword|fan|knife|crossbow|dao|shan|nu|gong|gun)(\d+)/i,
  )
  if (weaponMatch) {
    return Number.parseInt(weaponMatch[1], 10)
  }

  const trailingMatch = stem.match(/(\d+)(?:[-_]?tex)?$/i)
  return trailingMatch ? Number.parseInt(trailingMatch[1], 10) : null
}

function getWeaponStemCandidates(weaponFile) {
  const weapon = stripExtension(weaponFile).toLowerCase()
  const candidates = new Set([
    weapon,
    weapon.replace(/[-_]?tex$/i, ''),
    weapon.replace(/[-_]?\d+[-_]?tex$/i, ''),
  ])

  for (const candidate of [...candidates]) {
    if (/\d$/.test(candidate)) {
      candidates.add(candidate.replace(/\d+$/, ''))
    }
  }

  return [...candidates]
}

function glowMatchesWeapon(glowFile, weaponFile) {
  const glow = stripExtension(glowFile).toLowerCase()

  if (!glow.includes('glow')) {
    return false
  }

  for (const core of getWeaponStemCandidates(weaponFile)) {
    if (glow.startsWith(`${core}-glow`) || glow.startsWith(`${core}_glow`)) {
      return true
    }

    if (glow.includes(`${core}-glow`) || glow.includes(`${core}_glow`)) {
      return true
    }
  }

  return false
}

function glowMatchPriority(glowFile, weaponFile) {
  const weaponVariant = extractVariantNumber(weaponFile)
  const glowVariant = extractVariantNumber(glowFile)
  let score = 0

  if (weaponVariant !== null && glowVariant !== null) {
    score += Math.abs(weaponVariant - glowVariant) * 10
  } else if (weaponVariant !== null && glowVariant === null && weaponVariant !== 1) {
    score += 20
  }

  const weaponHasTex = /tex/i.test(weaponFile)
  const glowHasTex = /tex/i.test(glowFile)
  if (weaponHasTex !== glowHasTex) {
    score += 5
  }

  if (/#\d+/i.test(glowFile)) {
    score += 50
  }

  return score
}

export function findWeaponGlowTextureFile(files, prefixes, weaponType, weaponFileName) {
  const prefixList = Array.isArray(prefixes) ? prefixes : [prefixes]

  for (const prefix of prefixList) {
    const candidates = files.filter(
      (fileName) =>
        fileName.endsWith('.png') &&
        matchesPrefix(fileName, prefix) &&
        matchesWeaponType(fileName, weaponType) &&
        glowMatchesWeapon(fileName, weaponFileName),
    )

    if (candidates.length === 0) {
      continue
    }

    candidates.sort((left, right) => {
      const priorityDelta =
        glowMatchPriority(left, weaponFileName) - glowMatchPriority(right, weaponFileName)
      if (priorityDelta !== 0) {
        return priorityDelta
      }

      return left.localeCompare(right)
    })

    return {
      fileName: candidates[0],
      prefix,
    }
  }

  return null
}

export function findWeaponTextureFile(files, prefixes, weaponType) {
  const prefixList = Array.isArray(prefixes) ? prefixes : [prefixes]

  for (const prefix of prefixList) {
    const candidates = files.filter(
      (fileName) =>
        fileName.endsWith('.png') &&
        matchesPrefix(fileName, prefix) &&
        matchesWeaponType(fileName, weaponType),
    )

    if (candidates.length === 0) {
      continue
    }

    candidates.sort(
      (left, right) => texturePriority(left, weaponType) - texturePriority(right, weaponType),
    )

    return {
      fileName: candidates[0],
      prefix,
    }
  }

  return null
}
