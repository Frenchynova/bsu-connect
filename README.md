# Konnekt

Konnekt connects Bath Spa RAK students with student-run shops and services. A student can find a product, request it from the seller and track the response. The buyer and seller arrange payment and pickup themselves.

[Live site](https://bsu-connect.onrender.com/) · [Team repository](https://github.com/Frenchynova/bsu-connect) · [References, asset credits and AI use](REFERENCES.md)

[Testing record](TESTING.md) · [Design decisions](DESIGN.md)

## Quick start for markers

Use **Node.js 24** with npm. Extract the ZIP first and open a terminal in the folder containing `package.json`. In Windows PowerShell run the following.

```powershell
npm.cmd ci
npm.cmd run demo
```

On macOS or Linux use `npm ci` and `npm run demo`. The installation needs an internet connection. Keep the terminal open, follow the **Open** address it prints and use the profile icon to sign in. The port can change each time. Opening `index.html` directly skips the API server.

Demo mode runs the React interface and Express API against temporary data in memory. It starts with an empty marketplace and two fictional accounts. It needs no database credentials. Google sign-in is disabled. Stop the server with **Ctrl+C** to discard the demo data.

| Demo username | Password | What to try |
| --- | --- | --- |
| `maker` | `CampusDemo24!` | Create a business, respond to an order and customise a shop |
| `friend` | `CampusDemo24!` | Save a listing, request an order and follow an interest |

### Try both sides of a transaction

Use one ordinary window and one private window at the same printed address. Ordinary tabs in the same browser share a sign-in.

1. As **maker**, open Profile → My businesses → Add shop. Choose Art & design, publish the business and add an available product named *Pocket print* for AED 15. If you include a photo, add a description.
2. As **friend**, search Market for *Pocket print*. Open the listing, bookmark it, then choose **Request order → Review request → Send request**.
3. As **maker**, open **My orders → Received** and approve the request. As **friend**, check **My orders → Sent** or open the notification bell. Refresh if the status has yet to appear. A second active request for the same item is blocked.
4. Open **Interests → #art** and choose **Add interest**. Check that the tag appears on the same student’s profile after signing in again.
5. As **maker**, open your shop and select **Customise shop**. Preview a typeface and save it. Verify it from the other window.

## Run the full MERN stack

1. Start a local MongoDB server. The default database is `mongodb://127.0.0.1:27017/bsu_connect`. For a different database, copy `.env.example` to `.env` and set `MONGODB_URI` with the database name included. Use a separate database for assessment.
2. After `npm ci`, run `npm start` (Windows PowerShell `npm.cmd start`). Both modes run [build.mjs](build.mjs), which uses esbuild to bundle and minify the frontend (esbuild, n.d.). Follow the printed URL. Visiting `/api/me` on that origin should return `"demo":false`.
3. Create an account at `/register`, complete the campus pass and save a change. Restart the server, follow the new printed address and sign back in to check persistence. The demo accounts are never seeded in MongoDB mode.

If startup reports a database problem, check the MongoDB service, URI and database permissions. For Atlas, also check the network access list. If a fixed port is occupied, stop the earlier server or change `PORT`. Keep the Google callback in sync if you change ports.

### Optional authentication and hosting

Local password accounts work without Google. To test Google locally, create a web OAuth client and register the exact callback shown below. Add your own credentials in the private `.env` file alongside any existing database settings (Google, 2026b).

```dotenv
PORT=4173
GOOGLE_REDIRECT_URI=http://127.0.0.1:4173/api/google/callback
GOOGLE_CLIENT_ID=replace-with-your-client-id
GOOGLE_CLIENT_SECRET=replace-with-your-client-secret
```

Restart with `npm start` and open [the local sign-in page](http://127.0.0.1:4173/login). Google users set up a campus pass after their first sign-in. Only set `CAMPUS_GOOGLE_DOMAIN` if you intend to restrict login to a verified Google Workspace domain. This disables local registration and password sign-in.

For a separate deployment, [render.yaml](render.yaml) sets the build command, start command and health check for the web service (Render, n.d.-a). Set `MONGODB_URI` in Render’s private environment. In Atlas, give the app’s database user read/write access to the project database (MongoDB, n.d.-b) and allow the service’s outbound addresses (Render, n.d.-b).

Register the deployed HTTPS origin followed by `/api/google/callback` for hosted Google login. Set the client ID and secret on the hosting service. Render supplies its external URL. For a custom domain set `PUBLIC_ORIGIN` to the HTTPS origin and leave the local redirect override unset. Only set `TRUST_PROXY_HOPS` for a known proxy chain. Keep `.env`, OAuth downloads, database credentials and real user data out of the repository and ZIP.

## Feature guide

- **Market and Services.** Browse without signing in. Search products or businesses, filter results and open the business via its name. Sellers can change stock, archive a listing temporarily or delete it. Requests need seller approval and do not reserve stock.
- **Shop team.** The owner can grant up to five co-owners access by username. They can manage listings, orders and the shop canvas. Only the owner can change team membership or delete the business from the seller tools. A co-owner can leave.
- **Profile.** Edit a campus pass, choose whether to share it, manage businesses and revisit saved listings. For password accounts, generate a one-time recovery code in **Settings** and store it privately. Google users recover access through Google.
- **Canvas.** Under **Customise shop**, try a template, compare three typefaces using the actual shop name and change the background colour to tint the header. Advanced mode adds stickers and section layout. Drag a sticker, tap a destination or use the arrow keys. Preview changes before saving. Interest tags are private. The profile separates saved listings, shops and services.
- **Notifications.** The bell shows order updates, moderation decisions and appeal replies. Shop owners also see changes made by an admin. Admins receive reports and new appeals. Marking an alert as read leaves the order or case unchanged.
- **Access and preferences.** Profile and settings contains Dark mode, Sound and Motion. System reduced motion takes precedence. The demo administrator is `maker`. To enable review for selected persistent accounts, list exact usernames separated by commas in `MODERATOR_HANDLES`.

## Admin dashboard

Open **Profile and settings → Admin dashboard** as the administrator, or use the local demo account **maker**. The directory includes users, businesses and listings even if nobody has reported them. Choose **Manage** to see related entries, ban or unban a user, archive or restore a listing, or remove a listing or business. The admin cannot ban their own account. Seller archives remain under the seller’s control.

Use **Businesses → Manage → Edit business** or open another seller’s storefront and choose **Edit business**. Admins can correct the name, category, description, HTTPS contact link and cover. They can edit or remove a published Spotlight story. Only the shop team can opt in. The primary owner receives a private notification with the changed fields and reason. The editor checks the record version before saving, so reopen it if a teammate made a newer change.

Dashboard changes require a reason. **Action log** shows those decisions. The separate **Reports** queue retains decisions made during report reviews. Search works on display names and usernames without revealing sign-in email addresses, credentials or private campus passes.

## Reviewing reports

Signed-in students can report a listing, business or shared campus pass. The administrator receives an in-app alert in the bell. Open **Admin dashboard → Reports** for the queue. Reading an alert leaves the report active. Decisions require a reason and confirmation. A ban signs the account out everywhere and hides its pass. Existing listings remain available until separately removed. **Reviewed** keeps the history and lets the administrator lift a ban. Removing a listing or business cancels its active orders.

## Decisions and appeals

**Profile → Decisions & appeals** contains the member’s own notices and replies. The bell links directly to each decision. New admin bans, listing archives and removals notify the affected member or primary business owner, including when the action follows a report. Write the reason for the member. The app keeps the original report and the reporter’s identity out of the notice.

Banned members can verify their usual credentials, including Google, to open a restricted 30-minute appeal session. This cannot access their normal account. After approval they must sign in again. Admins receive appeal alerts and review them under **Admin dashboard → Appeals**. A review requires a reply and the member can see the outcome. A new appeal can be filed once per decision.

For an admin removal, the market stops showing the listing or business immediately. Recovery records in MongoDB expire after 30 days unless the owner appeals in time. A pending appeal keeps the recovery records until a decision. Approval restores the original records and photos, and rejection discards the copies. Cancelled orders and removed bookmarks stay closed. If both a shop and a separate product were removed, restore the shop first. Seller deletions are unchanged. Bans and admin archives have no 30-day limit.

The live site requests email during Google sign-in to check administrator access. Sign out and continue with Google once to create a new session. The server checks the verified Gmail address against a deployment-specific digest. It does not save the address. Other deployments default to no administrator. A server operator can set ADMIN_GOOGLE_EMAIL_SHA256 to the SHA-256 hex digest of a trimmed, lowercase Gmail address, or set it to off to disable the role. Restart the service after changing it. MODERATOR_HANDLES grants limited review access only.

## Code map

| Area | Where to start | Example |
| --- | --- | --- |
| React | [main.jsx](src/main.jsx), [Orders.jsx](src/Orders.jsx), [Interests.jsx](src/Interests.jsx) | Pick a page, review a request and follow an interest |
| Express on Node.js | [server.js](server.js), [authSettings.js](authSettings.js) | Identify the session, check permissions and validate input |
| MongoDB | [store.js](store.js), [catalog.js](catalog.js) | Enforce one active request per buyer and item, filter and page results |
| Order updates | [notifications.js](notifications.js) | Check access to each order and track read state per user |
| Demo | [demo.js](demo.js) | Seed the two local accounts |

For an order, React submits the listing revision and quantity to Express. The server checks the buyer, product and availability, then asks the store to create a pending request. A partial unique index prevents duplicate active requests in MongoDB. A status check guards against two sellers acting on the same old order. The next notification refresh reflects the decision.

## Automated checks

After `npm ci`, run these commands from the project folder. On Windows PowerShell use `npm.cmd` and `npx.cmd` if script execution is restricted.

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:browser
```

The Node tests cover authentication settings, catalogue rules, permissions, reports, orders and notifications. The Playwright suite starts a disposable demo server on loopback port 4377. Change `BSU_TEST_PORT` if that port is busy. Browser tests include small screens, keyboard interaction and automated accessibility checks on selected Chromium pages. On Linux the browsers may need `npx playwright install --with-deps chromium firefox webkit` (Microsoft, n.d.).

The automated demo checks cannot establish MongoDB persistence or complete a real Google sign-in. Use the separate steps above for those. [Release checks](tests/release-checks.workflow.yml) is a workflow template, outside the active GitHub Actions directory.

## Sources and AI assistance

The team supplied the sketches, logo, navigation ideas and feedback. ChatGPT and Codex generated and revised substantial parts of the interface, server, database code, tests and documentation. OpenAI tools also helped create artwork, troubleshoot bugs and deploy the app. [Project credits and references](REFERENCES.md) explain how these tools were used and where each technical source applies (OpenAI, 2026).
