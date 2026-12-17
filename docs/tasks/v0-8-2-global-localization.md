# V0.8.2 Global Localization

## Status

**Completed. Accepted by the owner (A-85), Astra's independent final review Go (A-86), merged into `main`; Localization Freeze.** Approved implementation
`7ba2938f2d04cbee1367e550c171103a4ef66c70`; later commits on this branch are documentation only. Branch `feat/v0.8.2-global-localization`, started from the finalized V0.8.1.1
`main` (`706f98e`). The preparation checkpoint `1fe9abb` is included unchanged as its own commit; its branch and worktree were not touched.
Not tagged, packaged, deployed or uploaded. No V0.9.0 audio work is included.

**Native-language review: not done in any of the ten new languages** (Simplified Chinese, Japanese, Korean, Arabic, Russian, Vietnamese, German,
French, Spanish, Brazilian Portuguese). The texts are AI-written. Each catalog says so in its first line.

## Owner acceptance

Verdict of the owner on 17 December 2026: **PASS**, for the localization implementation and its UI as a whole (A-85).

| Part | State |
| --- | --- |
| Technical localization: 12 languages, 421 texts each, language dialog, loading, fonts, Arabic layout | **Accepted.** 694 of 694 tests, type check and production build passed |
| Linguistic quality of the ten new AI-translated languages | **Not accepted or rejected: native-language review is still to be done** |

Still to be verified:

- Safari.
- Physical phones and tablets.
- The real Playgama host: language from the Bridge, and the language and font files under its address.
- Packaging: `scripts/package.mjs` knows the new fonts and licences but has not been run.

The reported [known limits](#known-limits) are recorded with the acceptance.

## Independent final review and Localization Freeze

Astra's verdict on 17 December 2026, for `7ee3543665426c08501de6a11840becd7f0211e0`: **Go** (A-86).

- Findings: P0 0, P1 0, P2 0. One P3: `package.json` still says 0.7.0. **Required packaging fix in V0.9.0** (done in its candidate, A-87).
- 87 of 87 focused tests passed. The earlier 694 of 694 tests, type check and production build stand.
- All 12 catalogs have exactly 421 unique keys. Lazy loading of languages, font licences and read-only packaging checks passed.

**Localization Freeze:** the 12 languages, the 421 texts, the language dialog, the choice of language, the fonts and the Arabic layout. Changes after this
need a correction found in review, or a new approved feature that brings its own texts.

**Open publication gate: native-language review of the ten new languages.** It must be settled before a release to Playgama.

## What was built

- **Texts:** 12 catalogs with the same 421 keys. The 74 deferred texts (Collection, Places, Records, V0.8.1 engagement, V0.8.1.1 items) and one new
  key, `language.auto`, are filled in. A missing text is a compile error; tests check placeholders, empty texts and texts left in English.
  Character names stay in Latin letters (A-47, A-69).
- **Choice of language:** the player's saved choice, else the language the Playgama Bridge reports, else English. The browser's language is never
  used, nor is the Bridge's own mock platform. `settings.language` keeps its place in save version 2: `null` means Automatic.
- **Selector:** a globe in the Lobby and a Language button in the table menu open one dialog: Automatic, then the 12 languages by their own names.
  A choice applies at once, also during a match. The row in Settings is gone.
- **Loading:** English is in the main bundle; every other language is a separate file, loaded before the first render. If it cannot be loaded the
  game runs in English and the saved choice stays for the next start.
- **Fonts:** local subsets with only the characters the texts use, fetched only when one is on screen. A test reads each WOFF2 file and fails if a
  used character is missing. Sources, revision and licences: [asset manifest](../asset-manifest.md).
- **Arabic:** right-to-left Lobby, dialogs and texts with Latin digits. The table keeps its physical layout.

## Verification

| Check | Result |
| --- | --- |
| `npm test`, one final run | 694 of 694 in 42 files |
| Type check, production build | Pass |
| Layout, 12 languages on 14 screens at 360×640, 412×915, 640×360 and 1366×768 | Findings fixed and the affected cases checked again; the rest is under Known limits |
| Arabic against English, same saves, all six games at 360×640, 640×360 and 1366×768 | Same seat order, card order, piles and buttons; nothing is mirrored. Differences of up to 9 px (Old Maid on a low window: 22 px) come from the size of the labels |
| One round of every game played in Arabic to its result | Pass; order of words, scores and signs corrected |
| Choice: rapid changes, reload, back to Automatic, `de-AT`, unsupported language, no host | Pass |
| Change during a match | Saved match and hand identical; focus returns to the menu |
| Language file blocked | English; saved choice kept; French again at the next start |
| Save with six matches | All matches, XP, Coins, Collection, Missions and Records unchanged after language changes |
| Packaging script | Updated for the new fonts and licences, **not run** (packaging needs approval) |

Emulated windows in Chrome. Physical phones, Safari and the real Playgama host were not tested.

## Sizes

KB (1,024 bytes), production build. "Text" is the language file, raw / gzip. "Fonts" is both weights; WOFF2 is already compressed.

| Language | Text | Fonts beyond Mitr Latin (44.2) |
| --- | --- | --- |
| English | in the main bundle | 0 |
| Thai | 38.1 / 8.3 | 27.9 |
| Chinese (Simplified) | 21.4 / 7.9 | 124.0 |
| Japanese | 26.4 / 8.1 | 115.8 |
| Korean | 25.7 / 8.0 | 49.6 |
| Arabic | 29.9 / 8.4 | 28.1 |
| Russian | 32.8 / 9.1 | 9.1 |
| Vietnamese | 24.9 / 7.7 | 20.5 |
| German | 23.4 / 7.8 | 0 |
| French | 24.2 / 7.8 | 0, or 20.5 where œ is shown |
| Spanish | 23.2 / 7.6 | 0 |
| Portuguese (Brazil) | 23.1 / 7.6 | 0 |

The whole build is 7.0 MB, 0.6 MB more than V0.8.1.1. A player downloads one language of it.

## Known limits

- No native speaker has reviewed the new languages. Review the rules pages first, then buttons, then names.
- A player without a saved choice outside a host that reports a language now starts in English, also with a Thai browser. This is the approved rule
  (Playgama 3.4.2); before, the browser's language was used.
- At 640×360 the Russian subtitle touches the corner of the profile plate by 4 px. Long names use smaller letters there.
- Some long labels take two lines on a 360 px phone (Japanese "Milestones", Vietnamese "Normal" speed).
- Older and unchanged in every language: with several saved matches the Lobby scrolls on upright phones; the "new" dot touches the first letter of
  "Level" on phones up to 390 px; the Hearts "Cards passed" overflow is deferred to V0.9.0.
- When a text changes, its font subset must be exported again (`scripts/localization-glyphs.mjs`); the test stops the change otherwise.

## Owner playtest

| # | Do | Expect |
| --- | --- | --- |
| 1 | Lobby: press the globe, choose a few languages | The change is immediate; the dialog stays open and your choice is marked |
| 2 | Reload | Your choice is kept |
| 3 | Choose Automatic | English on this test page; on Playgama the platform's language |
| 4 | Start a match, open the menu, change the language | Same cards, same turn, new language |
| 5 | Play a round in Arabic on a phone, upright and sideways | Texts read from the right; friends, turn order and cards stay where they are |
| 6 | Look at German, Japanese and Chinese: Lobby, How to Play, Collection, Missions, Records | Nothing is cut off; letters are complete |
| 7 | Thai and English, as before | Nothing has changed except the globe |

---

# Preparation notes (before integration)

Kept as written by the preparation task. Where they differ, the sections above describe the final state.

## Preparation status

Prepared in isolation from finalized V0.8.0-C (`0d71d4aa30eb93d52652f484094f7bae88350a89`). Scope follows [A-68 and A-69](../decision-log.md), the [approved Hybrid decisions](pre-sandbox-hybrid-decisions.md), and [localization section 7](pre-sandbox-expansion-spec.md#7-localization-and-language-selector). The app continues to run its existing EN/TH flow until integration. This branch adds no changes to the existing App, Bridge boot, Save V2, gameplay, rewards, Records, Collection, ads or analytics.

- Twelve locale definitions and native names. Ten new draft catalogs each cover 346 of the baseline's 384 keys, including all 31 rules paragraphs, all gameplay tips, table prompts, results, and ads. The drafts need native-speaker review. Portuguese is Brazilian, Spanish is neutral, and Chinese is Simplified.
- The 38 baseline Collection, item, Place and Records keys and the evolving V0.8.1 engagement and V0.8.1.1 strings are deferred. Keep any authorized spelling and asset naming from the final Collection Freeze, including Enchanted Café.
- The standalone selector, lazy loading, locale choice, formatting and RTL styles are prepared as separate modules. None is wired into the live Lobby or table menu on this branch.

## Wiring after Collection Freeze

1. Rebase onto finalized V0.8.1.1. Diff EN/TH against the preparation base, reconcile any changed source text, then complete the deferred keys and new strings. Require exact key parity with English for every language before exposing it. Keep the intentional shared-string exceptions narrow. Review localized rules first, then controls, then cosmetic names and reward prose.
2. Keep one language type in `src/i18n/languages.ts`. In `profile/save.ts`, use `savedLanguage(settings.language)` so existing EN/TH values and null retain their meaning, newer valid language IDs round-trip, and an invalid preference only falls back for that field. Keep schema V2 and the existing newer-version write guard. The previous parser already treated unknown preferences as null while retaining the rest of the save.
3. In `ui/main.tsx` after loading the save, resolve saved choice, supported Bridge language, then English. Use the real host signal to ignore Bridge's mock platform for detection. Do not pass navigator languages. Normalize region tags, e.g. `pt-PT` uses the Brazilian catalog, `zh-CN` selects Simplified Chinese, and explicit Traditional Chinese falls back to English. Load the chosen catalog before first render while English remains in the entry bundle. A chunk failure renders English with English direction and leaves the saved preference available for the next launch. Check relative Vite chunk paths under a nested hosting path and check an unavailable chunk on the real host. [Playgama QA Tool](https://wiki.playgama.com/playgama/faq/submitting-a-game)
4. Keep the existing synchronous `t`, `LanguageContext`, card naming and score helpers. Install the resolved catalog at startup or before committing a language change. Use the locale's formatting functions for display, with Latin digits in Arabic. On manual selection, load the requested catalog first and let only the latest choice apply. A failed manual load leaves the active language and saved choice in place. Persist a successful manual choice via the current settings write path. Do not persist automatic detection. Apply the language without remounting the match or changing any play state.
5. Mount `LanguageDialog` from a standalone Lobby globe and the table menu's Language button, then remove the Settings row. Use the existing Modal focus behavior and the native-name grid. Give the globe a translated accessible label and a 44px target. Keep the Lobby globe visible without scrolling at 320px/360px and below Play Now in visual emphasis. Choose its final position with Opus's frozen top controls. Validate focus return, rapid reselection, and a switch when an unfinished match is open. [Playgama language-selection requirements](https://wiki.playgama.com/playgama/game-requirements/user-experience-requirements)
6. Apply the effective UI direction at the document root. Adopt the prepared CSS to keep the physical table LTR and make dialog and prompt text RTL. Preserve the seat and hand grid, hitboxes, clockwise turn order, pass directions, and flight coordinates. Keep score and card notation groups isolated from Arabic prose with LTR bidi boundaries where needed. Audit logical inline spacing on the frozen Lobby, selector and dialogs, including saved-match tiles. Do not mirror card ranks, suit marks or physical left/right gameplay labels.

## Terminology and typography

- A rank is the card value and a suit is one of the four marks. A trick is the set of cards won on one play cycle in Hearts. A hand is one deal. In President, a pass sits out until the pile clears; in Hearts, passing cards is the exchange before play. Stock is the face-down draw pile; discard is separate. Sum Ten announces three pairs, and Old Maid makes pairs by equal rank. Use the same terms in rules, prompts, screen reader labels and results.
- Existing Mitr WOFF2 covers the currently declared Latin/Thai CSS ranges. Add Mitr Latin Extended and Vietnamese coverage. Use Rubik subsets for Cyrillic and Arabic, M PLUS Rounded 1c for Japanese, and Noto Sans SC and KR for the corresponding locales. Use script- and language-scoped CSS for CJK so shared Han code points receive the correct regional shapes. The language picker also needs glyphs for all 12 native names before any switch. [Mitr source metadata](https://github.com/google/fonts/blob/main/ofl/mitr/METADATA.pb) · [Rubik license](https://github.com/google/fonts/blob/main/ofl/rubik/OFL.txt) · [M PLUS Rounded 1c metadata](https://github.com/google/fonts/blob/main/ofl/mplusrounded1c/METADATA.pb) · [Noto Sans SC license](https://github.com/google/fonts/blob/main/ofl/notosanssc/OFL.txt) · [Noto Sans KR license](https://github.com/google/fonts/blob/main/ofl/notosanskr/OFL.txt)
- After text freeze, record the exact font source revisions and copyright and OFL notices next to each shipped subset. Confirm the exact Japanese binary's embedded or matching distribution notice; the Google Fonts listing identifies OFL, and the current directory lacks a stand-alone OFL file. Preserve shaping tables for Arabic and heed reserved font names when preparing renamed or modified subsets. Extend the existing Vite license emitter and archive allowlist together. The current packager accepts only Mitr. Use local WOFF2 URLs with no runtime font CDN. [Japanese distribution notice](https://fontsource.org/fonts/m-plus-rounded-1c/about)
- `node --experimental-strip-types scripts/localization-glyphs.mjs <language>` emits normalized Unicode code points for the current draft, common card notation and all selector names. It ran for each locale in this worktree. Once final text is in place, add the final names and runtime formatter symbols to the inventory. Compare required code points with the union of the applicable shipped fonts' Unicode cmap entries at each weight and their CSS ranges. Fail verification on a missing glyph. Inspect Arabic joining, CJK variants, accent marks and signed scores on real browsers. Inventory counts measure required code points; final WOFF2 coverage and file weights still need verification.

## Preparation verification

- Full suite: 654/654 tests across 39 files, including 16 localization tests. Type checking and the existing application production build passed.
- An in-memory Vite build of the prepared catalog entry kept English inline and emitted 11 separate locale chunks. The production application still uses its existing two-language entry.
- Chrome at 360×640 rendered all 12 autonyms, showed a single selected language, and switched the preview from Arabic to Japanese. With the prepared direction CSS applied, the live Crazy Eights seats and hand kept their coordinates as document direction changed.
- All 12 glyph inventories generated. This verifies the inventory inputs and workflow. Final font binaries and coverage checks are due after copy freeze.

## Acceptance after integration

- Run strict coverage and placeholder checks for 12 complete catalogs, full tests, type checking and production build. Confirm lazy chunks and fonts load locally; verify the final font notices travel with their files. Test loss of a non-English chunk and an unsupported Bridge language with a Thai browser.
- Test the language round trip in Save V2 with existing progress and in-progress matches. Check the four specified viewport sizes with EN, TH, DE and AR, then representative CJK and Vietnamese screens. Compare table seat, hand and animation geometry in EN and AR in each table layout.
- Confirm no gameplay, AI, scoring, economy, progression, save or monetization behavior changes. Independent review and owner approval follow.
