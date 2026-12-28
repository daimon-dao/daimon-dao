# Social assets — Daimon DAO

Social graphics generated from the dApp visual identity (logo, Inter font,
night-blue `#0a1128` · gold `#c9a227` · cream `#f5e9c8` palette). Sober,
"institutional crypto" style: no pump effects, no third-party logos, no price
charts. Inter font (the same as the dApp), at most 3 colors.

Regenerable with the Node script in `scripts/` (uses `@resvg/resvg-js` +
Inter's static TTFs; see the comment at the top of the script). The logo comes
from [`brand/`](brand/README.md): the Illustrator original and its plain-shape
SVG rebuild.

| File | Size | Use |
|---|---|---|
| **`banner-profilo-A-en.png`** | 1500×500 | ⭐ **OFFICIAL BANNER.** X profile header — variant A (no logo), English. The text is the protagonist, centered, with the left and bottom kept clear for the avatar. |
| `banner-profilo-A-it.png` | 1500×500 | Alternative — variant A (no logo), Italian. |
| `banner-profilo-B-en/it.png` | 1500×500 | Alternative — variant B (watermark): text on the left, the logo symbol as a light tone-on-tone watermark in the right corner (not a second full logo). Useful for contexts other than the X profile. |
| `stat-fee.png` | 1600×900 | X post — "11% → 4%", "decided by the DAO, not by a boss". |
| `stat-timelock.png` | 1600×900 | X post — "604,800" seconds of timelock. |
| `stat-owner-mint.png` | 1600×900 | X post — "0 owner · 0 mint". |
| `stat-supply.png` | 1600×900 | X post — "1000B → 21B" with deflation bar. |
| `quote-codice.png` | 1600×900 | X post — "Humans make mistakes. Code doesn't." |
| `quote-verificate.png` | 1600×900 | X post — "Don't trust us. Verify." |
| `g1_announce_X_en.png` | 1600×900 | X post — G1 announcement: "60 / 40", proposal created Mon 16 Nov 2026 12:00 UTC, stake before it to vote, voting 17–22 Nov, 7-day Timelock. Rendered by `scripts/g1.mjs`. |
| `g1_announce_TG_en.png`, `g1_announce_TG_it.png` | 1200×1200 | Telegram — the same G1 announcement, English and Italian. Rendered by `scripts/g1.mjs`. |
| `g1_er_X_en.png` | 1600×900 | X post — "The Myth of Er" (Plato): "The choice comes before the river of forgetting.", the G1 date 16 Nov · 12:00 UTC, over a generative particle scene (seeded, dots only). Rendered by `scripts/g1_er.mjs`. |
| `g1_er_TG_en.png` | 1200×1200 | Telegram — the same Myth of Er card, English. Rendered by `scripts/g1_er.mjs`. |
| `g1_er_TG_it.png` | 1200×1200 | Telegram — the same Myth of Er card, Italian ("La scelta viene prima del fiume dell’oblio.", 16 nov · 13:00 · ora italiana). Rendered by `scripts/g1_er.mjs`. |
| `g1_reminder_X_en.png` | 1600×900 | X post — G1 reminder: "16 Nov · 12:00 UTC" as the giant figure, stake before the proposal to vote on G1. Rendered by `scripts/g1_reminder.mjs`. |
| `g1_reminder_TG_en.png` | 1200×1200 | Telegram — the same reminder, English. Rendered by `scripts/g1_reminder.mjs`. |
| `g1_reminder_TG_it.png` | 1200×1200 | Telegram — the same reminder, Italian ("16 nov · 13:00", "ora italiana"). Rendered by `scripts/g1_reminder.mjs`. |
| `g1_live_X_en.png` | 1600×900 | X post — "G1 · on chain": voting opens 17 Nov · 12:00 UTC, closes 22 Nov, earliest execution 29 Nov. Rendered by `scripts/g1_live.mjs`. |
| `g1_live_TG_en.png` | 1200×1200 | Telegram — the same "G1 · on chain" card, English. Rendered by `scripts/g1_live.mjs`. |
| `g1_live_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: title "G1 · on chain", "Il voto apre il 17 nov · 13:00", "ora italiana · chiude il 22 nov · esecuzione dal 29 nov". Rendered by `scripts/g1_live.mjs`. |
| `g1_result_X_en.png` | 1600×900 | X post — "G1 · approved": "97.5% For", "Queued · executable from 29 Nov, 15:16 UTC", beside a generative particle scene (seed 20261122, dots only): 45 gold particles of equal size, one per address that voted, flow into an hourglass of cream particles (the 7 days of the Timelock). Rendered by `scripts/g1_result.mjs`. |
| `g1_result_TG_en.png` | 1200×1200 | Telegram — the same "G1 · approved" card, English, the scene above the text. Rendered by `scripts/g1_result.mjs`. |
| `g1_result_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "G1 · approvata", "97,5% a favore", "In coda · eseguibile dal 29 nov, 16:16 ora italiana". Rendered by `scripts/g1_result.mjs`. |
| `scripts/g1_result.mjs` | — | The script that renders the three `g1_result_*` cards: one scene built from the fixed seed 20261122, the same in the three images. |
| `g1_executed_X_en.png` | 1600×900 | X post — "G1 · executed": "60 / 40", "Of the BNB from fees: 60% to stakers, 40% to the treasury", beside the hourglass of the result cards after the sand has run (seed 20261129, dots only): the 45 gold particles of equal size, one per address that voted, all rest in the lower bulb. Rendered by `scripts/g1_executed.mjs`. |
| `g1_executed_TG_en.png` | 1200×1200 | Telegram — the same "G1 · executed" card, English, the scene above the text. Rendered by `scripts/g1_executed.mjs`. |
| `g1_executed_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "G1 · eseguita", "60 / 40", "Dei BNB delle fee: 60% agli staker, 40% alla treasury". Rendered by `scripts/g1_executed.mjs`. |
| `scripts/g1_executed.mjs` | — | The script that renders the three `g1_executed_*` cards: one scene built from the fixed seed 20261129, the same in the three images. |
| `quantum_X_en.png` | 1600×900 | X post — "Post-quantum": "0 signatures checked", "0 keys to the treasury", "Verified on chain · BNB Chain block 137398211", beside a sphere of cream dots with one gold state vector and the labels \|0⟩ and \|1⟩. The art is not generated: it is the SVG source of the same name, to which `scripts/quantum.mjs` adds the logo. See [docs/POST_QUANTUM_NOTE.md](../docs/POST_QUANTUM_NOTE.md). |
| `quantum_TG_en.png` | 1200×1200 | Telegram — the same "Post-quantum" card, English, the sphere above the text. Rendered by `scripts/quantum.mjs` from `quantum_TG_en.svg`. |
| `quantum_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "Post-quantistico", "0 firme verificate", "0 chiavi della treasury", "Verificato sulla chain · BNB Chain blocco 137398211". Rendered by `scripts/quantum.mjs` from `quantum_TG_it.svg`. |
| `quantum_X_en.svg`, `quantum_TG_en.svg`, `quantum_TG_it.svg` | — | The sources of the three `quantum_*` cards, drawn outside this repository (text in Inter 400 and 600; the bar and the angle bracket of the ket labels are strokes, since Inter has no U+27E9). Each holds the logo between two marker comments; without that block it has the SHA-256 pinned in the script. |
| `scripts/quantum.mjs` | — | The script that puts the logo (the 96 px medallion of the G1 cards, from `brand/daimon-logo.svg`) into the three `quantum_*.svg` sources and renders the PNGs. It stops if the art differs from the pinned hashes. |
| `migclose_X_en.png` | 1600×900 | X post — migration-close reminder: "28 December 2026" above "01:08:44 UTC" as the giant figure, "The window closes in code. The old DMX pool stays until then." Rendered by `scripts/migclose.mjs`. |
| `migclose_TG_en.png` | 1200×1200 | Telegram — the same migration-close reminder, English. Rendered by `scripts/migclose.mjs`. |
| `migclose_TG_it.png` | 1200×1200 | Telegram — the same reminder, Italian ("28 dicembre 2026", "La finestra si chiude nel codice.", "La vecchia pool DMX resta fino ad allora."). Rendered by `scripts/migclose.mjs`. |
| `proposals_X_en.png` | 1600×900 | X post — voting opens for the four proposals: "22:49 UTC" as the giant figure, "15 December · voting opens", "Four proposals. From the old pool to the new one." Rendered by `scripts/proposals.mjs`. |
| `proposals_TG_en.png` | 1200×1200 | Telegram — the same "voting opens" card, English. Rendered by `scripts/proposals.mjs`. |
| `proposals_TG_it.png` | 1200×1200 | Telegram — the same card, Italian, the same instant in Italian time: "23:49", "15 dicembre · si apre il voto", "Quattro proposte. Dalla vecchia pool alla nuova." Rendered by `scripts/proposals.mjs`. |
| `lastdays_X_en.png` | 1600×900 | X post — last days of the migration: "8" as the giant figure, "days left · 28 December", "The window closes in code." Rendered by `scripts/lastdays.mjs`. |
| `lastdays_TG_en.png` | 1200×1200 | Telegram — the same "last days" card, English. Rendered by `scripts/lastdays.mjs`. |
| `lastdays_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "8", "giorni · 28 dicembre", "La finestra si chiude nel codice." Rendered by `scripts/lastdays.mjs`. |
| `peace_X_en.png` | 1600×900 | X post — season's greetings: "There’s room for everyone.", "Happy holidays, and a world of peace", beside a generative scene (seed 20261225, dots only): the world as one sphere of equal cream dots, no countries, with one string of equal gold lights around it. Drawn by `scripts/wishes.mjs`. |
| `peace_TG_en.png` | 1200×1200 | Telegram — the same greetings card, English, the sphere above the text. Drawn by `scripts/wishes.mjs`. |
| `peace_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "Qui c’è posto per tutti.", "Buone feste, e un mondo di pace". Drawn by `scripts/wishes.mjs`. |
| `scripts/wishes.mjs` | — | The script that draws the three `peace_*` cards as SVG (`node wishes.mjs <daimon-logo.svg> <out dir>`); the PNGs are made from the SVGs with `rsvg-convert` and the Inter font. It also draws the `newyear_*` cards (seed 20261231), which are not in this folder. |
| `phoenix_X_en.png` | 1600×900 | X post — "The phoenix": "The new one carries the old.", "From DMX to DMN", beside a generative scene (seed 20261228, dots only): a phoenix of gold and cream dots rises from embers and ash and holds an egg of cream dots. Drawn by `scripts/phoenix.mjs`. |
| `phoenix_TG_en.png` | 1200×1200 | Telegram — the same "phoenix" card, English, the scene above the text. Drawn by `scripts/phoenix.mjs`. |
| `phoenix_TG_it.png` | 1200×1200 | Telegram — the same card, Italian: "La nuova porta con sé la vecchia.", "Da DMX a DMN". Drawn by `scripts/phoenix.mjs`. |
| `scripts/phoenix.mjs` | — | The script that draws the three `phoenix_*` cards as SVG (`node phoenix.mjs <daimon-logo.svg> <out dir>`); the PNGs are made from the SVGs with `rsvg-convert` and the Inter font. |
| `github-preview.png` | 1280×640 | Repository social preview (Settings → Social preview). |
| `logo-512.png` | 512×512 | Square logo (disc + gold ring, transparent corners): root README header, the GitHub organization avatar and daimon.money. Same bytes as `brand/daimon-logo-ring-512.png`. Rendered by `scripts/brand.mjs`. |
| `brand/` | — | The logo's source of truth (`Logo_DMN_Official.ai`), its SVG rebuild, the gold-ring version (`daimon-logo-ring.svg`) and their PNGs. Which file to use where: [brand/README.md](brand/README.md). |

The social cards (stat/quote) and the GitHub preview are in **English**,
consistent with the official banner and the root README. The banners keep the
IT/EN variants.

## Notes

- **X banner**: the profile avatar (which already shows the Daimon logo)
  overlaps the bottom-left and X crops the edges on mobile. No full logo in
  the banner (it would be a second circle identical to the avatar): variant A
  without logo, variant B with a light watermark on the right. Text kept in
  the safe band, away from the bottom-left corner. Adopted banner: **variant A
  English** (`banner-profilo-A-en.png`). The other three (A-it, B-en, B-it)
  remain as alternatives for other contexts.
- **GitHub social preview**: to be uploaded in *Settings → General → Social
  preview* of the repo (it is not applied automatically from the files in the
  repo).
- The stat/quote templates are reusable: for new data/phrases just change the
  text in the script and regenerate.
