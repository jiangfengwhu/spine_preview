import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TextureAtlas } from '@pixi-spine/base'
import * as spine38 from '@pixi-spine/runtime-3.8'

const target = process.argv[2] ?? 'public/players/wuxia_q/xinchun_nan'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', target)
const dirName = path.basename(root)
const atlasText = fs.readFileSync(path.join(root, `${dirName}.atlas`), 'utf8')
const skelBuffer = fs.readFileSync(path.join(root, `${dirName}.skel`))

const atlas = new TextureAtlas(atlasText, () => {})
const loader = new spine38.AtlasAttachmentLoader(atlas)
const binary = new spine38.SkeletonBinary(loader)
const data = binary.readSkeletonData(new Uint8Array(skelBuffer))

console.log('=== animations ===')
for (const animation of data.animations) {
  console.log(`${animation.name} (${animation.duration.toFixed(2)}s)`)
}

console.log('\n=== slots ===')
for (const slot of data.slots) {
  console.log(`${slot.name} | bone: ${slot.boneData.name} | default: ${slot.attachmentName ?? 'null'}`)
}

console.log('\n=== skins ===')
for (const skin of data.skins) {
  const attachmentKeys = []
  skin.getAttachments().forEach((_, key) => attachmentKeys.push(String(key)))
  console.log(`${skin.name} (${attachmentKeys.length} attachments)`)
  if (attachmentKeys.length <= 40) {
    console.log(`  ${attachmentKeys.join(', ')}`)
  }
}

console.log('\n=== atlas region names (weapon-like) ===')
const atlasLines = atlasText.split('\n').filter((line) => line.trim() && !line.includes(':') && !line.startsWith('size'))
for (const line of atlasLines) {
  if (/wuqi|weapon|jian|dao|qiang|gong|fu|弓|剑|刀|枪|棍|杖|锤|斧/i.test(line)) {
    console.log(line.trim())
  }
}

console.log('\n=== animation attachment keys sample (first 3 anims) ===')
for (const animation of data.animations.slice(0, 5)) {
  const attachmentKeys = new Set()
  for (const timeline of animation.timelines) {
    if (timeline instanceof spine38.AttachmentTimeline) {
      for (const attachment of timeline.attachments) {
        if (attachment?.name) {
          attachmentKeys.add(attachment.name)
        }
      }
    }
  }
  if (attachmentKeys.size > 0) {
    console.log(`${animation.name}: ${[...attachmentKeys].slice(0, 20).join(', ')}`)
  }
}
