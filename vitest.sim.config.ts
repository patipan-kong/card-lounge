import { defineConfig } from 'vitest/config'

// Long simulations for game completion gates (npm run sim). Not part of npm test.
export default defineConfig({
  test: {
    include: ['src/**/*.sim.test.ts'],
    testTimeout: 30 * 60_000,
  },
})
