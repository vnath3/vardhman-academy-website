# Vardhaman Academy V2

V2 is the active design for development and production. Static HTML, CSS and browser JavaScript; Node 22.12+ is used for builds and tests. There is no runtime server, framework or external font dependency.

The current owner-confirmed offer is **Classes 1–10**, and the mentor's public name is **Rushabh Mutha / Rushabh Sir** (2026-11-14). The journey selector, enquiry wizard, quiz level labels and SEO metadata use that range. The seminar photo retains its authentic external-event background; its dotted CSS overlay is removed. See [the Batch 2 report](docs/BATCH2_TEST_REPORT.md). Historical V1 sources and original handoff documents retain their original wording.

The current public teaching count is **5,000+**, supplied by the owner. Public builds omit the sample alumni carousel and unfinished review/launch copy; private review retains the carousel. The gallery starts with one row and supports View all / Show fewer. See [the Batch 3 content inventory and test report](docs/BATCH3_TEST_REPORT.md) for removals, browser checks and remaining work.

## Lead-page pass (2026-12-13, branch `preview`)

The home page is a lead page, not a brochure. Owner-confirmed on 2026-12-13: **the demo class is free**, and parents get a **same-day call back**; fees stay "discussed after assessment" with no figure. Changes: offer-first hero (Classes 1–10, boards, languages, free demo), proof strip with the highest published result (built from `content/v2-results.json`, never an aggregate claim), order hero > proof > parents > how it starts > mentor > results > life > FAQ > book, a shorter mentor section, one CTA wording ("Book a free demo class"), the same three-field lead form inline in `#enquiryForm` as well as in the popup (`popup.js`, trigger `inline`), and a phone bar with Call · WhatsApp · Book free demo (approved number only, rendered at build). The auto-popup never opens while a parent is at the inline form. Browser checks: `npx playwright test --config playwright.production.config.mjs --project=Chrome lead-page` (all network stubbed; no real leads).

## Local V2 review

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173. This loopback-only review includes the original private media and a review notice. All supplied originals, including unused/rejected references, are accessible at http://127.0.0.1:5173/media-review.html. That index never enters production. Restart after source or manifest edits. It is separate from the public artifact.

## Production build and verification

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd run verify:production
npm.cmd run test:browser:production
npm.cmd run preview
```

`npm run build` and `npm run build:v2` both build V2 into `dist/`. `npm run preview` serves the existing `dist/` at http://127.0.0.1:4173; it never rebuilds or serves the source media archive. `npm run build:review:v2` creates the separate `.local-preview-v2/` review artifact. Private review is refused when `NODE_ENV=production`.

V2 uses `content/v2-media-manifest.json` as its authoritative media inventory and approval register. Only `approval_status: "approved"` records with every required verification completed and an approval record can enter production. On 2026-11-11 the owner approved all supplied media and explicitly confirmed usage rights, guardian consent and award provenance. All 21 records are approved; the existing display plan packages 18 media files and 10 gallery cards (5 photos, 5 videos), retaining the original design. The historical flyers and unused seminar photograph remain archive references. The legacy `content/media-manifest.json` is retained solely for V1 regression. All 20 original handoff media files remain unchanged.

Production code, fonts, font licences, approved media, `robots.txt` and Netlify `_headers` are packaged in `dist/`. Never publish the repository root or `.local-preview-v2/`. Rebuild after every media approval or revocation; the build clears stale output. The verifier rejects extra files, private catalogues, source mismatches and missing assets.

## Netlify

The root `netlify.toml` sets base `.`, publish directory `dist`, Node 22, and build command `npm run check && npm run build && npm run verify:production`. These checks run before Netlify publishes a successful artifact. No SPA rewrite is needed because navigation uses section anchors. A manual upload must contain the contents of the verified `dist/` at its root, including `index.html`.

No deployment was performed as part of this change. See the current [Batch 1 test report](docs/BATCH1_TEST_REPORT.md) and [approval register](docs/APPROVALS.md) for checks and launch blockers. The [media restoration report](docs/V2_MEDIA_RESTORATION_REPORT.md) retains earlier approval records and visual evidence. Earlier readiness/refinement reports are historical; their empty-gallery and null-contact states are superseded. Indexing stays disabled until explicit launch approval.

## Source and regression checks

- `src/v2/`: current V2 HTML, styles, interactions, fonts and licences.
- `src/v2/concept.js` and `src/v2/v2.css`: Dear Parent lifts the heading once the whole heading is in view, draws the underline beneath “become” over about 190–210px of natural scroll, then staggers the concern cards. The line only advances, so scrolling back does not replay it. Mentor media/heading and the initial gallery row have quieter entrances. Ordinary touch-downs do not skip motion; fast scrolling, anchor jumps and control focus bypass delays. Reduced motion, missing JavaScript or a missing observer leave content visible; hero, class, quiz and enquiry controls have no entrance delay.
- `src/v2-gallery.mjs`: build-rendered gallery markup shared by production and private review. Without JavaScript all selected cards remain visible and link to their original photo/video; JavaScript enables filters, disclosure and the existing tap-to-play dialogs. Media selection still comes exclusively from the V2 manifest.
- `src/v2-media.mjs`: manifest validation and public/private media planning; no hardcoded gallery IDs or display catalogue.
- `content/v2-media-manifest.json`: V2 source/output paths, placement, captions, poster relationships, approval states, required checks and approval evidence. Change this manifest to activate future approved photos/videos; no gallery JavaScript edit is needed. Approve a video and its linked poster individually. Never infer guardian consent from design approval.
- `content/v2-settings.json`: owner-approved WhatsApp destination, canonical URL, SEO metadata and launch/indexing approval. See [implementation details](docs/IMPLEMENTATION.md) before activating a contact or indexing.
- `scripts/build-v2.mjs`: production/private V2 packaging. `scripts/verify-production.mjs`: public artifact checks.
- `npm test`: V1 and V2 contracts plus production packaging/privacy regressions, run sequentially so V1 tests cannot leave `dist/` containing V1.
- `npm run test:browser:production`: tests the already-built production artifact in Chrome (1440/768/390/320px) and Edge (390px).
- `npm run test:browser:v2`: retained private V2 interaction/media regressions. `npm run test:browser`: retained V1 browser suite.
- The private V2 suite also covers slow entrances and their sequence, scroll-back, native touch swipes, menu/hash jumps, reduced-motion changes, missing JavaScript/observer support and native video-control taps. Local section screenshots are saved under ignored `qa/visual/scroll-*.png`.
- Run the same motion suite against the deployed preview with `V2_MOTION_BASE_URL` set to its HTTPS origin. `node scripts/review-scroll.mjs <origin> <label> <width>` records a fresh, normal-motion Chrome session using wheel input (desktop) or repeated native touch gestures (mobile emulation), with timed screenshots, viewport measurements and served-asset comparisons to the current commit under `qa/visual/<label>-<width>/`. For captures after the baseline it uses Netlify's documented `ntl-drawer-state=hidden` query to keep the collaboration drawer out of the recording; application code is unchanged.
- `npm run test:browser:engines`: focused gallery, motion and navigation checks in Firefox and Windows WebKit. Install these engines once with `npx playwright install firefox webkit`; this does not replace physical Safari/iOS testing.
- `npm run dev:v1`: retained V1 preview. Its legacy builder remains `scripts/build.mjs`; running that file directly overwrites `dist/` with V1, so rebuild V2 afterwards. It is not used by Netlify or the production preview.

The four-step enquiry wizard prepares an editable summary, supports copying and opens WhatsApp only after an explicit action when an approved number is configured. The owner-approved destination is 8830499339 (`918830499339` in international digits); the number and evidence are recorded in `content/v2-settings.json`. The parent must manually press Send in WhatsApp; opening it or copying never reports a submission. Missing/unapproved destinations show a disabled action and explanation. Private review disables real WhatsApp destinations. Drafts are not stored or sent to analytics. No backend lead submission or external video embed is configured.

Production includes the Google tag `G-4F7P27EQSF`; private V2 review builds omit it. The initializer is in `src/v2/analytics.js`, and the production CSP permits the [Google Analytics endpoints](https://developers.google.com/tag-platform/security/guides/csp#google_analytics). Browser tests stub Google requests so test visits do not reach the live property. Student stories are labelled illustrative. Original handoffs and historical QA are in `docs/handoff/`, `docs/handoff-v2/`, `docs/V2_INTEGRATION_REPORT.md` and `qa/V2_TEST_REPORT.md`; their Milestone 1 production-build descriptions are superseded by this README and the current readiness report.
