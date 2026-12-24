# Design reference

The owner-designed screens for Unit Stock, exported from Claude Design. **UI tasks follow this and do
not invent anything it does not show.** Where it is silent or a detail does not work, decide it in
the spirit of the reference (same tokens, spacing and type, one accent) and record it in one line under
"Decisions made while building" at the end of this file.

- `frames/`: one PNG per screen, role, theme and size (names below). Rendered from export **v2** with a
  headless browser at the exact widths designed: 1280px and 375px.
- `source/`: the v2 export itself (`Unit Stock App.dc.html` is the interactive prototype,
  `Unit Stock.dc.html` is the frame canvas and token sheet, `support.js` is its runtime). To view,
  serve the folder over HTTP (`python3 -m http.server --directory docs/design/source`) and open either
  file; the fonts load from Google Fonts.
- [tokens.md](tokens.md): colour, type, spacing and radius as CSS custom properties.

The business is fictional. The names in the frames (Dana Okafor, Tom Reid, Sam Patel, Aisha Khan)
and the sample units are invented.

## Status

**Approved by the owner as the build reference** (decision #3059, "approve with changes", 2026-11-27),
with the export v2 (task #7027 attachment 19549) as the source of truth. The changes the owner asked
for are folded in below and in [tokens.md](tokens.md).

## Decisions the export makes that the build must follow

- **Light and dark.** Build both. A Light/Dark toggle sits in the header and at the top right of the
  sign-in screen; the theme follows the system setting until the toggle is pressed
  ([tokens.md](tokens.md), "Theme"). Dark placeholder text is `--ink3` (`#938F87`), not the export's
  lower-contrast colour: the one deliberate deviation from the export (it measured 3.74:1; AA needs 4.5:1).
- **Differences between the prototype and the database** (the database, from the core schema
  migration, wins; the screens adapt):
  - **SKU format.** The prototype shows `U-24-0187`. The database generates `MB-000001`, `MB-000002`,
    and so on (`^MB-[0-9]{6,}$`). Show the database value, in the mono face. Frames show the
    prototype's SKUs; read them as "a SKU".
  - **Condition.** Four values: New (boxed), Ex-display, Graded B, Graded C, as in the prototype. The
    owner confirmed all four match how a clearance outlet grades stock. The core schema allows three
    today; demo-build T14 migrates it to the four. UI tasks build against the four labels (the
    database values are lower-case, `new`, `ex_display`, `graded_b`, `graded_c`).
  - **Site names.** The prototype says "Riverside"; the business calls it Riverside Warehouse. Show the
    site `name` from the `sites` table.
  - **Category.** The prototype has a fixed list (Sofas, Chairs, Tables, Dining, Storage, Beds,
    Outdoor). The database stores free text. Use the prototype list as the form's options.
  - **Money.** The prototype shows whole pounds (£649). The database holds pence. Format pence as
    pounds at display time; show pence (£649.00) only where the amount is not whole.
  - **Dimensions and the "Size" fact, write-off reason, sale note.** The prototype shows a size line,
    a write-off reason menu and a payment note on history entries. The core schema has no column for
    any of them. They belong to later tasks (the stock actions record them in the history entry's
    note); do not add columns for them without a decision.
  - **Photo.** Only a striped placeholder labelled "unit photo". There is no photo upload.
  - **SKU** (owner-confirmed): the database format `MB-000001` is fine; the prototype's `U-24-0187`
    is only sample data.

## Shared layout

- **Header** (every signed-in screen): square accent mark and "Unit Stock", the outlet name on wide
  screens, the nav (Stock, plus Receive for roles that may receive), a theme button, and the signed-in
  user (name, then "Role · Scope" on wide screens, role only on narrow ones) with an initials avatar
  that signs out when pressed. Below 720px the nav drops onto its own row.
  The theme button is a pill (half-filled circle and the label "Dark" or "Light", the theme it
  switches to), between the nav and the user; it is in scope.
- **Page width**: content capped at 1200px, 20px side padding, background `--bg`.
- **Status pills**: In stock (green), Reserved (amber), Sold (grey), Written off (red), each with a
  small dot.
- **Roles** (from `AGENTS.md`): manager sees everything at all sites including cost and margin; sales
  sees its own site only and never cost; warehouse sees all sites, can receive and move, and never
  sees cost.

## 1. Sign in

Frames: `signin--1280-light`, `signin--375-light`, `signin--1280-dark`, `signin--375-dark`.

- A single centred column, 380px wide at most. The accent mark and "Unit Stock", then the title
  "Sign in" and the line "Millbrook Furniture Outlet, staff only".
- **Username** (placeholder `e.g. dana.okafor`) and **Password**, 44px inputs, then a full-width
  primary **Sign in** button.
- A divider reading "or explore with sample data", then three full-width buttons,
  **Try the demo as Manager / Sales / Warehouse**, at least 48px high, each with a small hint on the
  right: "All sites, cost and margin", "Millbrook store", "Receive and move".
- The theme toggle sits at the top right, above the column.
- States in the prototype: focus ring on inputs (accent border), button hover. There is **no error
  state drawn** for a wrong username or password. Owner-approved: reuse the receive form's red error
  text under the fields, and add nothing else until a task needs it.
- Same layout at 375px; the column simply narrows (20px side padding).
- Everyone sees the same screen: it is signed-out.

## 2. Stock list

Frames: `list--1280-light-manager`, `list--1280-dark-manager`, `list--375-light-manager`,
`list--375-dark-manager`, the sales view `list--1280-dark-sales` and `list--375-light-sales`, plus the
empty state `list-empty--1280-light-warehouse` and `list-empty--375-dark-warehouse`.

- **Heading row**: "Stock" and a count line under it ("11 units across 3 sites"; for sales "N units
  at Millbrook"; when filtered "3 of 11 units"). On the right a primary **Receive stock** button,
  shown to manager and warehouse only.
- **Filters**: one row of a search box ("Search by SKU, item or category") and four selects: site
  (All sites / each site), status (Any status / the four), category (All categories / each), condition
  (Any condition / each). On narrow screens they wrap.
- **Desktop table** (one rounded card): columns SKU (mono), Item, Condition, Site, Price, then
  **Cost** and **Margin** (amount and percentage) for managers only, then Status pill. Money columns
  are right-aligned. The whole row is the link to the unit.
- **Mobile cards** (below 720px): each unit is a card. Top line: title with SKU under it, status pill on
  the right. Second line: "Condition · Site" and the price on the right. For managers a third line:
  "Cost £310" and "Margin £339 · 52%".
- **Empty state**: a rounded panel with the heading "No units match", a line naming the search
  ("Nothing matches “chesterfield” with these filters. Check the SKU, or widen the filters.") or,
  with no search text, "No units fit this combination of filters.", and a **Clear search and filters**
  button.
- **What each role sees**:
  - Manager: all sites, cost and margin columns, Receive stock button.
  - Sales: only its own site's units; the site select is locked to that site; no cost or margin;
    no Receive stock button, no Receive nav item.
  - Warehouse: all sites, no cost or margin, Receive stock button.
- Not drawn: pagination, sorting, a loading state, an error state. The task that needs one decides it
  in the spirit of this reference and records it under "Decisions made while building".

## 3. Unit detail

Frames: `detail--1280-light-manager`, `detail--375-light-warehouse`, `detail--1280-dark-sales`,
`detail--375-dark-manager`.

- **Back link** "← Stock". Then the SKU (mono) with the status pill, and the unit title as the page
  title.
- **Two columns on desktop, one on mobile.** Left: the photo placeholder (striped, labelled
  "unit photo") and a facts grid: Category, Condition, Site, Received, Size. Right: the price card, the
  actions card and the history.
- **Price card**: "Price" and the price in the display size. Managers also see a second block with
  **Cost** and **Margin** (amount and percentage). Sales and warehouse never see cost.
- **Actions card**, heading "Actions". Buttons shown depend on role, status and (for sales) site:
  - **Reserve**: manager, or sales at its own site; unit is In stock.
  - **Release reservation**: same people; unit is Reserved.
  - **Sell**: same people; unit is In stock or Reserved.
  - **Move**: manager and warehouse; unit is In stock or Reserved.
  - **Reprice**: manager; In stock or Reserved.
  - **Write off**: manager; In stock or Reserved.
  - A Sold or Written off unit shows "No further actions. This unit is sold." (or "written off.") and
    no buttons.
  - Under the buttons, a one-line note for the restricted roles: warehouse, "Warehouse can move units
    between sites. Selling and pricing happen in store."; sales, "Pricing and write-offs are handled by
    a manager."
  - The database decides what is really allowed (row-level security). Hiding a button here is
    presentation only.
- **Action panels** open inline under the buttons, each with a confirm and a **Cancel**:
  - Sell: "Sell this unit for £649?" and "It will be marked Sold and removed from available stock."
    **Confirm sale**.
  - Move: a select "Move from Millbrook to" listing the other sites. **Confirm move**.
  - Reprice: a "New price" field with a £ prefix, and a hint that updates as you type, "Margin at £599:
    £289 (48%)", showing "Current price £649, cost £310" while untouched. **Save price**. (The margin
    hint is shown to managers, the only role that can reprice.)
  - Write off: a "Reason" select (Damaged beyond sale, Missing parts, Lost or unaccounted for,
    Donated) and, for managers, "Records a loss of £310 at cost." **Write off unit**, styled as a
    destructive button.
- **History**, newest first: a vertical timeline, one entry per change. Each entry has what happened
  ("Repriced £699 → £649", "Moved Riverside → Millbrook", "Reserved", "Sold for £649", "Written off",
  "Received at Riverside", "Priced at £699"), an optional note ("Clearance weekend", "Customer
  collecting Saturday", the write-off reason), and "who · when" (for example "Dana Okafor · 18 Nov
  2026, 16:25"). Managers also see the unit's cost on the "Received" entry ("cost £310") and the
  write-off entry ("loss £310"); other roles do not.
- Not drawn: a not-found page for a bad SKU, an error after a refused action, a loading state.

## 4. Receive stock

Frames: `receive--1280-light-warehouse`, `receive--375-light-warehouse`, `receive--1280-dark-manager`,
`receive--375-dark-manager`.

- **Heading** "Receive stock" with the line "Book in one unit. It gets its own SKU when saved."
- **Form** (left, one column of fields): Title (placeholder "e.g. Walnut sideboard, 4-door"); Category
  and Condition side by side; Cost and Price side by side, each with a £ prefix and a decimal
  keypad on mobile; Site. Under the fields, an error line in red when invalid ("Add a title.",
  "Enter a cost and a price."), then **Book in unit** (primary) and **Cancel**.
- **Live margin readout** (right on desktop, under the form on mobile): "Margin" label, the margin
  amount large, then "52.2% of price · 2.09× cost", a thin accent bar filled to the margin percentage,
  and a Price / Cost / Margin breakdown. With nothing entered it shows "—" and "Enter cost and price to
  see margin". If price is below cost it adds "Price is below cost." and shows the amount in `--neg`.
- On success the app goes to the new unit's detail page, with "Received at <site>" and "Priced at
  <price>" at the top of its history.
- **Roles**: manager and warehouse use the form. Sales has no Receive nav item; if it opens the page
  anyway it sees "Sales can't book in stock. Ask a manager or the warehouse team." and no form.
- The site select defaults to the signed-in user's own site (Riverside for the warehouse demo user,
  Millbrook for sales).
- Not drawn: a server-side error after submit.
- The form shows a Cost field to every role that can receive, including warehouse, who then never see
  cost on any other screen. Owner-confirmed as intended: warehouse enters cost when receiving and
  never sees it afterwards.

## Tokens and components sheet

Frames: `system--tokens-light`, `system--tokens-dark` (colour, type scale, spacing, radius),
`system--components-light`, `system--components-dark` (buttons: primary, secondary, ghost, write off,
disabled; inputs: default, focused, money, error; status pills; table row in the manager view; mobile
card; timeline item). Values are written out in [tokens.md](tokens.md).

## Frame index

| File | Screen | Width | Role shown | Theme |
|---|---|---|---|---|
| `signin--1280-light.png`, `signin--1280-dark.png` | Sign in | 1280 | none | light, dark |
| `signin--375-light.png`, `signin--375-dark.png` | Sign in | 375 | none | light, dark |
| `list--1280-light-manager.png`, `list--1280-dark-manager.png` | Stock list | 1280 | manager | light, dark |
| `list--375-light-manager.png`, `list--375-dark-manager.png` | Stock list | 375 | manager | light, dark |
| `list--1280-dark-sales.png` | Stock list | 1280 | sales | dark |
| `list--375-light-sales.png` | Stock list | 375 | sales | light |
| `list-empty--1280-light-warehouse.png` | Stock list, empty | 1280 | warehouse | light |
| `list-empty--375-dark-warehouse.png` | Stock list, empty | 375 | warehouse | dark |
| `detail--1280-light-manager.png`, `detail--375-dark-manager.png` | Unit detail | 1280, 375 | manager | light, dark |
| `detail--1280-dark-sales.png` | Unit detail | 1280 | sales | dark |
| `detail--375-light-warehouse.png` | Unit detail | 375 | warehouse | light |
| `receive--1280-light-warehouse.png`, `receive--375-light-warehouse.png` | Receive stock | 1280, 375 | warehouse | light |
| `receive--1280-dark-manager.png`, `receive--375-dark-manager.png` | Receive stock | 1280, 375 | manager | dark |
| `system--tokens-light.png`, `system--tokens-dark.png` | Token sheet | 1280 | n/a | light, dark |
| `system--components-light.png`, `system--components-dark.png` | Components | 1280 | n/a | light, dark |

Not every role is drawn in both themes. Where a role is drawn in one theme only, the other theme is the
same layout with the other token set. The role rules above are written from the prototype's logic, not
only from the pictures.

## Decisions made while building

One line each, newest last: what the reference was silent on, and what was chosen.

- Sign in error: the receive form's red error text under the fields (owner-approved, decision #3059).
- Usernames: the database only allows `^[a-z0-9_]{3,32}$`, so the sign-in placeholder reads `e.g. dana_okafor` (the export showed `dana.okafor`) and the demo accounts are `demo_manager`, `demo_sales`, `demo_warehouse`.
- Sign-in error for the demo buttons: the same red error text, placed under the three demo buttons rather than under the fields, so it sits next to what was pressed.
- A failed sign-in keeps the typed username and clears the password.
- Theme choice is kept in `localStorage` and applied by a small script in `<head>` before first paint (no flash); with nothing stored the theme follows the system.
- Header while the session loads: the brand shows at once; the nav, theme button, name and avatar stand as grey placeholders of the same size until they stream in (replaces "no skeleton": from London the wait is long enough to see).
- Header scope line: managers read "All sites"; sales and warehouse read their own site's name from `sites` (the export's warehouse user shows "Riverside").
- Stock list money: whole pounds show without pence (£649), anything else with them (£649.99): the database prices end in 99p, so most rows show pence.
- Stock list paging: 25 units a page, newest first, with "1–25 of 40", Previous and Next under the list; shown only when there is more than one page. The reference draws no pagination.
- Stock list with no units at all (nothing to filter): "No units yet", with no clear button.
- Stock list filters apply as you change them (search after a 300ms pause) and live in the URL; the sales site select is shown locked to their site.
- Stock list rows link to `/stock/<SKU>`, the unit detail screen.
- Receive stock: the form has no browser-side "required" checks, so the reference's red error line is what a bad submit shows; the server action returns the first wrong field in form order. Category and Condition, and Cost and Price, sit side by side from 720px and stack on a phone, as the 375px frame draws them. A refused submit keeps everything typed and chosen (the form submits by hand, because a function `action` makes React reset uncontrolled fields).
- Receive stock after saving: opens `/stock/<SKU>`, the same link the list rows use.
- Receive stock margin readout: percent of price to one decimal and the multiple of cost to two, as drawn (55.9%, 2.27×); with a zero price or cost the part that cannot be worked out is left out.
- Receive stock errors the reference does not draw: a database refusal (US003 sales, US005 bad detail) or an unreachable database shows one plain sentence in the same red line.
- Unit detail actions: Reprice and Write off show for In stock units only. The database's rulebook (`private.check_unit_action`) allows them only from `in_stock`; the reference also draws them for Reserved, and the database wins.
- Unit detail has no Size fact, no write-off reason and no notes on history entries: the schema has no column for them (see "Differences" above). The write-off panel asks "Write off this unit?" in the Sell panel's style, with the loss line for managers.
- History: a "received" event shows as two entries, "Priced at" above "Received at", with the same who and time; a release reads "Reservation released"; any other change reads "Details edited" with what changed; a change made with nobody signed in (seed, migration) reads "System".
- History times are UK time (Europe/London) with three-letter months ("16 Sep 2026, 19:59"), whatever the server's zone.
- A refused stock action shows one line of the receive form's red error text under the actions card, worded from the database's error code ("Sales staff can't reprice units.", "Can't sell a unit that is sold."). After an "invalid status" refusal the page refreshes to show the unit as it is now. A refused action keeps the panel open with what was chosen (the forms submit by hand, as the receive form does), and a panel whose action the refreshed unit no longer offers closes.
- A successful action closes its panel; the status pill, price card and the new history entry show the result. No toast.
- The open action's button keeps an accent outline (red for Write off) while its panel is open; the reprice hint says "Enter a price in pounds, like 649 or 649.99." for text it cannot read.
- A SKU that does not exist, or a unit at another site for sales, shows "Unit not found" in the stock list's dashed empty-state panel, under the "← Stock" link. The back link shows at once and the rest of the page streams in, as the header does.
- Every select draws one shared chevron (`select` rule in `app/globals.css`) instead of the browser arrow, which Firefox sets a few pixels from the border: 1rem from the right edge, in the muted text colour (dimmed when disabled), with 2.5rem right padding so long option text stays clear of it.
- Loading (the reference draws none): the stock list and a unit's page show a skeleton in the shape of the screen, grey bars in `--line` on the same cards and borders, with the "Stock" heading and the "← Stock" link real. Eight rows (cards on a phone). A slow pulse, none under reduced motion.
- Skeletons follow the last signed-in role (kept in `localStorage`, put on `<html data-role>` before first paint): cost and margin lines for managers, no Receive button or nav item for sales. Before any sign-in on that browser they take the warehouse's shape (Receive, no cost). Action buttons and history entries depend on the unit as well, so the skeleton draws three of each and what sits below them can move.
- A filter or search change keeps the current rows on screen at 60% opacity, with a 3px indeterminate accent bar in the gap above them, until the new rows arrive. No skeleton, so the page does not flash. With reduced motion the bar stands still at full width.
- Route changes cross-fade the page content in 150ms (opacity only); the header does not fade. None under reduced motion.
- Error screen (the design is silent): a failed data load shows the not-found card's dashed frame with "Something went wrong", one plain sentence, an accent **Try again** button and a quiet **Go to stock** link; never the error text. `app/(app)/error.tsx` keeps the header, `app/global-error.tsx` covers the root layout.
- Tab titles (the design is silent): the stock list is “Stock · Unit Stock”, receive is “Receive stock · Unit Stock” and a unit's page is “<SKU> · Unit Stock”, after the sign-in page. An address that is not a SKU keeps the site's default title.
