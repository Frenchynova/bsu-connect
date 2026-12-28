# Konnekt testing record

Checks run on 27 December 2026 for the Market, Services and Interests revision. These are automated and visual checks by the coding assistant, not student interviews or a record of individual contributions.

## Repeatable project checks

Install the dependencies with `npm ci` and use Node.js 24. The commands below run against local test data. In Windows PowerShell use `npm.cmd` and `npx.cmd`.

| Check | Expected result | Observed |
| --- | --- | --- |
| `npm test` | Server and catalogue tests pass, including authorisation, ownership, private follows, ranking and order state changes. | 19 tests passed. |
| `npm run build` | Generate the app, chunks, combined stylesheet and animated campus pass. | Build completed. |
| `npx playwright install chromium webkit` then `npx playwright test --project=chromium --project=webkit` | The same student journeys pass in each browser engine. | 15 passed in Chromium and 15 in WebKit. |

The browser suite includes selected automated accessibility checks in Chromium. It does not certify accessibility or replace testing with students. Inspect the tests in [tests/browser](tests/browser) for exact interactions.

## Specific results

| Scenario | What the check showed |
| --- | --- |
| Return from sign-in | A guest chose an interest, signed in and reached the same tag. Following persisted after refresh. Removing the interest updated the account. |
| Marketplace | Search, sorting, filters, direct shop links, saved listings and navigation back to a second page of results worked. An archived photo stopped being publicly accessible. |
| Seller permissions | The correct seller could approve a request. An unrelated account could not delete another seller’s product. Owners could remove a product and their shop. |
| Shop design | A seller could compare fonts, preview a design, move stickers and save. A preview did not alter the public design before saving. |
| Profile | A cover could be uploaded, a shared pass viewed and a report sent. Opening account settings via its link revealed the controls. |
| Order bell | The bell opened the matching order. Marking orders read left historical invitation and plan receipts unchanged. |
| Motion and layout | Offscreen artwork paused, as did artwork behind an open sheet. Both motion controls were respected. At simulated 320, 390 and 1320 pixel widths, the sampled routes had no horizontal document overflow. |

## Additional database check

A separate run used a fresh local MongoDB 8.0.38 database on loopback. All 72 HTTP assertions passed. These included parallel interest changes, persistence after an app restart, order approval and completion, ranks by completed quantities, and exclusion of sold-out or archived items. The exercise used disposable records. It did not place orders against the hosted database.

## Issues found during this revision

An earlier organiser alert could count its own update. The current order-only bell uses separate read state, so clearing it cannot clear historical group events. A browser check also looked for a retired profile layout class. The check now verifies the visible student heading. Both browser engines passed the revised journeys.

These results cover simulated phone layouts and test accounts. Google account consent and physical iOS or Android devices were outside the automated checks.

## Glacier Blue layout review

The browser checks ran against local demo data. The layout review sampled light and dark pages, shop photos and fallback initials, sign-in, profiles and orders at widths of 320, 390, 740, 768, 1024 and 1366 CSS pixels. The review caught two-letter shop initials wrapping in wide layouts and artwork crowding the home action on the smallest phones. The initials now scale with the thumbnail, and the phone layout reserves a separate column for the action. These are browser simulations, not tests on physical phones.
