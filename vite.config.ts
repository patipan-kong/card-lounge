/// <reference types="vitest/config" />
import playgamaBridge from '@playgama/bridge/vite'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// The one source of the version the game displays: package.json.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/** The music and sound credits go with the files (docs/audio-manifest.md). */
const audioCredits: Plugin = {
  name: 'audio-credits',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'licenses/Audio-CREDITS.txt', source: readFileSync(new URL('./src/assets/audio/CREDITS.txt', import.meta.url)) })
  },
}

/** The font licences must travel with the font files (SIL OFL 1.1, condition 2). scripts/package.mjs checks them. */
const fontLicence: Plugin = {
  name: 'font-licence',
  apply: 'build',
  generateBundle() {
    const fonts = new URL('./src/assets/fonts/', import.meta.url)
    for (const name of readdirSync(fonts).filter(file => file.endsWith('-OFL.txt'))) {
      this.emitFile({ type: 'asset', fileName: `licenses/${name}`, source: readFileSync(new URL(name, fonts)) })
    }
  },
}

// Relative paths so the build runs from any folder of the Playgama archive. The Bridge plugin copies the pinned
// playgama-bridge.js next to index.html and loads it as the first script in <head> (SDK required step 2).
export default defineConfig({
  base: './',
  // Sounds stay files: a small one inside the script could not be fetched where the host forbids data: addresses.
  build: { assetsInlineLimit: file => file.endsWith('.mp3') ? false : undefined },
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [playgamaBridge({ mode: 'local' }), fontLicence, audioCredits],
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.sim.test.ts', 'node_modules/**'],
  },
})
