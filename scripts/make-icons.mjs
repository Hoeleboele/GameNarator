// Renders public/favicon.svg into the PNG icons required by the PWA manifest.
import sharp from 'sharp'
import { readFile, mkdir } from 'node:fs/promises'

const svg = await readFile('public/favicon.svg')
await mkdir('public/icons', { recursive: true })

for (const size of [192, 512]) {
  await sharp(svg).resize(size, size).png().toFile(`public/icons/icon-${size}.png`)
}

// Maskable icons need the artwork inside the central safe zone (80%).
const inner = await sharp(svg).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1a1030' } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toFile('public/icons/maskable-512.png')

console.log('Icons generated')
