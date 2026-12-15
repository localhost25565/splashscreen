# Splashscreen admin

A page at **/admin** for giving online players money, food and care supplies, plants, decor, gear (tank upgrades too)
and pets.

It is served by the multiplayer server (`server/index.ts`), and the game's site passes `/admin` through to it
(`netlify.toml`), so it opens on the game's own address. Sign in with user `money`, password `monetmonet`, or set
`ADMIN_USER` / `ADMIN_PASS` on the server (Render: the service's Environment settings).

## Removing it

It is kept apart from the game: nothing in `src/` uses it, and it only reads the game's catalog from `src/config`.

1. Delete this folder. The server loads it only if it is there, so it keeps running without it.
2. Tidy up: the two `/admin` redirects at the end of `netlify.toml`, the admin lines in `Dockerfile` (install, `src/config`,
   `admin`), the few lines marked "admin page" in `server/index.ts`, and the log table: `drop table admin_log`.

## How gifts reach a player

The server keeps each online player's whole save (cloud save). A gift edits that save and bumps its revision, as
another device would. The player's game sees the newer revision at its next check-in (about once a minute), reloads
onto it and shows "Picked up your game from Admin gift".

- Only online players are listed, and only they can get gifts (the server refuses the rest). Online means their game
  checked in within the last 3 minutes: it does so every minute while it is open. The list refreshes every 20 seconds.
- If that device played since its last sync, the player is asked which game to keep, and keeping their own drops the
  gift. Sending it again afterwards works.
- Only players with a cloud save can get gifts: they picked a player name and have cloud sync on.
- Every gift is logged in the `admin_log` table and listed under the player.

## Trying it locally

```sh
DATABASE_URL=postgres://… bun server/index.ts     # then open http://localhost:8787/admin
```
