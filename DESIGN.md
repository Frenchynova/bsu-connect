# From sketches to the Konnekt interface

The team supplied a page overview and seven numbered desktop and mobile sketches. This note maps them to the implementation. Sample shops and artwork in the reference screenshots are examples. Konnekt displays the participating students’ own listings and stories.

| Sketch | Implementation | Where to check |
| --- | --- | --- |
| 0 · Overview | A common header on desktop, a persistent bottom bar on smaller screens and a profile menu for personal actions. | [Header](src/Header.jsx) |
| 1 · Home | The university line, illustrated bag and camera, “Stay Konnekted” strip, weekly lead shop, Daily Spotlight, filters and listing links. The rotating stories use only shops that have chosen to share one. | [Home](src/MarketCover.jsx), [shop stories](src/Spotlight.jsx) |
| 2 · Profile | The banner and photo lead into the profile, private interests, saved cards, separate seller areas and order management. Settings open on demand. Existing long bios can be retained. A new or changed bio has a 50-character limit. | [Profile](src/Account.jsx) |
| 3 · Interests | Listing and shop tags lead to an interest page. A signed-in student can follow or remove the topic. The public profile text is separate from private follows. | [Interest views](src/Interests.jsx), [storage](store.js) |
| 4 · Market | The default view puts shops first. Between shops and products, the carousel selects one available listing per populated interest. It ranks units from completed orders. Without a completed order, the newest eligible listing is a new pick. Search and price sort bring matching products to the top. | [Discovery](src/Discover.jsx), [catalogue](catalog.js) |
| 5 · Services | A separate illustrated banner, an offer grid, visual shortcuts for photos, design and tutoring, and a provider list. The shortcuts run a keyword search. | [Directory](src/Directory.jsx), [art](src/DirectoryScene.jsx) |
| 6 · Individual seller | The shop team manages listings, orders and the custom layout. Admins can correct public shop details and must give a reason. The owner gets a notice showing what changed. | [Storefront](src/Market.jsx), [seller editor](src/PageCanvas.jsx), [admin editor](src/AdminBusinessEditor.jsx) |
| 7 · Listing | Photo, linked interest, bookmark, name, price, description, expandable pickup or availability details when provided, and an order request. | [Listing](src/Finds.jsx), [orders](src/Orders.jsx) |

## Changes since the sketches

Interests replaced Outings in the navigation. Old group links return to Market, while the earlier records and server routes remain for compatibility. The [notification bell](src/Notifications.jsx) shows orders, shop edits and moderation updates. [The server](notifications.js) selects the alerts each account can see.

The Glacier Blue revision uses snow (#F8FAFC) behind white cards. Ice blue (#E2EEFF) groups related content and electric blue (#2563EB) identifies actions. Midnight navy (#10254A) anchors the headings. The original Konnekt logo uses the team's dark and light versions on contrasting surfaces. The curve and dot on each letter inspired the white highlights on the bag and camera. The illustrations move beside the action on phones to leave the title clear. The dark theme uses the same hierarchy. Seller artwork and custom shop themes remain separate.

## Interaction

A listing photo opens its details. The seller’s name opens the shop. The bookmark changes the saved state without navigating. A keyboard user can tab to these targets independently. The layout reserves room for the bottom bar and the phone’s safe area. Decorative loops respect reduced motion and pause out of view.
