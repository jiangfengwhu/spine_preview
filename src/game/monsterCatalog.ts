import type { MonsterCatalog, MonsterCatalogEntry } from './monsterCatalog.types'

const CATALOG_URL = '/monsters/catalog.json'

let catalogPromise: Promise<MonsterCatalog> | null = null

export function loadMonsterCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(CATALOG_URL).then(async (response) => {
      if (!response.ok) {
        throw new Error(`加载怪物目录失败: ${response.status}`)
      }

      return response.json() as Promise<MonsterCatalog>
    })
  }

  return catalogPromise
}

export function filterMonsterCatalog(
  entries: MonsterCatalogEntry[],
  keyword: string,
  category: string | null,
) {
  const normalized = keyword.trim().toLowerCase()

  return entries.filter((entry) => {
    if (category && entry.category !== category) {
      return false
    }

    if (!normalized) {
      return true
    }

    return (
      entry.id.toLowerCase().includes(normalized) ||
      entry.label.toLowerCase().includes(normalized)
    )
  })
}
