# Konnekt references and credits

## Project inputs and AI use

The team supplied the Konnekt logo versions, desktop and mobile sketches, navigation ideas and feedback. The [design notes](DESIGN.md) show how the sketches relate to the pages. Sellers provide their own listing photos. The two accounts in [demo.js](demo.js) are fictional.

The project made extensive use of ChatGPT and Codex (OpenAI, 2026). They helped plan features and generated and revised React components, CSS, SVG illustrations, Express routes, MongoDB queries and tests. They also helped run checks, investigate bugs, connect MongoDB Atlas, configure Google sign-in, deploy to Render and draft the documentation and walkthrough guides.

These are project credits. Each member’s contribution depends on the decisions and work they can demonstrate. AI-generated material is external work, including code produced from a student’s prompts.

## Where the sources apply

| Feature | Code and reason for the reference |
| --- | --- |
| Signing in | [server.js](server.js) checks the session before a route runs (Express, n.d.). [moderation.js](moderation.js) checks the verified Google identity before granting reviewer access (Google, n.d.). The admin routes check access on each request (OWASP, n.d.). |
| Shop edits and orders | [store.js](store.js) checks the revision before saving a change. A partial unique index lets each buyer have one active request per listing (MongoDB, n.d.-a, n.d.-d). |
| Removing a listing | [store.js](store.js) groups related changes in a transaction where supported. [appeals.js](appeals.js) keeps recovery copies available while a removal is under review (MongoDB, n.d.-e, n.d.-f). |
| Market and photos | [catalog.js](catalog.js) sorts before selecting a shop’s newest matching product (MongoDB, n.d.-c). [server.js](server.js) rotates phone photos before saving them as WebP (sharp, n.d.). |
| Mobile controls | [PageCanvas.jsx](src/PageCanvas.jsx) lets a seller tap to place a sticker (W3C, 2026). [Notifications.jsx](src/Notifications.jsx) clears the old refresh timer when the view changes (React, n.d.). |
| Hosting | [render.yaml](render.yaml) defines the web service (Render, n.d.-a). The [setup instructions](README.md) cover the database user (MongoDB, n.d.-b), outbound addresses (Render, n.d.-b) and Google callback (Google, 2026b). |

## Technical references

Access dates below come from the project’s technical review. The letters after a year or n.d. distinguish sources by the same author. Each student should credit the sources they used personally in their own submission.

- esbuild (n.d.) *API – bundle and minify*. Available at: https://esbuild.github.io/api/ (Accessed: 27 December 2026).
- Express (n.d.) *Using middleware*. Available at: https://expressjs.com/en/guide/using-middleware/ (Accessed: 27 December 2026).
- Fontsource (n.d.-a) *Bricolage Grotesque*. Available at: https://fontsource.org/fonts/bricolage-grotesque (Accessed: 27 December 2026).
- Fontsource (n.d.-b) *Modak*. Available at: https://fontsource.org/fonts/modak (Accessed: 27 December 2026).
- Fontsource (n.d.-c) *Young Serif*. Available at: https://fontsource.org/fonts/young-serif (Accessed: 27 December 2026).
- Google (n.d.) *Verify the Google ID token on your server side*. Available at: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token (Accessed: 28 December 2026).
- Google (2026a) *OpenID Connect*. Available at: https://developers.google.com/identity/openid-connect/openid-connect (Accessed: 27 December 2026).
- Google (2026b) *Using OAuth 2.0 for Web Server Applications*. Available at: https://developers.google.com/identity/protocols/oauth2/web-server (Accessed: 27 December 2026).
- Microsoft (n.d.) *Browsers – Playwright*. Available at: https://playwright.dev/docs/browsers (Accessed: 27 December 2026).
- MongoDB (n.d.-a) *Atomicity and Transactions*. Available at: https://www.mongodb.com/docs/manual/core/write-operations-atomicity/ (Accessed: 27 December 2026).
- MongoDB (n.d.-b) *Configure Database Users*. Available at: https://www.mongodb.com/docs/atlas/security-add-mongodb-users/ (Accessed: 27 December 2026).
- MongoDB (n.d.-c) *$first (accumulator operator)*. Available at: https://www.mongodb.com/docs/manual/reference/operator/aggregation/first/ (Accessed: 27 December 2026).
- MongoDB (n.d.-d) *Partial Indexes*. Available at: https://www.mongodb.com/docs/manual/core/index-partial/ (Accessed: 27 December 2026).
- MongoDB (n.d.-e) *Transactions – Node.js Driver*. Available at: https://www.mongodb.com/docs/drivers/node/current/crud/transactions/ (Accessed: 27 December 2026).
- MongoDB (n.d.-f) *TTL Indexes*. Available at: https://www.mongodb.com/docs/manual/core/index-ttl/ (Accessed: 27 December 2026).
- Node.js (n.d.) *Crypto – Node.js v24*. Available at: https://nodejs.org/docs/latest-v24.x/api/crypto.html (Accessed: 27 December 2026).
- OpenAI (2026) *ChatGPT and Codex [generative AI tools used in this project]*. Available at: https://chatgpt.com/overview/ and https://openai.com/codex/ (Accessed: 27 December 2026).
- OWASP (n.d.) *Authorization Cheat Sheet*. Available at: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html (Accessed: 28 December 2026).
- React (n.d.) *useEffect*. Available at: https://react.dev/reference/react/useEffect (Accessed: 27 December 2026).
- Render (n.d.-a) *Blueprint YAML Reference*. Available at: https://render.com/docs/blueprint-spec (Accessed: 27 December 2026).
- Render (n.d.-b) *Outbound IP Addresses*. Available at: https://render.com/docs/outbound-ip-addresses (Accessed: 27 December 2026).
- sharp (n.d.) *Output options*. Available at: https://sharp.pixelplumbing.com/api-output/ (Accessed: 27 December 2026).
- W3C (2026) *Technique G219. Ensuring that an alternative is available for dragging movements that operate on content*. Available at: https://www.w3.org/WAI/WCAG22/Techniques/general/G219.html (Accessed: 27 December 2026).

## Artwork and software credits

Konnekt serves Modak and Young Serif locally. Bricolage Grotesque is available for shop headings (Fontsource, n.d.-a, n.d.-b and n.d.-c). The [font directory](public/fonts/) contains licence notices, including those for the older Gloock and Instrument assets. Three.js was used for an earlier map prototype that is no longer part of the interface. See the [MIT licence](public/three-LICENSE.txt).

## Earlier design work

These credits cover experiments and older versions of Konnekt. Dates are included where the original project notes recorded them.

The [Baymard Institute’s mobile research](https://baymard.com/research-articles/mobile-ux-ecommerce#9-display-applied-filters-in-an-overview-66-dont) informed the removable labels that keep filters visible after the panel closes. [Pinterest Shuffles](https://help.pinterest.com/en/article/shuffles) informed the sticker editor. The editor also provides keyboard and tap controls, following the [W3C guidance on dragging](https://www.w3.org/WAI/WCAG22/Techniques/general/G219.html).

Earlier typography included [Gloock by Duarte Pinto](https://github.com/duartp/gloock) and [Bricolage Grotesque by Mathieu Triay](https://ateliertriay.github.io/bricolage/). Instrument’s [Instrument Serif](https://fontsource.org/fonts/instrument-serif) and [Instrument Sans](https://fontsource.org/fonts/instrument-sans) are distributed under the SIL Open Font License 1.1. The project notes record 7 December 2026 as the access date for both Instrument fonts.

OpenAI ImageGen created the illustrations of printmakers and friends on a Bath street on 7 December 2026. The people are fictional. The project also includes earlier AI-generated illustrations of a tabletop and a sketch walk.

### Design and testing resources

- Bath Spa University, *Refreshed brand unveiled* and homepage. https://www.bathspa.ac.uk/news-and-events/news/refreshed-bsu-brand/ and https://www.bathspa.ac.uk/
- Taste Skill. Responsive visual review and photographic composition. https://www.tasteskill.dev/
- Leonxlnx, *Image to Code*. An original marketplace reference informed the hero proportions, arched mask and category rail. https://github.com/Leonxlnx/imagegen-skills
- Vercel, *Web Design Guidelines*. Skip navigation, visible focus, labelled inputs and reduced motion. https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines
- VoltAgent, *Awesome Design MD*. The Runway entry informed the contrast between photographic features and quieter browsing controls. https://github.com/VoltAgent/awesome-design-md
- Microsoft, *Playwright CLI*. Browser inspections at 1440, 768 and 390 pixels. https://github.com/microsoft/playwright-cli

### Motion design references

The earlier draggable photo reveal adapted the stationary-image masking technique described by [Codrops (2019)](https://tympanus.net/codrops/2019/04/18/how-to-create-and-animate-rotated-overlays/). The shop cover transition followed the container transform pattern in [Material Design’s motion system](https://m2.material.io/design/motion/the-motion-system.html).

### Photography and film

- Aakash Goel, *Close-up of Artisan Hands Crafting Pottery on Wheel*, Pexels. https://www.pexels.com/photo/30147980/
- Los Muertos Crew, *A Woman Using Tape Measure in Dress Making*, Pexels. https://www.pexels.com/photo/8030156/
- Arda Kaykısız, *Freshly Baked Croissants in Bakery Setting*, Pexels. https://www.pexels.com/photo/37218338/
- Ron Lach, *A Shot of A Desk with Notebooks on It*, Pexels. https://www.pexels.com/photo/9871135/
- sury Onaly, *Hands Creating Vibrant Linocut Art Prints Outdoors*, Pexels. https://www.pexels.com/photo/31092838/
- cottonbro studio, *A Spool of Thread on a Sewing Machine*, Pexels. https://www.pexels.com/photo/6660928/
- Karina Kungla, *Homemade Cookies in a Counter Top*, Pexels. https://www.pexels.com/photo/18282685/
- Alvin Ategyeka (2024), *Pottery on porters wheel*, Wikimedia Commons. https://commons.wikimedia.org/wiki/File:Pottery_on_porters_wheel.webm. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/. Locally hosted Wikimedia transcode. This is documentary footage from Uganda, used as an editorial craft study.

### Earlier 3D prototypes

Past design references for the retired relief atlas include the National Park Service’s [exhibit accessibility guidelines](https://www.nps.gov/features/hfc/guidelines/), [Mapbox camera animation examples](https://docs.mapbox.com/mapbox-gl-js/example/camera-animation/) and the [Three.js on-demand rendering guide](https://threejs.org/manual/pages/rendering-on-demand.html).

Baptiste Bouault's portfolio (https://baptistebouault.com/en/) informed the pacing of the entrance and transitions. Lusion's visual storytelling (https://lusion.co/) and OFF+BRAND's Lando Norris case study (https://www.itsoffbrand.com/our-work/lando-norris) informed the placement of a single 3D focal point.
