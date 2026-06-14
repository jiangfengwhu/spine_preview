import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { spinesRoot } from './spine-pack-paths.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))

export const wuxiaQPaths = {
  packId: 'wuxia_q',
  playersDir: path.join(spinesRoot, 'players', 'wuxia_q'),
  weaponsDir: path.join(spinesRoot, 'weapons', 'wuxia_q'),
  playersCatalogPath: path.join(spinesRoot, 'players', 'wuxia_q', 'catalog.json'),
  weaponsCatalogPath: path.join(spinesRoot, 'weapons', 'wuxia_q', 'catalog.json'),
  playersUrlPrefix: '/players/wuxia_q',
  weaponsUrlPrefix: '/weapons/wuxia_q',
}
