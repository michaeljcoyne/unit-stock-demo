# Screenshots

Screens of the running app, taken from the deployed demo (<https://unit.tinkerage.dev>) or a Vercel
preview, never from the design export (those are in [../design/frames/](../design/README.md)).

## Status

**Not captured yet.** They need a deployment with the Supabase and Vercel setup from
[../hosting.md](../hosting.md) done, and the build fleet has no browser and could not reach that site
when this was written. Take them once the demo is live, add the files here and put the README's
"Screenshots" section images in place (the file names below are the ones to use).

## What to capture

One image per row and theme, as PNGs. Desktop is a 1280px wide window, phone is 375px. Full page
(scroll height) for the list and detail screens. Reset the demo first (Actions, Reset demo) so the data
is the seed.

| File | Screen | Signed in as | Size |
|---|---|---|---|
| `signin-{light,dark}-{desktop,phone}.png` | `/login` | nobody | both |
| `list-{light,dark}-{desktop,phone}.png` | `/stock` | `demo_manager` | both |
| `list-sales-{light,dark}-desktop.png` | `/stock` (one site, no cost column) | `demo_sales` | desktop |
| `detail-{light,dark}-{desktop,phone}.png` | `/stock/MB-000001`, with a few history entries | `demo_manager` | both |
| `receive-{light,dark}-{desktop,phone}.png` | `/stock/receive`, form filled in so the margin readout shows | `demo_warehouse` | both |

Switch the theme with the header's Light/Dark button, or emulate `prefers-color-scheme` (the app follows
the system setting until the button is pressed).

With Playwright, `npx playwright install chromium`, then a script that sets
`viewport: { width: 1280, height: 800 }` (or `375` by `812`) and `colorScheme: "light" | "dark"` on the
context, signs in with `e2e/sign-in.ts`'s `signInAs`, and calls `page.screenshot({ path, fullPage: true })`.

Only the invented demo data may appear: no real name, email or address.
