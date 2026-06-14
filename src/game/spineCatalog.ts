import type { SpineCatalog, SpineCatalogEntry, SpinePackOption } from './spineCatalog.types'

const SPINE_CATALOG_URLS = [
  '/Character/catalog.json',
  '/放置觉醒spine/catalog.json',
  '/洪荒仙灵录/catalog.json',
  '/太初行/catalog.json',
] as const

let catalogPromise: Promise<{
  entries: SpineCatalogEntry[]
  packs: SpinePackOption[]
}> | null = null

export function loadSpineCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all(
      SPINE_CATALOG_URLS.map(async (catalogUrl) => {
        const response = await fetch(catalogUrl)
        if (!response.ok) {
          throw new Error(`加载 Spine 目录失败: ${catalogUrl} (${response.status})`)
        }

        return response.json() as Promise<SpineCatalog>
      }),
    ).then((catalogs) => ({
      packs: catalogs.map((catalog) => ({
        packId: catalog.packId,
        label: catalog.label ?? catalog.packId,
      })),
      entries: catalogs.flatMap((catalog) =>
        catalog.entries.map((entry) => ({
          ...entry,
          packId: entry.packId ?? catalog.packId,
        })),
      ),
    }))
  }

  return catalogPromise
}

export function filterSpineCatalog(
  entries: SpineCatalogEntry[],
  keyword: string,
  packId: string | null,
) {
  const normalized = keyword.trim().toLowerCase()

  return entries.filter((entry) => {
    if (packId && entry.packId !== packId) {
      return false
    }

    if (!normalized) {
      return true
    }

    return (
      entry.id.toLowerCase().includes(normalized) ||
      entry.group?.toLowerCase().includes(normalized) === true
    )
  })
}
