# Konnekt

Konnekt is a MERN student project for Bath Spa RAK businesses and private group outings. Students can design a Canvas for their campus pass or shop with a background and movable stickers.

## Browsing and orders

Anyone can open Shopping, Services or a listing. The homepage shows the newest listing from each of up to six shops. The Artists tab uses the Art & design category. Select the avatar in the top right to switch theme or sign in.

On an available listing, select **Request order** or **Request service**. Sign in, enter the quantity and an optional note, review, then send. There is no online payment. Buyers can cancel pending requests from **My orders → Sent**. The shop team uses **My orders → Received** to approve, decline, complete or cancel an order. A request does not reserve stock. The seller controls availability. Only one open request per buyer and listing is allowed.

Use **Manage team** on a shop to grant access by username. The owner can add up to five co-owners. Access starts as soon as the owner confirms. Co-owners can manage listings, orders and the shop canvas. Only the original owner can change team membership or delete the shop. A co-owner can leave.

## Managing your pages

Open **Profile → My businesses** and select your shop. You can edit or delete products, remove a photo, or delete the entire business. To take a product off sale temporarily, choose **Archived** in the product’s stock menu. Choose **Available** to bring it back. Moderator-archived products cannot be republished by their seller.

Open **Outings → My groups** and select a group. The owner can rename it or delete it in **Group settings**. Members can leave through **Members → Manage membership**. Deletion is permanent. Removing a group clears its plans, polls, memberships, invitations and responses. Removing a business clears its products, photos, saved copies and shop canvas. Plans linked to a deleted product stay in the group without the product link.

**Profile → Settings** includes password changes and recovery codes for local accounts. Google accounts use Google's account settings. The pass link is available to copy when sharing is on and the pass is visible. The default cover is an original coastal illustration inspired by Ras Al Khaimah.

## Run it

1. Install Node.js 24. Open the folder containing package.json in VS Code.
2. In the terminal run `npm.cmd ci`. On macOS or Linux use `npm` in place of `npm.cmd`.
3. For persistent accounts, start MongoDB and run `npm.cmd start`. The default connection is mongodb://127.0.0.1:27017/bsu_connect. To use another database, copy .env.example to .env, set MONGODB_URI and include a database name. Keep .env private.
4. Open the printed address. Select **Sign in → Create account**. The login page also has its own path, /login.
5. For a temporary classroom demo, `npm.cmd run demo` uses an empty marketplace and temporary accounts. Restarting the demo clears its data.

## Demonstrate the connected journey

Run `npm run demo`. Open the printed URL in two separate browser profiles. The fictional accounts **maker** and **friend** both use **CampusDemo24!**. They exist only in temporary demo mode. MongoDB mode starts with your actual database and never seeds these accounts.

1. As maker, publish a shop and add an available product called Pocket print priced below AED 50. As friend, search for Pocket print. Filter to available items under AED 50. Open the product, save it and choose Plan a visit with friends.
2. Choose Weekend studio club, suggest two future meeting times and open the poll. As maker, mark the options that work. Friend can confirm a leading option and both students can RSVP separately.
3. Change the confirmed meeting point. Open My campus as maker to see the update, the next plan and saved finds. Open the outing to export a calendar event.
4. As maker, open a shop to edit its stock, pickup date, cover or maker story. The spotlight is opt-in. In database mode a shop owner can choose one of their uploaded product photographs.
5. As friend, report a product. Maker can dismiss the report or archive the listing in My campus in demo mode. For persistent accounts, assign the exact handles of reviewers in MODERATOR_HANDLES on the server.

Open **Profile → Design canvas** or choose **Simple** or **Advanced** in the shop’s Canvas section. Advanced adds sticker and layout controls. Choose Newsprint, Postcard, Midnight or a blank design. Choose a heading font and page order. You can put the canvas above, between or below your other sections and move products or details before the intro. Upload a background (up to 2 MB) and up to six stickers (up to 1 MB each) as JPG, PNG or WebP. Drag a sticker, tap a location or use the arrow keys. You can rotate, resize and layer pieces. Preview is local. **Save canvas** publishes the design. Profile artwork follows campus pass sharing permissions. On the shop page, use **Edit business → Shop cover** to feature a product.

Run `npm test` for repeatable API checks for catalogue search, group membership, archived photos, campus pass moderation and Canvas permissions. Run `npx playwright install chromium firefox webkit` once, then `npm run test:browser` for the browser checks. On a fresh Linux machine install the browser dependencies with `npx playwright install --with-deps chromium firefox webkit`. The checks use a disposable demo server. They exercise narrow layouts and keyboard controls in all three engines, and run automated accessibility scans in Chromium. The release-check workflow template is in `tests/release-checks.workflow.yml`.

The market toolbar draws on mobile research about visible applied filters. Canvas editing takes inspiration from collage tools and supports keyboard and tap alternatives for dragging. [Baymard Institute](https://baymard.com/research-articles/mobile-ux-ecommerce#9-display-applied-filters-in-an-overview-66-dont) · [Pinterest Shuffles](https://help.pinterest.com/en/article/shuffles) · [W3C dragging guidance](https://www.w3.org/WAI/WCAG22/Techniques/general/G219.html)

The display typefaces are Gloock by Duarte Pinto and Bricolage Grotesque by Mathieu Triay. Their open font licenses are in `public/fonts`. [Gloock](https://github.com/duartp/gloock) · [Bricolage Grotesque](https://ateliertriay.github.io/bricolage/)

## Host on Render with MongoDB Atlas

1. Push this project folder to the team’s private GitHub repository and connect it to Render as a Blueprint using `render.yaml`. The config builds the frontend, runs the Express server, and checks `/api/me`. [Render Blueprints](https://render.com/docs/infrastructure-as-code)
2. Create an Atlas Free cluster and a database user with `readWrite` access to `bsu_connect`. Add the web service’s outbound IP ranges from **Connect → Outbound** to the Atlas project's network access list. Set `MONGODB_URI` in Render with the Atlas connection string and `/bsu_connect` as its database name. Deploy the service after adding the access rules. [Atlas database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) · [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses)
3. Open the assigned `onrender.com` URL and verify that you can register, save a campus pass, sign out and sign in later. Render’s free app server sleeps after inactivity, and Atlas stores the data across restarts. [Render free plan](https://render.com/docs/free)
4. For hosted Google sign-in, register the deployed HTTPS URL with `/api/google/callback` appended in Google Cloud. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` under Render **Environment** and redeploy. Render supplies the origin automatically. Use `PUBLIC_ORIGIN` if you switch to a custom domain. Sign in from a private browser window to verify the full round trip. [Google OAuth web server setup](https://developers.google.com/identity/protocols/oauth2/web-server)

### Two-device classroom preview

By default the server binds to loopback. To demonstrate on a trusted classroom network, set HOST to your computer's LAN interface address and PORT to a fixed free port in .env, then start in database mode. Open http://YOUR-LAN-IP:PORT on both devices and generate invitations from that address. The phone must be on the same reachable network. Insecure LAN HTTP may disable clipboard access; the invitation includes selectable text and a local QR code. Use a private HTTPS deployment for credentials outside a local classroom demo.

### Team evidence for the walkthrough

Keep one issue per student journey. Record the teammate implementing it, the teammate reviewing it, an acceptance example and a link to the reviewed pull request. In the walkthrough show the actual change and describe each person's genuine contribution. A useful paired test is finding an available gift under AED 50 and changing an outing's meeting place while a second person is signed in.

## Outings inbox

Use **Outings inbox** to read group updates or preview an invitation link or code. The group name appears after sign-in. Accept the invitation to open the group. Group owners can share, replace, or revoke a link and choose how long a new one stays active. Meeting and poll times use Dubai time (GST, UTC+4).

The inbox links to the original poll or confirmed outing and tracks read status per update. **Load older updates** appends a page. **Mark shown as read** updates the displayed rows in place and preserves unread updates you have yet to open. Groups can close or reschedule expired polls. Rescheduling clears votes, and the group owner can take over an upcoming plan if its organiser has left.

## Optional Google login

Create a Web application OAuth client in your Google Cloud project and configure its audience and consent screen. For local testing, register the exact redirect URI below. Add these settings to your private .env file, preserving your existing MONGODB_URI:

    PORT=4173
    GOOGLE_REDIRECT_URI=http://127.0.0.1:4173/api/google/callback
    GOOGLE_CLIENT_ID=your-client-id
    GOOGLE_CLIENT_SECRET=your-client-secret

Restart in MongoDB mode and open http://127.0.0.1:4173/login. The Google button appears when configured. The server checks the OAuth state, exchanges the single-use code and verifies the ID token using Google's library. Google users get a separate pseudonymous handle. Local password registration is available in the default configuration.

For a campus-only deployment, confirm the university's Google Workspace domain and set `CAMPUS_GOOGLE_DOMAIN` in the server environment. The app then requires Google sign-in and checks the verified Workspace domain claim. That confirms an account's Workspace membership. For HTTPS hosting, set `PUBLIC_ORIGIN` to the deployed origin and register the full `/api/google/callback` URL from that origin in Google Cloud. If a reverse proxy terminates HTTPS, set `TRUST_PROXY_HOPS` to its fixed, verified hop count. Update the local secret directly in `.env` after rotating it in Google Cloud. Keep local `.env` and downloaded OAuth JSON out of GitHub and submission archives.

Google (n.d.) *OpenID Connect*. Available at: https://developers.google.com/identity/openid-connect/openid-connect (Accessed: 7 December 2026).

## Implementation

React renders Market.jsx, Groups.jsx and the login form in ui.jsx. Express routes in server.js authenticate requests, check shop ownership and validate group membership. store.js uses the MongoDB driver in persistent mode. Password accounts use salted scrypt hashes. An HTTP-only cookie identifies a revocable, seven-day session. MongoDB stores a digest of the session token. One RSVP per outing and user allows a student to change their response.

## The connected arches

Open /register for account creation or /account for links to your shops and private groups. Sign-in returns you to the listing or group action you were opening. Earlier listings without an owner remain browsable.

Shop owners can edit a business and add or edit its products. Choose a JPEG, PNG or WebP up to 3 MB and add an image description. The server validates the actual format, limits decoded pixels, strips metadata and creates a compressed WebP with sharp. The product and its image are written together in MongoDB. The directory loads image URLs separately from its text.

**Notifications** are available to signed-in students through the bell. The app checks while open about every 35 seconds and on return to the tab. Opening a notification marks it read. The checkmark does the same without opening it. **Mark all read** covers every category up to the displayed snapshot. Order alerts show each request’s latest relevant status. Outing alerts share their read state with the Outings Inbox. Use **Profile and settings → Sound** for interaction sounds, notification chimes and music.

**Direct invitations** are under **Outings → Inbox → Invites**. Students can copy their username there. Group owners can open **Invite friends** in their group and send to that username. Recipients can accept or decline. An invitation follows the shared link’s expiry. Replacing or revoking the link also cancels outstanding invitations.

Group creators can replace their invite code in Invite friends. Organisers can correct outing details. Each member can update one RSVP. The ink stamp appears after a confirmed Going response. The tally counts distinct members who selected Going.

Pass.jsx renders the static sleeve, clip and print insert. A small separately loaded script simulates a weighted chain and drives the canvas strap and CSS 3D pass. Reduced-motion mode shows the static pass. Rendering works without WebGL.

## Asset credits

The marketplace printmakers and the friends on a Bath street are original, AI-generated editorial illustrations created with OpenAI ImageGen on 7 December 2026. They depict fictional people. Product photos come from sellers. A shop without a product image receives its own typographic cover. Earlier generated tabletop and sketch-walk illustrations are also bundled.

Instrument Serif and Instrument Sans were created by Instrument and are distributed under the SIL Open Font License 1.1. Local font files and their full copyright and licence notices are in public/fonts. Sources: https://fontsource.org/fonts/instrument-serif and https://fontsource.org/fonts/instrument-sans (accessed 7 December 2026).

## Design research

The team supplied both Konnekt logos, the blue palette, the homepage sketch and navigation flowchart. Modak and Young Serif are served locally from Fontsource under their included SIL Open Font Licenses.

- Bath Spa University, *Refreshed brand unveiled* and homepage. https://www.bathspa.ac.uk/news-and-events/news/refreshed-bsu-brand/ and https://www.bathspa.ac.uk/
- Taste Skill. Responsive visual review and photographic composition. https://www.tasteskill.dev/
- Leonxlnx, *Image to Code*. An original marketplace reference informed the hero proportions, arched mask and category rail. https://github.com/Leonxlnx/imagegen-skills
- Vercel, *Web Design Guidelines*. Skip navigation, visible focus, labelled inputs and reduced motion. https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines
- VoltAgent, *Awesome Design MD*. The Runway entry informed the contrast between photographic features and quieter browsing controls. https://github.com/VoltAgent/awesome-design-md
- Microsoft, *Playwright CLI*. Browser inspections at 1440, 768 and 390 pixels. https://github.com/microsoft/playwright-cli


### Motion design references

The draggable photo reveal adapts the stationary-image masking technique described by [Codrops (2019)](https://tympanus.net/codrops/2019/04/18/how-to-create-and-animate-rotated-overlays/). The shop cover transition follows the container transform pattern in [Material Design’s motion system](https://m2.material.io/design/motion/the-motion-system.html).


### Marketplace and private plans

A shop owner can add a public HTTPS contact link and change a product's availability through Edit product. Archived product photos are available to the shop owner. Shop covers switch away from archived photos, and bookmarked items show their archive status. Search, category, stock, price and sort can be shared through the marketplace URL. The server pages products and sellers separately.

Signed-in students can bookmark products and remove them from My campus. Students can choose to share their campus pass and report another student's shared pass. Reviewers listed in `MODERATOR_HANDLES` can see reports in **My campus**, dismiss them or hide a reported pass and restore it after review. A moderation hold also hides the shared photos and profile links. The owner can still edit their private preview.

Group members can create a poll with two or three time/place combinations and revise their own vote. Members see totals and their own selection. Refresh plans to see new votes. The poll creator can confirm a leading option, including choosing between tied leaders. The confirmed plan accepts RSVPs until the organiser cancels it.


### Campus pass sign-in

Password accounts use a browser-session cookie by default. Select **Stay signed in for 7 days** for a persistent cookie. Under **My account → Account recovery**, generate a code and store it privately before you need it. **Forgot password?** accepts that code once, replaces the password and expires previous sessions. Generate a fresh code after a reset. Google accounts use Google's recovery process.

### Marketplace cover and campus pass photography

The marketplace opens on locally hosted editorial photography. Each cover, category tile and personal-profile cover uses a separate photograph. Portfolio and seller product images remain associated with their own listings.

- Aakash Goel, *Close-up of Artisan Hands Crafting Pottery on Wheel*, Pexels. https://www.pexels.com/photo/30147980/
- Los Muertos Crew, *A Woman Using Tape Measure in Dress Making*, Pexels. https://www.pexels.com/photo/8030156/
- Arda Kaykısız, *Freshly Baked Croissants in Bakery Setting*, Pexels. https://www.pexels.com/photo/37218338/
- Ron Lach, *A Shot of A Desk with Notebooks on It*, Pexels. https://www.pexels.com/photo/9871135/
- sury Onaly, *Hands Creating Vibrant Linocut Art Prints Outdoors*, Pexels. https://www.pexels.com/photo/31092838/
- cottonbro studio, *A Spool of Thread on a Sewing Machine*, Pexels. https://www.pexels.com/photo/6660928/
- Karina Kungla, *Homemade Cookies in a Counter Top*, Pexels. https://www.pexels.com/photo/18282685/
- Alvin Ategyeka (2024), *Pottery on porters wheel*, Wikimedia Commons. https://commons.wikimedia.org/wiki/File:Pottery_on_porters_wheel.webm. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/. Locally hosted Wikimedia transcode. This is documentary footage from Uganda, used as an editorial craft study.

### Interactive market counter and planning table

The homepage uses inline SVG illustrations in src/KonnektArt.jsx. The bag opens Shopping and the camera opens Outings. Pointer effects respect the motion preference.

On Outings, flip the ticket, try **Explore in 3D** for the illustrative Three.js relief map or choose one of the three illustrated Ras Al Khaimah destinations. The map is decorative and does not track anyone. Group calendars display dates in Gulf Standard Time. Three.js is distributed under the MIT licence (https://threejs.org/).

Design references for the relief atlas include the National Park Service’s [exhibit accessibility guidelines](https://www.nps.gov/features/hfc/guidelines/), [Mapbox camera animation examples](https://docs.mapbox.com/mapbox-gl-js/example/camera-animation/) and the [Three.js on-demand rendering guide](https://threejs.org/manual/pages/rendering-on-demand.html).

### Interactive scene references

Baptiste Bouault's portfolio (https://baptistebouault.com/en/) informed the pacing of the entrance and transitions. Lusion's visual storytelling (https://lusion.co/) and OFF+BRAND's Lando Norris case study (https://www.itsoffbrand.com/our-work/lando-norris) informed the placement of a single 3D focal point. CLIP renders its own scenes and uses local project artwork. The Motion setting persists in the browser, and system reduced-motion settings are respected.
