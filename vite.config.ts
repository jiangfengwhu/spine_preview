import path from 'node:path'
import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const spinesDir = path.resolve(rootDir, '../spines')

export default defineConfig({
  plugins: [react()],
  publicDir: spinesDir,
  server: {
    fs: {
      allow: [rootDir, spinesDir],
    },
  },
})
