export type MonsterCategory = {
  id: string
  label: string
}

export type MonsterCatalogEntry = {
  id: string
  category: string
  label: string
  skeleton: string
  defaultScale: number
  animations: string[]
}

export type MonsterCatalog = {
  generatedAt: string
  count: number
  categories: MonsterCategory[]
  entries: MonsterCatalogEntry[]
}
