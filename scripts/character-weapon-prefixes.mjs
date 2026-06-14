/** 角色 baseId → 武器贴图文件名前缀（按优先级尝试） */
export const CHARACTER_WEAPON_PREFIXES = {
  bianminghua: null,
  dahanghaijia: ['dh'],
  dianwangaoshou: ['dwc'],
  fengguanxiapei: ['fg'],
  fengkuangdongwucheng: null,
  huanxinjijia: null,
  jinhuayanyun: null,
  luolita: ['y'],
  moranqianqiu: ['mrqq'],
  qingqiujianxian: ['qq'],
  shengdanjie: ['sd'],
  shishengxiongmao: null,
  shishenxiongmao: null,
  tianyuwuxian: ['tywx'],
  wujinxingkong: ['wj'],
  wushangtianbing: null,
  wushuangzhanshen: ['ws'],
  xiaochou: ['joker'],
  xinchun: ['hy'],
  xingxiazhangyi: ['xxzy'],
  xizhaoxiaoxiang: null,
  yinyangshi: ['yys', 'y'],
}

export function getCharacterBaseId(characterId) {
  return characterId.replace(/_(nan|nv)$/, '')
}
