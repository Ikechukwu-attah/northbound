# Northbound: Challenge Edition

Design and implementation brief — December 19, 2026. Base: main at 513bf0485a353ed848f77717d7cff213126cbfbe. This is a **commercial pilot**, not a validated business or a production payment release.

## Product thesis

A Toronto life is already a systems sandbox. Give players a reason to return by turning existing choices into finite, authored scenarios: a lease, a career recovery, a city passport. A player learns a route, makes a better decision, sees their actual result and chooses another attempt. The free base game remains intact. Sell substantial new stories, not an accelerated path through existing ones.

### Comparable games (observations, not revenue evidence)

| Game | Public evidence | Design implication |
| --- | --- | --- |
| The Sims 4 | EA describes goal-based scenarios with different outcomes and offers base-game scenarios at no additional charge. [EA overview](https://forums.ea.com/discussions/the-sims-4-gameplay-en/sims-411-recap---inside-maxis---10262021/8654148), [scenario example](https://www.ea.com/en-au/games/the-sims/the-sims-4/scenarios/perfectly-well-rounded) | Provide clear win conditions and multiple legitimate ways to reach them. Keep the first scenario library free and permanently available. |
| Big Ambitions | Steam describes a single-player business/life sandbox progressing from modest housing and public transit to luxury. The listing showed a US$25.99 stated regular price. [Store](https://store.steampowered.com/app/1331550/Big_Ambitions/) | The tangible life progression has value in its own right. Northbound's Toronto geography and financial constraints are differentiators; do not copy another game's assets or interface. This is a full-game price, not direct evidence for a Northbound DLC price. |
| BitLife | The Canadian iOS listing includes specific content expansions at CAD $7.49 and other purchases. [App Store](https://apps.apple.com/ca/app/bitlife-life-simulator/id1374403536) | There is a recognizable content-pack format. Reject paid time machines, stat editing or comparable score advantages. Store listings establish offerings, not conversion or demand for Northbound. |
| Against the Storm | The free-mode update adds a constrained single-player trial; the optional Keepers of the Stone DLC introduces new biomes, species and content and displayed US$14.99. [Trial](https://store.steampowered.com/news/posts/?enddate=1702051231&feed=steam_community_announcements), [DLC](https://store.steampowered.com/app/3075500) | Separate replay-focused rules from paid *breadth*. Northbound can do this without permadeath, a global ranking or expensive new 3D environments. |

Prices observed in storefront results on the brief date; currencies, platform and scope differ. No sales, revenue or retention metrics were inferred.

## The loop

1. Pick a clearly explained scenario and Standard or Expert. Know the starting cash, goal list and game-time allowance.
2. Spawn a separate new life. Work around scheduled shifts, opening hours and transit. Choose whether to study, earn, save, walk, commute or rest. Existing systems resolve trade-offs.
3. Every authoritative command updates live objectives and clock. Progress means actual game outcomes, not clicks. All objectives must be satisfied simultaneously at or before the deadline.
4. On completion/time expiry, freeze the run and show actual objectives, score, medal and personal record. Preview alternative routes by replaying freely. Pause between sessions without a real-world deadline, forced ads or lost streaks.
5. Challenge paths remain separate from the ordinary save. Paid content would provide new narratives and decisions, never money, stats, fares, debt waivers, paid restarts or extra time.

The goal is **engaging** replayable play, not compulsive play. No notifications, FOMO timer, loot boxes, premium currency, daily login pressure or cash prizes.

## Implemented pilot catalog (three free scenarios, two difficulties)

| Scenario | Standard / Expert game days | Starting game CAD | Objective |
| --- | ---: | ---: | --- |
| Keys to the City | 21 / 14 | 2,800 | A signed permanent lease, two shifts, at least $400 in liquid funds adjusted for debt, and no consumer debt or unpaid rent. |
| The City Is Yours | 2 / 1 | 650 | Four districts, three transit boardings, activity stamps in three districts, $300 in savings, at least $150 outside savings after debt, and no consumer debt/unpaid rent. |
| The Next Chapter | 42 / 32 | 3,500 | Skill level 2, a job, three worked shifts, a payroll deposit, no consumer debt or unpaid rent. |

Difficulty only changes the game-minute deadline; starts, city systems and goals remain identical. A faster successful run scores 60–100: 60 + round(40 × (1 − elapsed / allowance)); Silver at 72+, Gold at 84+; otherwise Bronze. Non-wins never receive medals and are capped at 59. The UI calls this a progress score before a win. Record attempts, wins, fastest successful time and highest successful score separately per scenario and difficulty. No transfer to ordinary career, bank or housing, and no global comparison. Stable per-scenario pseudo-random job application / legacy-transit rolls persist with each successful eligible command; fixed scenario event dates and weather continue to come from the base game. This is reproducible for the same sequence, not a claim that every possible strategy encounters identical outcomes.

Numbers are tuning hypotheses. The City Is Yours is the short onboarding scenario; the other two require longer planning. Do not characterize a win path fixture as a complete hands-on playtest. Test actual sequences and tune deadlines before release.

## Optional expansion (preview only; NOT sold in this MVP)

**Toronto Turning Points**: proposed one-time permanent content pack, with six additional scenario variants:
- Fourteen Nights — newcomer prepaid-stay pressure; complete documents, job and a signed lease. Standard/Expert separately balanced. Avoid framing game rules as immigration advice.
- Back in the Black — start with a defined debt, rebuild reserves, pay minimums and reduce liabilities; no real-world finance advice.
- Three further bespoke careers/housing/transport scenarios plus a longer combined endgame once the short pilot is balanced. Recommended themes: Night Shift (schedule and recovery), Roommate Reset (housing affordability, fictional NPCs only), Study to Career (training and payroll), Toronto Comeback (longer multi-system goals).
- Optional purely cosmetic avatar palettes, journal covers, postcard illustrations; cosmetics never change needs, wage, movement or outcome calculations.

Expansion labels in the UI are explicitly previews, with no enabled purchase button and no fake entitlement. Never lock the working free catalog behind payment; no subscription at launch. Let guests play for free; for paid ownership require portable authenticated accounts and a purchase receipt to restore access across devices (no paid ownership bound solely to a guest cookie).

### Pricing and validation

Start with a small free playtest, not a revenue forecast. Show a simple concept/price research card only with consent: CAD $4.99 versus $7.99 versus $9.99 **one-time** for the same completed pack. Use randomized assignment once per account, transparent price, same content scope, no discount countdown or false scarcity. Before a product exists gather survey interest explicitly labeled non-binding; no fake buy flow or payment. When the real pack exists, test actual checkout conversion, refund rate, support cost and satisfaction; disclose local currency and tax where applicable. Do not test a price until pack scope is clear.

Define and instrument pre-registered success metrics (not existing results): start rate = starts / eligible lobby visits, first objective completion, completion / starts, replay within 7 calendar days, completion by difficulty, time-to-first-goal, voluntary day 7 revisit, expansion interest / exposed players, eventual purchase / eligible exposures, refund rate and qualitative friction. Analyze by scenario, device and new vs returning players; exclude internal QA/duplicate events, document small sample uncertainty. Never collect raw game logs, user names or chat for these analytics. Aggregate or pseudonymize event data, respect consent/opt-out. Do not launch checkout unless replay and visual quality support further investment; set acceptance targets before data collection, not retrospectively.

## Technical design shipped

- App Router `/challenges` route uses the existing `Game` UI/3D city with challenge mode. No duplicate world renderer. `ChallengePanel.tsx`: responsive catalog, difficulty, name, visible goals, results and optional expansion preview. Flag button in the main HUD opens the catalog; inside challenges it opens the objective dialog. The flag remains available in interiors and compact views. Return to normal Toronto translates to a pause of the separate challenge save, not an abandon.
- `lib/game/challenges.ts`: immutable versioned catalog, start from fixed path and balance, pure server-side transition, goal computation, score, bounded personal records, no after-finish mutation. Only normal game commands can alter actual simulated state. A malformed amount/destination is rejected before forwarding. Bank goals subtract consumer debts and arrears (plus student loans for debt-adjusted balance); no overdraft/collections qualify. Emergency room placement is not a signed lease. No client-submitted progress, result, price, entitlement or saved state accepted.
- `applyCommand` continues to be authoritative; existing systems handle locations, opening hours, journeys, needs, housing screening, rent, credit, scheduled shifts, payroll, training and local district activities. Pass the existing roll into job applications; ordinary gameplay still defaults to Math.random. The actual game clock (integer game minutes with any existing fractional action rules) is used for deadline/score, not real time or a client timer.
- `app/api/challenge/route.ts`: same authenticated/guest identity as normal game. GET is no-store; POST checks request origin, body size and the authoritative revision, performs one state transition then conditionally writes the revision. Conflicts return the latest row snapshot without replaying an action. Busy lock in UI, explicit abandon, no active replacement. Save and records are written atomically as one JSON row.
- `challenge_saves` additive D1 table (migration 0002) keyed by existing player identity. This isolates main-world save, inventory, profile, money, progress and shared city. Challenge mode never polls or invokes community multiplayer; fictional NPC interactions still work. No schema/data mutation to the main tables. Existing ordinary save may continue receiving its own social updates independent of the challenge.
- No external API, new payment processor, realtime service, new meshes or new dependencies. No change to existing hosting configuration/project ID. Review D1 migration before using in production.
- Keep versioned scenario definitions stable for saved runs; release retuned versions as new IDs and preserve old catalog definitions until active legacy runs finish. Future server-side entitlements must be versioned/account-linked and verified against processor webhooks; do not trust a paid flag from the client. Pricing/checkout is intentionally not implemented.

## Release sequence and technical acceptance

**Stage 1 (this branch):** integrate isolated scenario feature; run existing engine tests, challenge transitions, migration, typecheck and production build. Test both guest/account endpoints and revision conflicts with a local D1 worker. Confirm pause/resume and ordinary save unaffected. Run manual visual and gameplay QA before merging.

**Stage 2 (pilot):** recruit testers on both desktop and mobile. Record completion and friction, including full unmodified runs of Keys to the City and The Next Chapter. Observe real elapsed session time; if the longer career run is too repetitive, add scheduling convenience available to every player or shorten future scenario versions, not a paid skip. Validate an ordinary world playthrough after migration and check all existing visual regressions.

**Stage 3 (optional paid release):** author and test at least six tuned expansion scenarios, account-linked entitlement, hosted checkout, signed webhook verification, replay-safe event IDs, restore-purchases workflow/refund handling, audit and privacy controls. Enforce prices and entitlements on server. No payment setup or real charges until explicitly approved. Add observability/error handling without storing sensitive gameplay data.

### Visual release gate

The repository prior to this change explicitly documents missing WebGL/browser QA for desktop and 390px. This branch must not be marketed as UI-verified based only on build/tests. On a WebGL-capable browser, validate:
- Normal entry flag at 390px/desktop, keyboard tab order and focus, busy/failed loads, single-column card wrapping, long objective labels and no horizontal overflow.
- Start each free scenario, confirm correct money, path and timer. Check flag objective dialog inside an apartment, café, bank and transit. Confirm route controls, HUD, touch camera and modal scroll. Confirm challenge does not show remote players or shared-city actions.
- Return to normal game mid-run, return to challenge and resume it. Reload while in a walk or interior, and check game clock only moves for the action. Confirm another tab sees latest revision. End/abandon with explicit confirmation; no normal save changes.
- Fully play all six scenario/difficulty pairs and verify attainable goals, death/needs recovery, score tiers, debt accounting, difficult transit timings, results, replay and personal bests; include screen reader and reduced-motion testing.
- Check new feature on weak devices and WebGL fallback, and the existing TTC, character, banking and home interior visual test checklist. Do not publish until blocking issues are fixed.
