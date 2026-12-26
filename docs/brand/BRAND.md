# PACTA brand guide

Navy and white carry the screen. Electric blue moves money. Electric orange means a payment is protected.

## Logo

| Asset | File | Use |
|---|---|---|
| Logo as supplied | `docs/brand/pacta-logo-source.png` | Source, never edited |
| Logo master, 1024px | `docs/brand/pacta-logo-1024.png` | Posts and print. The same drawing with the P filled white, because the source has a transparent P |
| Logo, 192px | `frontend/public/brand/pacta-logo.png` | Header, footer, splash |
| Logo, 640px | `frontend/public/brand/pacta-logo-640.png` | Landing page hero |
| Simplified mark | `frontend/public/pacta-icon.svg` | White P on flat orange `#FF5F1F`. Installed-app icons and small marks inside the app |
| Tab icon | `frontend/public/favicon.ico`, `favicon-16x16.png`, `-32x32`, `-96x96` | The full cube, trimmed to its edges (owner decision, 2026-12-26) |
| Link preview | `frontend/public/og-image.png` | 1200 x 630, "Payments made simple. Protection made certain." |

The full logo blurs below about 24px, so small icons use the simplified mark. The browser tab is the one exception. Keep clear space around the logo of at least a quarter of its width.

The logo gradient, about `#F5A21F` to `#E2272B`, belongs to the logo and the one hero mark on the landing page. It never appears on text, buttons or cards.

## Colors and their jobs

A screen is about 60% navy, 30% white and off-white, 10% accents. Everything below is a token in `frontend/src/index.css`.

### Electric blue: money and navigation
Send, Receive, Convert, primary buttons, active nav, tabs, links, focus rings.

| Token | Dark | Light | Job |
|---|---|---|---|
| `accent` | `#4562F2` | `#4562F2` | Button and active fill, white text |
| `accent-deep` | `#3A55E0` | `#3A55E0` | Hover and pressed |
| `text-accent` | `#7895FF` | `#3A55E0` | Links and blue text |
| `accent-tint` | `#1F2645` | `#E8EDFF` | Soft tile |

### Electric orange: Pacts and protection
New Pact, Create Pact, Post bond, Deposit, Release, Send protected, Pact status, milestones and progress, the bond, and the success message after a release.

| Token | Dark | Light | Job |
|---|---|---|---|
| `pact` | `#FF5F1F` | `#FF5F1F` | Button and shield fill |
| `on-pact` | `#1A0A02` | `#1A0A02` | Text and icons on orange |
| `pact-deep` | `#F04E10` | `#F04E10` | Hover and pressed |
| `text-pact` | `#FF8A57` | `#C2410C` | Orange text |
| `pact-line` | `#FF5F1F` | `#DB4508` | Progress, rings, card edges, icons |
| `pact-soft` | `rgba(255,95,31,0.14)` | `#FFEDE3` | Soft tile and chip |

### Midnight navy and white: surfaces and text

| Token | Dark | Light | Job |
|---|---|---|---|
| `canvas` | `#0D1018` | `#F4F6FC` | Page background |
| `deep` | `#141927` | `#ECF0F8` | Inputs and wells |
| `paper` | `#171B27` | `#FFFFFF` | Card |
| `mist` | `#20263A` | `#EEF1F8` | Raised card |
| `hairline` | `#292F42` | `#E6EAF2` | Borders |
| `ink` | `#F5F7FF` | `#171C2B` | Main text |
| `slate` | `#9BA5BB` | `#5F687E` | Secondary text |
| `fog` | `#8892A9` | `#646D83` | Tertiary text |

### States

| Token | Dark | Light | Job |
|---|---|---|---|
| `mint` | `#28C98B` | `#1F7A56` | Money received, general success |
| `deadline` | `#F4B942` | `#8F6312` | Waiting and warnings |
| `refund` | `#F26B78` | `#C42638` | Errors, and actions that end a Pact |

`node scripts/check-contrast.ts` checks the text and background pairs against WCAG AA, and the frontend tests run the same check.

## Glow budget

At most two glowing elements per screen: one blue button and one orange Pact element.

| Token | Dark | Light |
|---|---|---|
| `shadow-glow` | `0 0 20px rgba(69,98,242,0.35)` | 0.18 |
| `shadow-glow-pact` | `0 0 20px rgba(255,95,31,0.30)` | 0.15 |

A glow pulses only on a Pact that is waiting for a release, and holds still when reduced motion is on. The landing page has its own rules, below.

## Landing page

Owner decision, 2026-12-26. The landing page follows the light or dark theme and runs a brighter orange than the app. Only here:

- Any number of orange parts may glow: Pact buttons, milestone bars, the Pact card, and large orange words (`.lp-neon`).
- Orange light may sit in the background: behind the phones, behind the "Try a Pact" card, along section edges, and in the closing panel.
- The Instaward section is orange too, although it is not a Pact.
- Cubes float in the background (`landing/Cube.tsx`): lit orange ones and see-through blue ones. They are pieces of a payment, drawn as plain cubes, never as a copy of the logo. In "Try a Pact" one cube lights up for each milestone released.
- Soft blue and orange light runs from one section into the next (`.lp-wash`, `.lp-wash-flip`). Everyday money is blue only, with no cubes.
- Team portraits are cut out and stand on lit glass, electric blue for the founder and electric orange for the co-founder (`.lp-glass`). This orange is a team color, not a Pact.

Limits that still hold:

- Text never sits on more than `--aura-text` of orange (14% in dark, 5% in light) or `--tide-text` of blue (18% in dark, 6% in light). `scripts/check-contrast.ts` tests both.
- Cubes stay beside or behind the content, never under text. Phones show fewer and smaller ones.
- Small text does not glow, and orange buttons keep dark text.
- The background light is flat electric orange, never the logo gradient.
- Motion stops under prefers-reduced-motion, and nothing needs JavaScript to be visible.

## Do and don't

| Do | Don't |
|---|---|
| Make every Pact action a solid orange button with dark text | Put white text on orange (it is about 3:1) |
| Keep Send, Receive and Convert blue | Use orange for a plain payment, a link or a warning |
| Use amber for "waiting", red for errors | Use orange or red to mean "almost late" |
| Show the logo flat, in its own colors | Recolor, outline or add a glow to the logo in the app |
| Use the simplified mark for small icons | Shrink the full cube to 16px |
| Let one button glow | Glow a whole card, a heading or the background |
| Use the tokens | Type a hex value into a component |

## Images

- `docs/brand/screens/`: every screen in dark and light, at 390px and desktop.
- `docs/brand/before-after/`: Home, Send, Pact detail and the landing page, before and after the rebrand.

Screens were taken on testnet in the read-only preview. No Pact on testnet was funded at the time, so in the Home, Pacts and Pact detail images Pact #1 is shown as an example of an active Pact with 2 of 4 milestones released. Label it as an example if you post it.
