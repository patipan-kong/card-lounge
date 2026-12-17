// The font files are cut down to the characters in use. When a text changes, this names the characters that are missing;
// docs/asset-manifest.md says how to export the files again.
import { readdirSync, readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
// @ts-expect-error A plain Node script, shared with the font export.
import { inventory } from '../../scripts/localization-glyphs.mjs'

const folder = new URL('../assets/fonts/', import.meta.url)

/** Every character a WOFF2 file maps (its cmap table, formats 4 and 12). */
function charactersOf(file: string): Set<number> {
  const data = readFileSync(new URL(file, folder))
  expect(data.toString('latin1', 0, 4)).toBe('wOF2')
  let at = 48, offset = 0, start = -1
  const base128 = () => { for (let value = 0; ;) { const byte = data[at++]!; value = value * 128 + (byte & 127); if (byte < 128) return value } }
  for (let tables = data.readUInt16BE(12); tables > 0; tables--) {
    const flags = data[at++]!, tag = flags & 63
    if (tag === 63) at += 4
    const length = base128()
    // glyf and loca are transformed unless their version says 3; every other table only with a version.
    const transformed = tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0
    const stored = transformed ? base128() : length
    if (tag === 0) start = offset
    offset += stored
  }
  const font = brotliDecompressSync(data.subarray(at, at + data.readUInt32BE(20)))
  const cmap = font.subarray(start), found = new Set<number>()
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const table = cmap.subarray(cmap.readUInt32BE(8 + i * 8)), format = table.readUInt16BE(0)
    if (format === 12) {
      for (let group = 0; group < table.readUInt32BE(12); group++) {
        for (let c = table.readUInt32BE(16 + group * 12); c <= table.readUInt32BE(20 + group * 12); c++) found.add(c)
      }
    } else if (format === 4) {
      const size = table.readUInt16BE(6)
      for (let j = 0; j < size; j += 2) {
        const last = table.readUInt16BE(14 + j), first = table.readUInt16BE(16 + size + j)
        for (let c = first; c <= last && c < 0xffff; c++) found.add(c)
      }
    }
  }
  return found
}

describe('fonts', async () => {
  const needed = await inventory() as Record<string, string>
  it.each(Object.keys(needed))('%s has every character its texts use', name => {
    const files = readdirSync(folder).filter(file => file.startsWith(`${name}-`))
    expect(files).toEqual(name.endsWith('names') ? [`${name}-600.woff2`] : [`${name}-400.woff2`, `${name}-600.woff2`])
    for (const file of files) {
      const has = charactersOf(file)
      expect([...needed[name]!].filter(c => !has.has(c.codePointAt(0)!)).join(''), file).toBe('')
    }
  })

  it('the shared Mitr files have the Latin and Thai characters of all twelve languages', async () => {
    const { base } = await import('../../scripts/localization-glyphs.mjs' as string) as { base: () => Promise<string> }
    const text = await base()
    for (const weight of [400, 600]) {
      const has = new Set([...charactersOf(`mitr-latin-${weight}.woff2`), ...charactersOf(`mitr-thai-${weight}.woff2`)])
      expect([...text].filter(c => !has.has(c.codePointAt(0)!)).join(' '), `${weight}`).toBe('')
    }
  })
})
