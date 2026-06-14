export type SpineCatalogEntry = {
  id: string
  skeleton: string
  packId: string
  group?: string
  animations?: string[]
  defaultScale?: number
}

export type SpineCatalog = {
  packId: string
  label?: string
  generatedAt: string
  count: number
  entries: SpineCatalogEntry[]
}

export type SpinePackOption = {
  packId: string
  label: string
}
