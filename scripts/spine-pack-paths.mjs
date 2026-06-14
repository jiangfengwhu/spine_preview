import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
export const spinesRoot = path.join(scriptDir, '../../spines')

export const YZR3_SPINE_PACK = {
  packId: 'yzr3',
  label: '影之刃3',
  playersDir: path.join(spinesRoot, 'Character'),
  catalogPath: path.join(spinesRoot, 'Character', 'catalog.json'),
  urlPrefix: '/Character',
  nested: false,
}

export const FZJX_SPINE_PACK = {
  packId: 'fzjx',
  label: '放置觉醒',
  playersDir: path.join(spinesRoot, '放置觉醒spine'),
  catalogPath: path.join(spinesRoot, '放置觉醒spine', 'catalog.json'),
  urlPrefix: '/放置觉醒spine',
  nested: true,
}

export const HHXLL_SPINE_PACK = {
  packId: 'hhxll',
  label: '洪荒仙灵录',
  playersDir: path.join(spinesRoot, '洪荒仙灵录'),
  catalogPath: path.join(spinesRoot, '洪荒仙灵录', 'catalog.json'),
  urlPrefix: '/洪荒仙灵录',
  nested: false,
}

export const TCX_SPINE_PACK = {
  packId: 'tcx',
  label: '太初行',
  playersDir: path.join(spinesRoot, '太初行'),
  catalogPath: path.join(spinesRoot, '太初行', 'catalog.json'),
  urlPrefix: '/太初行',
  nested: false,
  scalePath: path.join(spinesRoot, '太初行', 'scale.json'),
}

export const SPINE_PLAYER_PACKS = [YZR3_SPINE_PACK, FZJX_SPINE_PACK, HHXLL_SPINE_PACK, TCX_SPINE_PACK]
