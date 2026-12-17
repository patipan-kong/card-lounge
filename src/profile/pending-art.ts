// Collection items whose production art does not exist yet: none since V0.8.0-C. An id listed here cannot be bought, used,
// announced or seated in a normal build; a playtest build (`npm run build:playtest`) and the dev server offer it with
// stand-in art. collection.test.ts checks that the list matches the files in src/assets.
export const ART_PENDING: ReadonlySet<string> = new Set<string>()

const playtest = () => import.meta.env.DEV || import.meta.env.MODE === 'playtest'

export const isAvailable = (id: string) => !ART_PENDING.has(id) || playtest()
