# Vivaria admin

A page at **/admin** for giving players money, food and care supplies, plants, decor, gear (tank upgrades too)
and pets, and for making any player a transfer code.

It is served by the multiplayer server (`server/index.ts`), and the game's site passes `/admin` through to it
(`netlify.toml`), so it opens on the game's own address. On any other host the build's own `/admin` page (`scripts/build.ts`) leads on to the server's. Sign in with user `money`, password `monetmonet`, or set
`ADMIN_USER` / `ADMIN_PASS` on the server (Render: the service's Environment settings).

The page is in React: `app.tsx` (signing in, the player list), `player.tsx` (one player) and `gifts.tsx` (the forms to give something), put together from the small
pieces in `ui.tsx`. `index.html` holds only the styles: the colors and shapes of the game's own menus. The server bundles it the first time the page is opened, so there is nothing to build.

## Removing it

The admin page is kept apart from the game as far as it can be: nothing in the game needs it.

1. Delete this folder. The server loads it only if it is there, so it keeps running without it.
2. Tidy up the lines marked "admin page":
   - `server/index.ts`: gifts in the offers answer and the `/api/gifts/:id/done` route,
   - `src/net/multiplayer.ts`: `AdminGift`, `applyGifts` and `receiveGift` in `MpHost`,
   - `src/game/mpHost.ts`: `receiveGift` in `mpHost`,
   - the two `/admin` redirects at the end of `netlify.toml`, the `/admin` part at the end of `scripts/build.ts` and its line in `server.ts`, the admin lines in `Dockerfile` and `.dockerignore`,
   - and the gift table: `drop table admin_gifts`.

## How gifts reach a player

A gift waits on the server (table `admin_gifts`) until the player's game collects it with its friends' offers,
about once a minute. The game adds it to the running game the way a friend's gift arrives, shows "A gift for you:
…", remembers it in the save so it is never added twice, and tells the server, which marks it Delivered on the page.
The save is never replaced, so the player is never asked which game to keep.

- The list shows every player, those online first and then the ones seen last (200 at most; a search finds the rest). A player who is offline gets a gift when they next open the game;
  until their game has it, **Take Back** under Gifts removes it. Online means their game
  checked in within the last 3 minutes: it does so every minute while it is open. The list refreshes every 20 seconds.
- Pets go into the tank on screen if it suits them (big enough, right water), else into one that does. Plants and
  decor go into the tank you pick (decor can go into the storage instead); gear is fitted to the tank you pick, with
  the gear it needs (Filter Lv 3 brings Lv 1 and 2). Tank upgrades only ever make a tank bigger.
- The money, supplies and tanks shown for a player come from their cloud save, so they update once their game syncs.
  Players without cloud sync still get gifts; there's just nothing to show.
- A gift waits until a game of a version that knows admin gifts collects it.

## Transfer codes

**Make Code** on a player's page gives a one-time code (15 minutes) that signs a device in as that
player with their cloud save, for someone who lost or can't open their old device. It works for offline players too:
search by name to find them. The player needs a cloud save. The new device gets its own sign-in (table
`device_tokens`), so their other devices stay signed in. A code is full access to that player's game, so give it only to them.

## Trying it locally

```sh
DATABASE_URL=postgres://… bun server/index.ts     # then open http://localhost:8787/admin
```
