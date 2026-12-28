---
name: afaq-structural-video
description: Produce accurate, animated structural-engineering explainer videos (reels 1080x1920, Iraqi Arabic) for مكتب آفاق العمارة — reinforced-concrete footings, columns, beams, slabs, common site mistakes (❌/✅), CAD-style animated cross-sections with dimensions and bar marks, Iraqi voiceover with word-synced captions, logo + WhatsApp CTA. Use when asked for a construction/structural video, a "مشاكل البناء" reel, a rebar/section animation, or to extend the engineering content library.
---

# afaq-structural-video

Deterministic three.js scene + SVG section drawings rendered frame by frame in headless Chromium
(Playwright, swiftshader), muxed with ffmpeg. Chosen over AI video models because those garble rebar,
dimensions and Arabic text; here every bar, spacing and label is exact and matches the drawings.

## Workflow

1. **Pick the topic** from `references/content-ideas.md` (researched viral angles) or the user's request.
   One topic = one mistake family, 45–65 s.
2. **Fix the technical content first.** Write the member spec (sizes, cover, bars, ties, spacing) and
   check every number against `references/aci318-detailing.md`. Values that depend on design
   (spacing, bar sizes) are shown as *examples* and the video carries the line
   «* القيم للتوضيح — الالتزام دائماً بالمخطط الإنشائي المعتمد». Never present a design value as a rule.
   Use ONLY the owner-confirmed site vocabulary in `references/iraqi-glossary.md` (سبيسر، طلعة، اتاري، كراسي، صبة نظافة، جسر، بتلو، قالب الخشب).
   To prove an example member actually works, check it with the project skills `rc-design` (beams)
   or `apec-col-design` (columns, joints, footings): vendored from concretepy, NSCP 2015 = ACI 318M-14
   based, benchmarks `ALL PASS`. Example: the video beam 300×500, 3Ø16/2Ø16, Ø10@100/200, span 3.4 m,
   wD 15 / wL 6 kN/m → OK, midspan flexure D/C 0.41. Say in the video that values are illustrative.
3. **Script in Iraqi dialect**: hook ≤ 3 s, numbered sections (أولاً… ثانياً…), each = wrong ❌ then
   right ✅, end with «تواصل ويّه مكتب آفاق العمارة على الواتساب: 07748663966» (say digits in groups).
4. **Voice**: ElevenLabs `creative_generate_speech`, model `eleven_v3`, `generations_count: 1`.
   Iraqi voices: Arafat Almnshid `7N1xLmvR6jQolMXWRhvT` (calm, educational — default),
   Mohammed deep narrator `DhfzvPf0OIN8xdGwcHOk`, Ahmed Muhammed `KvjjUiySdVuOZkGn7UQF` (young, social).
   Always re-check ids with `creative_list_voices` (languages ar, search "iraqi"). The status result
   returns per-word timings → save them to `words.js` (`[word, start, end]`); download the MP3 from
   `fallback_download_url` (storage.googleapis.com is reachable).
5. **Build the timeline** in `template/scene.js`: section windows from word times; each element gets
   a build time; camera keys `[t, pos, target]` interpolated in cylindrical coordinates around the
   target; 3D labels `[kind, text, anchor, t0, t1, offsetPx]`; SVG panels in `template/sections.js`
   (`PANELS` with t0/t1 + a draw function using the `Dwg` helper: `rect/path/rrect/bar/dim/leader/text`,
   mm units, y up). When a panel is open the camera view is offset up 330 px (`setViewOffset`).
6. **Preview stills** before rendering: `node shots.js 5 12.5 20 ...` (server: `python3 -m http.server 8790`
   in the template dir) and look at a contact sheet. Check: labels inside frame, no text clipped,
   section labels not overlapping, numbers equal between 3D and section.
7. **Render**: two parallel `node render.js A B` processes (≈5 fps total at 1080x1920), then
   `ffmpeg -framerate 30 -i fr/%05d.jpg -i voice.mp3 -i pad.wav` with sidechain ducking of the pad and
   `loudnorm=I=-14:TP=-1.5`, H.264 CRF 19, AAC 192k, `+faststart`.
8. **Deliver** to `dist/` (gitignored) and send with SendUserFile. Report credits used.

## Free-by-default (owner's instruction: everything free)

Use only free tools unless the user explicitly asks for a paid one, and state the cost first.

| Need | Free tool |
|---|---|
| 3D structural scenes, CAD sections | this template (three.js + Playwright + ffmpeg) |
| Showreel-grade motion, shot list, critique loop, synthesized score/SFX | plugin skill `motion-reel:motion-reel` |
| Fast hook / intro, kinetic typography, beat cuts (1080p60) | `tweenkit:kinetic-cut-video` |
| Step-by-step animated explainer page (wrong vs right, process) | `tweenkit:animation-html` |
| Animated PPTX for clients | `tweenkit:animated-native-pptx` |
| Word-by-word captions, React compositions | `remotion-best-practices`, `remotion-motion-graphics` (free ≤ 3 people) |
| Hand-drawn style cartoon shorts | `animation-studio` plugin |
| Hook, script, captions, hashtags, calendar | `social-media-skills:*` |
| Trend research | vidIQ research tools (no generation) |
| Voice | the office engineer records on a phone (best, free); word timings by local transcription |
| Music | synthesized pad in this template, or motion-reel's synthesized score |

Paid — only on explicit request: ElevenLabs voices, vidIQ/Halai/Higgsfield AI video, Creative Claw, Igly.

## Non-negotiables

- One source of truth for dimensions: the 3D geometry and the SVG section use the same mm values
  (e.g. column 300×300, 8Ø16, ties Ø10, cover 40; footing cover 75 on 100 mm blinding).
- Code facts only from `references/aci318-detailing.md` (ACI 318-19 clause numbers). If a fact is not
  there, verify it (web search, cite) before using it, then add it to the reference.
- Arabic in SVG: no `direction` attribute; leader texts are `text-anchor: middle` placed by estimated
  width (mixed Arabic/Latin otherwise flips). HTML overlays use `dir="rtl"` and the Tajawal fonts.
- Colours: main bars orange `#d2763a`, ties/stirrups yellow `#f0b83c`, chairs/spacers green,
  wrong state red emissive, cutting planes amber. Keep the brand header: the «بوابة الأفق» logo (`template/brand/app_icon.svg` in the header, `brand/mark_cream.svg` on the CTA card; full kit in `dist/brand`, colours navy #0F2A44, gold #C8873A, sand #F5F1EA) + «مكتب آفاق العمارة».
- Do not claim services, prices or guarantees the office did not state.

## Files

| Path | Role |
|---|---|
| `template/index.html` | 1080×1920 page: canvas, HUD, captions, labels, panels, CTA card |
| `template/scene.js` | three.js scene, element animators, camera keys, labels, captions, `window.renderAt(t)` |
| `template/sections.js` | CAD-style animated SVG sections (footing, column A-A + elevation, beam B-B + behaviour, slab) |
| `template/words.js` | word timings from ElevenLabs |
| `template/render.js`, `template/shots.js` | Playwright frame renderer / still previews |
| `references/aci318-detailing.md` | verified detailing rules with clause numbers |
| `references/iraqi-glossary.md` | Iraqi site terms ↔ engineering terms |
| `references/content-ideas.md` | researched topics, hooks and formats that perform |
| `references/tools-and-repos.md` | repos, plugins and libraries evaluated, how to use them |

Libraries needed in the template dir (copy, not committed twice): `three.module.js`,
`RoomEnvironment.js`, `tajawal_bold.ttf`, `tajawal_extrabold.ttf` from
`app/src/main/assets/tour/lib/`.

## Office portfolio and real drawings (use in every new video)

The owner asked that every future video show the office's own work, not invented houses.

- **Facade renders**: `dist/portfolio/afaq_facade_01.jpg` … `_20.jpg` (19 facades by «آفاق العمارة»; number 18 was removed at the owner's request: modern, neoclassic, night/day, and a few Blender clay models with a caption bar). Not committed: the repo is public, so ask the owner before publishing them there.
  - Use 8–12 photoreal ones as a fast montage (≈0.2 s each, slight zoom punch) titled «من تصاميم آفاق العمارة» just before the CTA, and/or cycling dimmed behind the CTA card.
  - Pair a clay model with its finished render (e.g. 02 → 01, 05/06 → 07/08, 11 → 10) for a "من الموديل إلى الإظهار" reveal.
  - Never present a render as a built house unless the owner says it was executed; label renders «الإظهار النهائي» or «تصميم مقترح».
  - Do not use images that carry another office's badge (e.g. the yellow-helmet logo): the owner had `afaq_facade_18` removed. Check every new image for third-party watermarks.
- **Drawing sets**: `dist/plans/afaq_house_10x20_plans.pdf` (13 sheets: G-00 cover, A-00 site, A-01 ground, A-02 first, A-03 roof, A-04 facade, A-05 section, A-06/A-07 doors & windows, E-01/E-02, P-01/P-02).
  - Rasterise with `pdftoppm -r 300`, crop the drawing area, and show each sheet **full screen width for ≈2 s**, panned slowly top→bottom with a caption bar (sheet name + number). A thumbnail or a 1-second flash is not enough: the owner said it "did not include the plans".
  - Insert short pauses in the voice (music continues) so the viewer can read the sheets.
  - A 3D massing built from the sheet dimensions (setbacks, levels, window schedule) can rise from the plan texture, then cut to the real render.
- Reel 1 (`dist/afaq_reel1_la_tabni_v3.mp4`) is the reference for this sequence.

## explainer-video engine (vendored skill, MIT)

`.claude/skills/explainer-video` (from doorlessai/explainer-video) adds 133 deterministic Three.js/Canvas styles, a readcheck QA gate (clipped/overlapping text, frozen frames) and 14 procedural Foley cues.
- The engine is not in this repo. Bootstrap it as its SKILL.md says (`git clone --depth 1` into `~/.cache/doorlessai/explainer-video`, then `npm install --ignore-scripts`). In the cloud container also `export CHROME_PATH=/opt/pw-browsers/chromium` (it does not find Playwright's Chromium by itself).
- Styles that fit Afaq content: `structural-load-sketch` (RC section on graph paper, load arrows, failure modes — best match), `engineering-force-diagram`, `civic-infra-exploded`, `lesics-engineering-3d`, `machine-cutaway-3d`, `heritage-architecture-walk`, `quiz-countdown-hook` and `viral-retention-hook` (hooks), `before-after-ux-slider` (❌/✅ comparisons), `rich-vs-broke-cashflow` / `inflation-basket-shrink` (cost reels).
- Its free TTS (`edge-tts`, Iraqi voices `ar-IQ-BasselNeural` / `ar-IQ-RanaNeural`) needs `speech.platform.bing.com` (now allowed in this environment). Run it with `--proxy "$HTTPS_PROXY"`; aiohttp ignores the proxy variables otherwise. The owner heard the Bassel and Rana samples and rejected them ("not beautiful"): always use the ElevenLabs voice Arafat Almnshid (7N1xLmvR6jQolMXWRhvT, eleven_v3).
- Its demo text is English and left-to-right. For Arabic set `direction = "rtl"` on the canvas context and check the result with readcheck plus a contact sheet before rendering.
- Keep the Afaq rules above: Iraqi terms, the office's own facades and drawings, logo + WhatsApp CTA, no invented prices or guarantees.


## Reference account the owner learns from (Dec 2026)

Public Facebook profile «المهندسة نور احمد» (Iraqi engineer, talking head): a site-topic reel (الحدل وتكسر الأرضيات, 85 s) got 9.9K views and 28 comments; a 142 s design-set reel got 6.6K; an 8 s personal-opinion reel got 43.8K views and 74 comments. Lessons for Afaq reels:
- A real person's face and Iraqi voice for at least the first 2–3 s, then the office's drawings and animations.
- One site problem per reel (الحدل، صبة النظافة، السبيسر، الجسر، البتلو), phrased as the viewer's own question.
- A clear engineering opinion ("رأيي بصراحة…") draws comments; even corrections in the comments raise reach.
- On Facebook a 60–90 s reel works when the speaker is trusted. On Instagram and TikTok stay at 20–40 s.
- Learn the format only. Never copy her scripts, footage or wording.

## Sister skill: afaq-iraqi-house-design (owner's own, synced plugin)

The owner built `afaq-iraqi-house-design` in another Claude conversation. It is the source of truth for the office's design and site rules. When a video shows a house, a drawing, rebar, a stair or a quantity, follow it:
- Main bars Ø12 or Ø16 only (prefer Ø16). Ø10 is for اتاري (stirrups) only. Never show Ø8 or Ø10 main steel.
- Stair: riser 17 cm, tread 31 cm, width 1.05 m between plastered faces.
- Walls, jambs and side walls 25 cm. Balconies level with the first-floor finish.
- Facades: Iraqi yellow brick with لبخ (cement plaster). No stone or wood cladding in 3D models of Afaq houses; a dark veined look is paint on the front face only. Neighbour side walls stay plain.
- Site words it adds: أشاير (starter bars), لبخ, الصنايعي.
- Every structural visual carries «يُعتمد إنشائياً من مهندس مختص قبل الصب» or the existing «القيم للتوضيح» line.
- Office identity: both numbers 07748663966 | 07702944026 on the CTA card (WhatsApp on the first).
- When a reel is about the 10×20 south-facing project, take its levels, rooms, stair and the 44.24 m³ (order ≈ 46.4 m³) slab quantity from that skill rather than inventing numbers.
