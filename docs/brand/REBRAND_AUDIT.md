# Rebrand audit (R1, step 1)

Date: 2026-12-24. Audited commit: `b0a3f07` (main). No code was changed for this audit.
"Before" screenshots: `docs/brand/before-after/*-before.png`, taken from that commit with the read-only `?preview` account on testnet.

## 1. Current palette

Tokens are CSS variables in `frontend/src/index.css`, exposed through `frontend/tailwind.config.js`. "Uses" counts Tailwind color classes in `frontend/src/**/*.tsx`.

| Token | Dark | Light | Uses | Where |
|---|---|---|---|---|
| canvas | `#0D1018` | `#F4F6FC` | 12 | page background |
| deep | `#141927` | `#ECF0F8` | 8 | inputs, wells |
| paper | `#171B27` | `#FFFFFF` | 71 | cards |
| mist | `#20263A` | `#EEF1F8` | 59 | raised cards, tracks |
| hairline / strong | `#292F42` / `#384058` | `#E6EAF2` / `#D5DBE7` | 45 | borders |
| ink | `#F5F7FF` | `#171C2B` | 196 | main text |
| slate | `#9BA5BB` | `#5F687E` | 216 | secondary text |
| fog | `#8892A9` | `#646D83` | 36 | tertiary text |
| accent (fill) | `#4562F2` | `#4562F2` | 172 | buttons, active nav, focus rings |
| accent-deep (hover) | `#3A55E0` | `#3A55E0` | 30 | hover, chip text |
| accent-tint | `#1F2645` | `#E8EDFF` | 45 | soft tiles, chips |
| accent-text | `#7895FF` | `#3A55E0` | via `text-accent` | links |
| cyan | `#25C6D9` | `#0A7482` | 3 | Pact progress bars, shield |
| mint / soft | `#28C98B` / `#193335` | `#1F7A56` / `#D8F5E9` | 35 | received, completed |
| apricot / soft | `#F2A67C` / `#362F33` | `#B44C12` / `#FCEBE2` | 5 | avatars, token icons |
| lilac / soft | `#A99BF0` / `#2B2D43` | `#6850E5` / `#ECE9FC` | 6 | avatars, token icons |
| deadline / tint | `#F4B942` / `#36312B` | `#8F6312` / `#FCF1D8` | 25 | warnings, pending |
| refund / tint | `#F26B78` / `#362632` | `#C42638` / `#FDE4E7` | 39 | errors, refunds |
| balance card | `#1C2550` to `#161D3A` to `#131829` | `#EEF2FF` to `#E4EAFF` | 4 | Home balance, hero panels |
| proof panel | carbon `#12141B`, signal `#9DB0FF` | same (always dark) | 20 | proof panel, footer |

Landing page (`.lp`, always dark) has its own set: canvas `#060A1C`, paper `#0D1638`, mist `#14214F`, accent `#3563F5`, accent-deep `#2F5BEA`, accent-text `#8CAFFF`, ice `#CFE0FF`, electric `#3D6BFF`, cyan `#5FD4F4`.

`node scripts/check-contrast.ts` before the rebrand: 222 pairs, all pass.

## 2. Hard-coded colors (outside the token blocks)

App, `frontend/src/`:

| File:line | Value |
|---|---|
| `components/AmbientBackground.tsx:19,29,39` | `rgba(43,92,255)`, `rgba(91,134,255)`, `rgba(20,32,138)` (never visible: `index.css` hides `.blob`) |
| `components/home/ActivePacts.tsx:46` | `rgba(79,107,255,0.16)` |
| `components/home/BalanceCard.tsx:148` | `rgba(79,107,255,0.6)`, `rgba(37,198,217,0.45)`, `rgba(79,107,255,0.3)` |
| `components/home/PactShield.tsx:12-25` | `#4F6BFF`, `#25C6D9`, `#FFFFFF` |
| `components/home/QuickActions.tsx:58` | `rgba(37,198,217,0.45)`, `rgba(37,198,217,0.2)` |
| `components/home/TipCard.tsx:29` | `rgba(37,198,217,0.18)` |
| `components/TokenIcon.tsx:7,8,9,20` | USDC `#7895FF` `#3A55E0`, XLM `#4A5378` `#1E2340`, EURC `#5FD4F4` `#0A7482`, inset shadow |
| `components/Tour.tsx:192` | `rgba(5,6,11,0.6)` scrim |
| `components/InstallPrompt.tsx:41`, `App.tsx:224`, `pages/Receive.tsx:86` | `bg-white/40`, `border-white/10`, `bg-white` (QR quiet zone, must stay white) |
| `lib/theme.ts:11` | `#0D1018`, `#F4F6FC` (theme-color) |
| `index.css:311,340,347,348,380,452,453` | `rgba(124,155,255)`, `rgba(91,134,255)` x2, `rgba(11,15,51)`, white shimmer, `rgba(37,198,217)` x2 |

Landing, `frontend/src/pages/landing/`:

| File:line | Value |
|---|---|
| `Features.tsx:98,136,138,146,152` | `rgba(95,212,244)` x4, `#A99BF0` `#4B3FB0`, `#7FA6FF` `#2F5BEA` |
| `FinalCta.tsx:21,30` | `rgba(61,107,255,0.35)`, `rgba(95,212,244,0.35)`, `rgba(53,99,245,0.3)` |
| `Hero.tsx:121-123,158,201,202,235` | `#3D6BFF` `#5FD4F4`, `#7FA6FF` `#14208A`, `#0A1230`, `#0D1638`, cyan and shadow rgba |
| `HowItWorks.tsx:46` | `rgba(95,212,244,0.35)`, `rgba(53,99,245,0.35)` |
| `PactShowcase.tsx:29,91` | `rgba(61,107,255,0.18)`, `rgba(95,212,244,0.35)`, `rgba(53,99,245,0.25)` |
| `parts.tsx:58` | `rgba(53,99,245,0.45)` |
| `PaymentFlow.tsx:59,90` | `rgba(95,212,244)` x2, `rgba(2,6,23,0.55)` |
| `Trust.tsx:28,35,43` | `rgba(140,175,255,0.16)`, `#5FD4F4` x2, `#8CAFFF` |
| `landing.css:7,15,16,21,22,28,33,70,89,96` | gradient text, hero background, glass, card, shield glow, particle glows |
| `bg-white/[..]` overlays | `Features`, `Hero`, `LandingNav`, `Marquee`, `PactShowcase`, `PaymentFlow`, `parts` |

Outside `src/`: `index.html:10`, `vite.config.ts:48,49`, `pwa-assets.config.ts:4`, `public/theme-init.js:23` (all theme-color or icon background).

## 3. Glows

| Glow | File:line |
|---|---|
| Logo halo and rim images | `components/PactaLogo.tsx:9,18`, `index.css:469,470` |
| `--btn-glow` (`shadow-glow`) | `ui/Button.tsx:24`, `ui/FloatingNav.tsx:51`, `home/BalanceCard.tsx:167`, `MilestoneTimeline.tsx:10`, `pages/Convert.tsx:245`, `pages/Dashboard.tsx:193`, `pages/Receive.tsx:121` |
| Balance glow (drifting) | `home/BalanceCard.tsx:66`, `pages/Dashboard.tsx:340`, `pages/Receive.tsx:85`, `index.css` `--balance-glow`, `--shadow-balance` |
| Cyan halo on New Pact | `home/QuickActions.tsx:58` |
| Breathing shield | `home/PactShield.tsx:9`, `index.css:451-455` |
| Card corner glows | `home/TipCard.tsx:29`, `home/ActivePacts.tsx:46`, `kyc/KycGate.tsx:53`, `pages/Dashboard.tsx:360` |
| Page top glow | `index.css` `--glow` on `body` |
| Landing | every row in the landing table above, plus `Hero.tsx:158,175`, `Features.tsx:136,138,163`, `FinalCta.tsx:31`, `PactShowcase.tsx:92` |

Home can show about 8 glows at once today. The new budget is 2.

## 4. Logo, icon and theme-color places

| What | Where |
|---|---|
| Logo component | `components/PactaLogo.tsx`, used in `App.tsx:38` (header), `App.tsx:180` (footer), `landing/LandingNav.tsx:61`, `landing/LandingFooter.tsx:18` |
| Favicon | `index.html:6` to `public/favicon.png` (96px), `public/favicon.ico` |
| PWA, apple-touch, maskable | generated by `pwa-assets.config.ts` from `public/pacta-icon.png` |
| Manifest colors | `vite.config.ts:48,49` |
| theme-color | `index.html:10`, `public/theme-init.js:23`, `lib/theme.ts:11` (three copies, must stay equal) |
| Open Graph and Twitter image | none exists today |
| Splash screen | none in the app; the installed PWA uses the icon and `background_color` |

## 5. Measured orange values

| Pair | Ratio | Result |
|---|---|---|
| White on `#FF5F1F` | 3.04 | large bold only |
| `#1A0A02` on `#FF5F1F` | 6.35 | pass |
| `#FF8A57` on canvas / paper / mist (dark) | 8.17 / 7.38 / 6.45 | pass |
| `#FF8A57` on orange-soft over paper / mist | 6.20 / 5.45 | pass |
| `#C2410C` on white / canvas / mist / `#FFEDE3` (light) | 5.18 / 4.79 / 4.58 / 4.56 | pass |
| `#C2410C` on the light balance card | 4.32 | fails: never put orange text there |
| `#FF5F1F` as a line or ring on light surfaces | 2.53 to 3.04 | fails the 3:1 needed for graphics |
| `#DB4508` as a line or ring on light surfaces | 3.80 to 4.31 | pass |

## 6. Proposal

Keep exactly: app navies `#0D1018` `#141927` `#171B27` `#20263A`, all light surfaces, all text colors, blue fill `#4562F2`, blue text `#7895FF` / `#3A55E0`, amber, red, and the four starting orange values.

Change:

1. **Dark text (`#1A0A02`) on every orange fill**, not white.
2. **Add one light-mode orange, `#DB4508`,** for progress rings, bars and card edges.
3. **Landing navies move to the app navies.** `#0D1638` and `#14214F` are the saturated blue-navy the brand rules exclude. Landing blue `#3563F5` becomes `#4562F2`.
4. **Balance card gradient is muted:** `#1C2550` / `#161D3A` / `#131829` to `#1A2140` / `#171C33` / `#151A2A`.
5. **Cyan is retired.** It only marks Pacts (progress, shield), which is orange's job now. It stays inside the EURC token icon.
6. **Apricot and lilac are retired.** Apricot `#F2A67C` is almost the same hue as `#FF8A57`, so an avatar would look like a Pact. Avatars and token icons use neutral and blue tiles.
7. **Landing's own error red `#EF7A6B` is replaced by the app's `#F26B78`,** which sits further from orange.
8. **Green stays for money received and general success.** A Pact release or completion uses orange.
9. **Glows:** the logo, active nav, currency switch, tabs, balance card, shield and card corners all lose theirs. Only the main blue button and one Pact element glow.
10. **Dead code goes:** `AmbientBackground` and the hidden blob, particle and old landing CSS in `index.css`.

## 7. Logo file

- `pacta-logo.png` is 2048x2048 and 3.9 MB. It would be downloaded and precached by every visitor, so the app will ship small exports and the original moves to `docs/brand/`.
- The P is a transparent hole, not white. On navy it shows as navy. Decision (2026-12-24): fill the P white. `pacta-logo-source.png` is the file as supplied, `pacta-logo-1024.png` the white-P master.
- At 36px and below, the paper slots blur, which confirms the need for the simplified mark.
