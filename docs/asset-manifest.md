# Asset manifest (V0.5.1)

Files under `src/assets`. All illustrations were generated for this project on 16 December 2026 with Codex's built-in image
generation, from the owner's approved concepts (`docs/art/v0.5.1/concept-*.webp`). No stock, third-party or hotlinked artwork.

The full-size PNG masters (1536×1024, 1024×1536 or 1024×1024), the prompts and the export script are **outside this repository**, in
`../card-lounge-art-source` on the owner's machine. Back that folder up: the masters cannot be rebuilt from the WebP files.
To export again: `node export.mjs <path to src/assets>` there. It needs Chrome and no image library.

| File | Size (px) | Weight | Use | Master |
| --- | --- | --- | --- | --- |
| `branding/logo.webp` | 840×444 | 74.6 KB | Lobby logo | `logo.png` |
| `branding/friends.webp` | 1200×440 | 169.0 KB | Portrait lobby, setup | `hero-friends-v2.png` |
| `branding/group-left.webp` | 900×597 | 132.0 KB | Landscape lobby | `group-left.png` |
| `branding/group-right.webp` | 900×604 | 159.3 KB | Landscape lobby | `group-right-v2.png` |
| `characters/oliver/normal.webp` | 320×320 | 26.9 KB | Table, results, avatars | `char-oliver.png` |
| `characters/oliver/happy.webp` | 320×320 | 26.6 KB | Table, results, avatars | `char-oliver.png` |
| `characters/oliver/surprised.webp` | 320×320 | 26.8 KB | Table, results, avatars | `char-oliver.png` |
| `characters/emma/normal.webp` | 320×320 | 28.8 KB | Table, results, avatars | `char-emma.png` |
| `characters/emma/happy.webp` | 320×320 | 28.6 KB | Table, results, avatars | `char-emma.png` |
| `characters/emma/surprised.webp` | 320×320 | 28.6 KB | Table, results, avatars | `char-emma.png` |
| `characters/leo/normal.webp` | 320×320 | 23.6 KB | Table, results, avatars | `char-leo.png` |
| `characters/leo/happy.webp` | 320×320 | 23.2 KB | Table, results, avatars | `char-leo.png` |
| `characters/leo/surprised.webp` | 320×320 | 23.5 KB | Table, results, avatars | `char-leo.png` |
| `characters/noah/normal.webp` | 320×320 | 25.7 KB | Table, results, avatars | `char-noah.png` |
| `characters/noah/happy.webp` | 320×320 | 25.5 KB | Table, results, avatars | `char-noah.png` |
| `characters/noah/surprised.webp` | 320×320 | 26.2 KB | Table, results, avatars | `char-noah.png` |
| `characters/sophie/normal.webp` | 320×320 | 31.3 KB | Table, results, avatars | `char-sophie.png` |
| `characters/sophie/happy.webp` | 320×320 | 30.9 KB | Table, results, avatars | `char-sophie.png` |
| `characters/sophie/surprised.webp` | 320×320 | 31.7 KB | Table, results, avatars | `char-sophie.png` |
| `characters/mia/normal.webp` | 320×320 | 37.8 KB | Table, results, avatars | `char-mia.png` |
| `characters/mia/happy.webp` | 320×320 | 38.4 KB | Table, results, avatars | `char-mia.png` |
| `characters/mia/surprised.webp` | 320×320 | 38.0 KB | Table, results, avatars | `char-mia.png` |
| `characters/cat/normal.webp` | 320×320 | 15.4 KB | The player | `char-cat.png` |
| `characters/cat/happy.webp` | 320×320 | 15.4 KB | The player | `char-cat.png` |
| `characters/cat/surprised.webp` | 320×320 | 15.7 KB | The player | `char-cat.png` |
| `games/crazy-eights.webp` | 400×400 | 34.7 KB | Lobby tile, setup, table badge | `icon-crazy-eights.png` |
| `games/sum-ten.webp` | 400×393 | 26.0 KB | Lobby tile, setup, table badge | `icon-sum-ten.png` |
| `games/old-maid.webp` | 400×414 | 41.6 KB | Lobby tile, setup, table badge | `icon-old-maid.png` |
| `games/president.webp` | 400×357 | 46.6 KB | Lobby tile, setup, table badge | `icon-president.png` |
| `games/hearts.webp` | 400×363 | 20.2 KB | Lobby tile, setup, table badge | `icon-hearts.png` |
| `games/hearts-deluxe.webp` | 400×352 | 41.2 KB | Lobby tile, setup, table badge | `icon-hearts-deluxe.png` |
| `lounges/cozy-cafe/landscape.webp` | 1536×1024 | 172.0 KB | Lounge background | `cafe-landscape.png` |
| `lounges/cozy-cafe/portrait.webp` | 1024×1536 | 164.5 KB | Lounge background | `cafe-portrait.png` |

Illustrations have a transparent background, except the two lounge backgrounds. Expressions of one character share scale and position.

| Other file | Use | Source |
| --- | --- | --- |
| `cards/back-royal-lounge.svg` | Default card back in all six games (`back-lounge.svg` before V0.6.0) | Drawn for this project |
| `cards/back-{cat-paw,cafe-latte,cherry-blossom,ocean-wave,starlight}.svg` | Card backs of the Collection (V0.6.0), 1–2 KB each | Drawn for this project |
| `fonts/mitr-{latin,thai}-{400,600}.woff2` | All screens | Mitr, Cadson Demak, SIL Open Font License 1.1 (`fonts/OFL.txt`, shipped as `licenses/Mitr-OFL.txt`) |

Made in code, not pictures: the card table, its cloth colour per game and the lobby's table edge (CSS, so they fit any window), card faces
(DOM), icons (`ui/Icon.tsx`), the format pictures on the setup screen (inline SVG, `ui/GameSetup.tsx`). Sounds: [audio manifest](audio-manifest.md).

Milestone C added no artwork: the six tables reuse the files above.

Not produced: separate coffee, book and plant decorations (the backgrounds contain them), the future lounges, outfits.
