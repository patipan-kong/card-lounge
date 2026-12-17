# V0.8.0-C: artwork production

Authorized by the owner on 17 December 2026: a feasibility check and one pilot room. Nothing is in the game yet; the Sakura Café is still locked.

## Status

**Sakura Café approved by the owner; batch production of the other Places and Characters authorized** (A-74, 17 December 2026).

| Question | Answer |
| --- | --- |
| Can Codex make and save the pictures? | Yes. Codex CLI 0.178.0 has built-in image generation; it made today's art the same way. No paid API or new dependency |
| Pilot | Landscape and portrait, one generation each, about two minutes together |
| Masters | `../card-lounge-art-source/masters/sakura-cafe-{landscape,portrait}.png`, outside the repository. Prompt: `places-pilot.txt` |
| Game files, not yet in `src/assets` | `../card-lounge-art-source/pilot/lounges/sakura-cafe/`: landscape 179 KB, portrait 160 KB (budget about 170 KB each), thumbnail 14 KB (about 10 KB) |

## Playgama requirements (read 17 December 2026)

- **4.3.1:** AI-made assets are allowed, but a game must not be made entirely from them. The footnote asks for "substantial human refinement of
  the visuals". All illustrations here are AI-made, so every new picture adds to this risk. It is the main open concern.
- **4.1.3:** no religion. The prompts exclude shrines, torii, pagodas and similar.
- **4.2.3:** no brands or known characters. The prompts name none.
- **3.4.3:** all text must be translated. So no writing inside the pictures.
- **1.2.5:** everything ships in the archive. The pictures are local files.

## Owner decisions (A-74)

1. **Sakura Café:** approved, no regeneration.
2. **Enchanted Café:** the approved concept without foreground furniture and writing, in the game's 3:2 and 2:3 formats.
3. **Expressions:** Normal, Happy and Surprised, as in the game. No Sad.
4. **Human refinement (4.3.1):** an open release risk, O-18. Automated processing is not presented as human refinement.

Artwork stays outside the game until the owner approves the complete batch.
