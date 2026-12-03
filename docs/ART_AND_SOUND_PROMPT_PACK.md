# Snake Juego: AI Art and Sound Prompt Pack (v2)

For image tools (Gemini, ChatGPT, Midjourney and similar) and AI sound-effect tools · Matches the Final Build Specification, sections 4, 6, 16 and 17 · 2 December 2026

## 1. Review of Your Gemini Sheets

### 1.1 What works: keep it
- **Expression sheet**: the strongest asset. Eight clear faces, including a green “seasick” face that is perfect for the *Fruta maldita* dizzy effect. Keep it as the expression master.
- **Three-quarter snake** (right figure of the character sheet): the best proportions and the best personality. Adopt it as the master body reference.
- **Body pieces** (straight, corner, tail tip) and the three color variants (fire, rainbow, gray).
- **Head variants and accessories**: cat, dragon, bunny, frog and alien heads; sunglasses, crown, party hat, bow, mustache and miner helmet. They are cute and readable.
- **Fruit sheet**: apple, golden star, cherry, watermelon, strawberry, grapes, orange, pineapple and donut have clean, distinct silhouettes.
- **Environment swatches** and the sunrise start scene, and the UI icons for speed, map size, timer and sound.

### 1.2 What to fix or replace
- The mode icon sheet copies the competitor’s set one to one (17 objects in the same order). Do not ship it. Replace it with the 20 costume-face badges in section 7.
- Three fruits come from the competitor’s icons (winged apple, skull with leaf crown, half apple with dashed edge). Regenerate them with the original concepts in section 8.
- Character consistency: regenerate the front view with a tapered neck (not a thick stalk) and consistent purple-black eyes using the three-quarter figure as the reference.
- Heads read as slimes: add snake cues (slightly longer snout, tapered neck, nostril dots, highlight stripe).
- Outline rule: characters have **no outline**; objects, fruits and props have a **thin darker outline**.
- Sunrise scene: ask for a 16:9 crop with the head and a coiled body, no empty margins.
- Backgrounds: use a pure white background in every prompt.

### 1.3 Bottom line
Gemini gave a strong, consistent base. With the fixes above and the new roster, it becomes an original set instead of a re-skin.

## 2. Originality Rules for Every Prompt
- Never attach competitor screenshots or the icon grid again. Attach only our own master references: the three-quarter figure and the expression sheet.
- Each mode badge is a costume face plus one signature object, never an object alone.
- Use our selector groups and order.
- End every prompt with: `Original design. Must not resemble any existing game, mascot, character or icon set.`
- Keep a log of prompts and manual edits. Check tool terms for commercial use. Never use any other game's name in a prompt.

## 3. Workflow
1. Lock the masters (body, expressions, heads).
2. Persona sheets (section 6).
3. Mode badges (section 7).
4. Props and fruits (section 8).
5. Environments (section 9).
6. Aftermath storyboards (section 10).
7. HUD and UI icons (section 11).
8. Sounds (section 12).
9. QA and handoff (section 13).

Output rules: `2048 px` or larger, pure white background, no text, no watermark. Name files `art/<category>/<id>_<name>_v01.png`, and keep only the chosen version in `art/final/`.

## 4. Shared Blocks

### 4.1 Style block
```text
Style: soft vinyl-toy vector illustration, flat colors with gentle gradients,
rounded friendly shapes, warm light from the top left, clean edges.
Outline rule: characters have NO outline; objects, fruits and props have a thin
(2 px) darker outline at about 60% opacity. Pure white background, centered,
generous spacing, no text, no watermark. Palette: violet #7B5CFF, light violet
#A794FF, dark violet #5E41E6, cheek pink #FF9FB8, tongue #FF5D73, mint #B8ECD4,
sun yellow #FFC93C, ink #0C2423. Original design. Must not resemble any
existing game, mascot, character or icon set.
```

### 4.2 Consistency block
```text
Same character as the attached master images: identical head shape, eye size
and spacing, large white eyes with dark purple-black pupils and a tiny white
highlight, round pink cheeks, small nostril dots, a short snout, a tapered neck,
a light highlight stripe along the top of the head, violet body. Do not change
the proportions, colors or eye style. Only add what this prompt asks for.
```

### 4.3 Negative list
```text
text, letters, watermark, photorealistic, 3D render, harsh outlines on the character, extra characters, extra limbs, different eye color, scary, gore, realistic snake scales
```

## 5. Master Prompts

### 5.1 Corrected master body
`[Style block] [Consistency block]`
Redraw Chispa as a clean character sheet: (a) three-quarter view of the whole snake curling in an S shape, (b) front view of the head with a TAPERED neck (never a thick stalk), (c) side view, (d) tail tip close-up. Keep the exact proportions of the attached three-quarter figure. Make the head slightly snake-like: a gently longer snout and a subtle brow ridge, still cute.

### 5.2 In-game top-down sprite strip
`[Style block] [Consistency block]`
Top-down view exactly as seen in a grid game, on a perfect square grid, all pieces the same width: (1) the head facing right with the face drawn on top of the head, (2) a straight body segment, (3) a 90 degree corner segment, (4) the tail tip tapering to a rounded end with a slightly lighter dot. Each piece in its own square cell, flat top-down perspective, soft highlight stripe on top, soft drop shadow beneath. No perspective, no side view.

### 5.3 Four extra expressions
`[Style block] [Consistency block]`
Same grid and head size as the attached expression sheet. Four new expressions: scared (wide eyes, tiny sweat drop), mischievous (one eyebrow up, sly smile), zen (eyes closed, calm smile), focused (eyes narrowed, tongue tip out).

## 6. Costume (Persona) Sheets
*(See full fill-ins for all 18 costumed modes + Gemi & Sol y Luna in the prompt pack specification.)*

## 13. QA and Handoff
### 13.2 Folder structure for Antigravity
```text
art/
  masters/        body, expressions, heads
  costumes/       one sheet per mode
  badges/         20 selector badges
  props/          collectibles, builders, world objects
  environments/   board tiles, start scene
  aftermath/      20 storyboards
  ui/             HUD and UI icons
audio/
  <mode>/         move, eat, collide, special
  shared/         UI, unlock, record, milestone, game over
```

### 13.3 Message to Antigravity
The files in `art/` are reference only. Recreate every character, costume, fruit, prop, badge and environment as vector code (canvas paths or inline SVG) following the Final Build Specification, matching the shapes, proportions and palettes. Do not embed the PNG files in the game. Keep each mode chunk at most 8 KB compressed and tell me if any asset cannot be reproduced within that budget.

## 14. Swallow, Tongue and Voice Frames
- **14.1 Mouth states (6 frames):** closed smile, small round `'o'` (2 cells away), wide open, chomp (puffed cheeks + squinting eyes), lip-lick, back to smile.
- **14.2 Fruit entering mouth (6 frames):** head always drawn on top of apple; crumbs spray from corners; neck bulge.
- **14.3 Travelling bulge (6 frames):** lump ~15% wider, tinted red at 40% with small highlight, travelling from neck to tail tip.
- **14.4 Tail plump (3 frames):** slim 55% → plump 108% with sparkle → full width.
- **14.5 Tongue strip (8 frames + 3 variants):** coral `#FF5D73` with lighter tip `#FF9FB8`, wiggle left/right, double flick, plus scared/sleepy/dizzy variants.
- **14.6 Snake voice sounds:** Tongue flick (`150 ms` soft `"tss"`), Eat (`300 ms` happy hiss + gulp), Tail arrival (`100 ms` `"plip"`), Alert (`200 ms` `"ssh"`), Death (`700 ms` deflating hiss + `"pfft"`), Sleepy (`800 ms` `"shhh"`), plus mode flavors.
