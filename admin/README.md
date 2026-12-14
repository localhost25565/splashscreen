# Splashscreen admin

A separate web app for giving players money, food and care supplies, plants, decor, gear (tank upgrades too) and pets.

It is kept apart from the game: nothing in `src/` or `server/` uses it, and it only reads the game's catalog from
`src/config`. To remove it, delete this folder (and, if you like, its log table: `drop table admin_log`).

## Run

```sh
DATABASE_URL=postgres://user:pass@host:5432/db bun admin/server.ts
```

Run it from the repository root (after `bun install`), with the same `DATABASE_URL` as the multiplayer server. It
listens on port `ADMIN_PORT` (or `PORT`, default 8790). Sign in with user `money`, password `monetmonet`, or set
`ADMIN_USER` / `ADMIN_PASS`. To host it, `admin/Dockerfile` builds it from the repository root.

## How gifts reach a player

The game keeps each online player's whole save on the server (cloud save). The admin app edits that save and bumps
its revision, as another device would. The player's game sees the newer revision at its next check-in (about once a
minute, or when the tab comes back), reloads onto it and shows "Picked up your game from Admin gift".

- If that device played since its last sync, the player is asked which game to keep, and keeping their own drops the
  gift. Sending it again afterwards works.
- Only online players are listed, and only they can get gifts (the server refuses the rest). Online means their game
  checked in within the last 3 minutes: it does so every minute while it is open. The list refreshes every 20 seconds.
- Only players with a cloud save can get gifts: they picked a player name and have cloud sync on. Others show
  "No cloud save".
- Every gift is logged in the `admin_log` table and listed under the player.
