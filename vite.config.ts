/// <reference types="vitest/config" />
import playgamaBridge from '@playgama/bridge/vite'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// The one source of the version the game displays: package.json.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// Relative paths so the build runs from any folder of the Playgama archive. The Bridge plugin copies the pinned
// playgama-bridge.js next to index.html and loads it as the first script in <head> (SDK required step 2).
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [playgamaBridge({ mode: 'local' })],
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.sim.test.ts', 'node_modules/**'],
  },
})
