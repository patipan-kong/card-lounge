// Collection items whose production art does not exist yet (it comes in V0.8.0-C). They cannot be bought, used, announced
// or seated in a normal build; a playtest build (`npm run build:playtest`) and the dev server offer them with stand-in art.
// Delete an id here when its files are in src/assets; collection.test.ts checks that they are.
export const ART_PENDING: ReadonlySet<string> = new Set([
  'c7', 'c8', 'c9', 'c10', 'c11', 'c12',
  'sakura-cafe', 'beach-club', 'mountain-lodge', 'starlight-rooftop', 'magic-library', 'aurora-lounge',
])

const playtest = () => import.meta.env.DEV || import.meta.env.MODE === 'playtest'

export const isAvailable = (id: string) => !ART_PENDING.has(id) || playtest()
