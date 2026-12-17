// Packs dist/ into the Playgama upload archive: index.html at the root, forward-slash Latin paths, deflate.
// Node only, no dependencies. Usage: npm run package (builds first).
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const name = `card-lounge-playgama-${version}.zip`
const target = join(root, 'release', name)

const files = []
const walk = dir => readdirSync(dir).sort().forEach(entry => {
  const path = join(dir, entry)
  statSync(path).isDirectory() ? walk(path) : files.push(path)
})
walk(dist)
const paths = files.map(file => relative(dist, file).split('\\').join('/'))
if (!paths.includes('index.html') || !paths.includes('playgama-bridge-config.json') || !paths.includes('playgama-bridge.js')) {
  throw Error('dist/ is missing index.html, playgama-bridge.js or playgama-bridge-config.json. Run npm run build.')
}
const invalid = paths.filter(path => !/^[A-Za-z0-9._\-/]+$/.test(path))
if (invalid.length) throw Error(`Non-Latin file names (requirement 1.3.2): ${invalid.join(', ')}`)
const forbidden = paths.filter(path => /\.(md|map)$|screenshot|review|mock/i.test(path))
if (forbidden.length) throw Error(`Development files in dist: ${forbidden.join(', ')}`)
if (files.some(file => /\.(js|html)$/.test(file) && readFileSync(file, 'utf8').includes('ad-lab'))) throw Error('dist/ contains the pretend ads of src/dev/ad-lab.ts.')

// Every bundled font belongs to a family with a licence here, and the licences go with them, unchanged.
const FAMILIES = { mitr: 'Mitr', rubik: 'Rubik', mplus: 'MPLUSRounded1c', notosanssc: 'NotoSansSC', notosanskr: 'NotoSansKR' }
const fonts = paths.filter(path => /\.(woff2?|ttf|otf)$/i.test(path))
const familyOf = path => FAMILIES[path.split('/').pop().split('-')[0]]
const unknown = fonts.filter(path => !familyOf(path))
if (unknown.length) throw Error(`Fonts without a licence in the archive: ${unknown.join(', ')}`)
// All of them, always: the smallest files are inside the style sheet and have no name of their own.
for (const family of Object.values(FAMILIES)) {
  const licence = `licenses/${family}-OFL.txt`
  if (!(paths.includes(licence) && readFileSync(join(dist, licence)).equals(readFileSync(join(root, `src/assets/fonts/${family}-OFL.txt`))))) {
    throw Error(`dist/${licence} is missing or differs from src/assets/fonts. Run npm run build.`)
  }
}

// Every sound is the approved file, unchanged, and the credits go with them.
const same = (path, source) => paths.includes(path) && readFileSync(join(dist, path)).equals(readFileSync(join(root, source)))
const sounds = readdirSync(join(root, 'src/assets/audio')).filter(file => file.endsWith('.mp3'))
const packed = paths.filter(path => /\.(mp3|ogg|wav|m4a)$/i.test(path))
const copyOf = sound => packed.find(path => path.split('/').pop().startsWith(`${sound.replace('.mp3', '')}-`) && same(path, `src/assets/audio/${sound}`))
if (packed.length !== sounds.length || !sounds.every(copyOf)) throw Error('The sounds in dist/ differ from src/assets/audio. Run npm run build.')
if (!same('licenses/Audio-CREDITS.txt', 'src/assets/audio/CREDITS.txt')) throw Error('dist/licenses/Audio-CREDITS.txt is missing or differs. Run npm run build.')
// The build carries the version of the archive's name: the Bridge reports it and the Lobby shows it.
if (!files.some(file => file.endsWith('.js') && /assets/.test(file) && readFileSync(file, 'utf8').includes(`"${version}"`))) throw Error(`dist/ was not built as version ${version}. Run npm run build.`)

const table = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = data => {
  let c = 0xffffffff
  for (const byte of data) c = table[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
// A fixed timestamp keeps the archive byte-identical for identical builds.
const dosTime = 0, dosDate = ((2026 - 1980) << 9) | (12 << 5) | 1

const locals = [], centrals = []
let offset = 0, unpacked = 0
files.forEach((file, index) => {
  const data = readFileSync(file)
  const packed = deflateRawSync(data, { level: 9 })
  const useDeflate = packed.length < data.length
  const body = useDeflate ? packed : data
  const nameBytes = Buffer.from(paths[index], 'utf8')
  const crc = crc32(data)
  const header = (signature, central) => {
    const buffer = Buffer.alloc(central ? 46 : 30)
    let at = 0
    const u32 = value => { buffer.writeUInt32LE(value, at); at += 4 }
    const u16 = value => { buffer.writeUInt16LE(value, at); at += 2 }
    u32(signature)
    if (central) u16(20)
    u16(20); u16(0x0800); u16(useDeflate ? 8 : 0); u16(dosTime); u16(dosDate)
    u32(crc); u32(body.length); u32(data.length); u16(nameBytes.length); u16(0)
    if (central) { u16(0); u16(0); u16(0); u32(0); u32(offset) }
    return Buffer.concat([buffer, nameBytes])
  }
  const local = Buffer.concat([header(0x04034b50, false), body])
  centrals.push(header(0x02014b50, true))
  locals.push(local)
  offset += local.length
  unpacked += data.length
})
const directory = Buffer.concat(centrals)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(directory.length, 12)
end.writeUInt32LE(offset, 16)
const zip = Buffer.concat([...locals, directory, end])
mkdirSync(join(root, 'release'), { recursive: true })
writeFileSync(target, zip)
const mb = bytes => `${(bytes / 1024 / 1024).toFixed(2)} MB`
console.log(`${relative(root, target)}: ${files.length} files, ${mb(unpacked)} unpacked, ${mb(zip.length)} archive`)
console.log(`sha256 ${createHash('sha256').update(zip).digest('hex')}`)
