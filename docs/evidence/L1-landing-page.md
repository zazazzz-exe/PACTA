# Landing page (not in the SOW)

Checked on December 26, 2026 against a local production build, served with the
security headers from `vercel.json`. Repeat the live checks after the merge.

| Check | Result |
|---|---|
| Page without JavaScript | The raw HTML has all 10 sections, about 1,200 words. `scripts/prerender.mjs` fails the build if a section is missing |
| Lighthouse, phone | Accessibility 100, SEO 100, Best Practices 96, Performance 66 |
| Lighthouse, desktop | Accessibility 100, SEO 100, Best Practices 96, Performance 90 |
| Browser errors | None from the page. Best Practices loses points only because Vercel's analytics scripts do not exist locally |
| Sideways scrolling | None at 390px or 1280px |
| Themes | Follows the device, the button switches it, and the app keeps the same choice |
| Direct links to app screens | `#/home` and the return from identity verification open the app, not the landing page |
| "Try a Pact" example | Every release, the refund and the restart add up to the full amount plus the bond |
| Fees | Measured, see [landing-fees.md](landing-fees.md) |

The phone performance score is held back by the wallet app's own JavaScript (about
2.3 MB before compression), which loads with the page. The page itself is visible
before it arrives.

Still to check on the live site: `curl https://www.getpacta.app`, and the link
preview in Messenger, X, Slack and Discord.

Screens: `docs/brand/screens/landing-*.png`.
