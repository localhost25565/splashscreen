# Multiplayer: visiting tanks, gifts and trades

[← Wiki index](README.md)

The game is still a local game first: your save stays on your device and everything works offline. When the
multiplayer server can be reached, you can also add friends, look at their tanks and send each other pets.

## Playing

- **Your Player Name.** At the very first start the game asks for a name (3 to 16 letters, numbers, spaces, dots,
  dashes or underscores; no two players share one). **Later** plays on without one; the Friends sheet asks again.
  Without a connection the name is kept and you're signed up as soon as the server answers. Rename yourself from the
  Friends sheet. Your player name is also how friends find you, so tell them what it is.
- **Friends** is in the Habitat menu while the game can reach the server. Its red badge
  counts gifts and trades waiting for your answer plus players who added you. It opens the **Friends** sheet, with
  two tabs:
  - **Friends**: you, an **Add Friend** box (type a friend's exact player name; capitals don't matter), the players
    who **added you** that you haven't added back (**Add Back**), and your friends with their number of tanks and
    pets and whether they're online (the game checked in within the last 3 minutes). Up to 200 friends.
  - **Offers**: the gifts, sales and trades for you, and the ones you sent that are still waiting. The sheet opens on
    this tab when an offer is waiting.
- **Friends are one-way**, like following: adding someone puts them on your list and shows you on their "Added You"
  list until they add you back. Adding someone is also how you let them in: only players you added can see your
  tanks and send you offers. So you can see the tanks of the players who added you, and a friend
  who hasn't added you back shows "Hasn't added you back yet" until they do. There is no list of everyone, and a
  stranger who adds you by name sees nothing of yours: not your tanks or pets, nor whether or when you were online. **Remove from friends** is at the bottom of a friend's page.
- **Hiding a tank.** In My Habitats, each tank has a **Friends Can See It** / **Hidden from Friends** switch. A hidden
  tank is never uploaded (the server drops its copy at the next upload, which happens right away), so friends
  can't see or visit it, ask for its pets in a trade, or count its pets. Gifts you accept can still land in it.
- **Sync Now** (Settings → Game → Online) sends your tanks and your cloud save and fetches your offers right away,
  instead of waiting for the next check-in, and shows when the last sync was.
- **Same Game on All Your Devices** (Settings → Game → Online): see [Cloud save](#cloud-save-the-same-game-on-all-your-devices).
- **Visiting.** Tap a friend to see their tanks, then a tank to visit it. A visit shows their tank exactly as they
  last left it (pets, plants, decor, gear, water, light, background and substrate), in its own size. Only two things
  work there: **looking around** (drag, pinch or wheel) and **swimming as one of their pets** in 3D (tap it). The
  arrows at the top go through their other tanks, **✕** (or `Esc`) brings you home.
  Nothing in their tank changes while you visit: their pets don't get hungry, nothing is eaten or dug up, and
  no money is earned. Your own tank waits for you like a paused game (no time away is counted for it).
- **Gifts.** **Give a Pet** (on a visit, or on a friend's page) lets you pick one of your living pets from any of
  your tanks. It leaves your tank at once and waits "at the pet post office" until they answer. If they say yes it
  moves into their tank; if they say no, don't answer within 7 days, or you **Take Back** the gift, it swims back
  into one of your tanks.
- **Sales.** **Sell a Pet** (next to Give) lets you pick one of your pets and set a price (it suggests the store
  price; $0.01 to $9,999.99). The pet waits at the post office as with a gift. If they **Buy**, the price leaves
  their money and is added to yours at your next check-in; if they say no, don't answer in time, or you take the
  offer back, the pet comes home. The buyer pays the moment they tap Buy (and gets it back if that fails), so the
  money can't be spent twice while the answer is on its way.
- **Trades.** On a visit, **Their Pets** lists the pets in that tank; **Trade** on one of them lets you offer one of
  yours for it. Your pet waits at the post office as with a gift. If they accept, the two pets swap tanks.
- **Answering.** In the Offers tab, **Accept** / **Buy** / **Trade** or **No Thanks**. A gift or a sale needs a
  free spot in one of your tanks (and a sale enough money); a trade needs the pet they asked for to still be in
  your tanks.
- A pet that arrives goes into the tank on screen if it has room, else into the first of your tanks that does
  (else into the tank on screen anyway). It keeps its name, look and stats.
- You can have up to 10 offers waiting at once.

### The Market

**Market**, under Friends in the Habitat menu, is where any player can buy a pet from any other, friends or not. It needs a
player name and the internet, and shows only while the server can be reached.

- **Browse** shows the pets on sale: all, freshwater or saltwater, newest first or by price. Tap one to see it up close, with
  its condition, its needs and who sells it. **Buy** needs the money and a habitat that suits the pet (big enough, right
  water, room for it). It moves in at once.
- **My Sales** shows what you have on sale, with the price and the time left. **Sell a Pet** there, or **Sell on the Market** in a
  pet's profile, asks for a price ($0.01 to $9,999.99).
- **What can be sold:** grown pets with at least 70% health and 70% fullness that aren't sick or expecting young, and never
  your last pet that isn't on sale. Up to 3 at once, for 7 days each.
- **A pet on sale** stays in its habitat, visible but locked, and takes up its place. It stays just as it was: it can't get
  hungry, sick, die, breed or escape. It can't be moved, renamed, sold to the Shop or given away, and earns nothing at midnight.
- **Sold while you're away:** the pet leaves and the money arrives at your next check-in, with a message.
- **Taking it off sale** needs the internet too. After that, or after its 7 days, the same pet can go back on sale one day in
  the game later (20 minutes of play).

## Cloud save: the same game on all your devices

Your whole saved game can live on the server too, so a phone and a laptop signed in as the same player play one game.

- **Signing a device in.** Make a **transfer code** on a device that has your game (Settings → Game → Transfer Code) and type
  it on the new one. It carries the save and your player name, and says which cloud revision that save is, so the new
  device starts in step. After that, no more codes: the devices sync by themselves.
- **On / off.** Settings → Game → Online → **Same Game on All Your Devices**. On by default once you have a player name (there
  is nobody to sync as without one). Off: this device keeps its own game and sends or fetches nothing; switched back
  on, it is treated like a device that played offline (see below).
- **When it syncs.** The game checks the cloud copy when it starts, when you come back to it, and at every check-in
  (each minute). It uploads your save about 10 seconds after you do something (feed, buy, move a pet, …), at each
  check-in while you have changes, when gifts, sales or trades change your tanks, and when the app goes to the
  background or closes. Failures are silent and retried at the next check-in; offline play works as always.
- **Which game wins.** The server keeps one copy per player with a revision number. Each upload says which revision
  it was made from, and the server refuses it (409) if another device uploaded since: one device never silently
  overwrites another. When the cloud copy is newer than the one this device last synced:
  - if this device has nothing of its own since then (you didn't do anything here, and it didn't start from a game it
    played offline), it **loads the newer game** (the page reloads onto it and says "Picked up your game from …").
    Not while the tank is a wallpaper or floats in its own window, which a reload would end: then it waits until
    you leave that mode;
  - otherwise **it asks**: "Which Game Do You Want?", with each game's money, pets, tanks and when it was played.
    **Use This Device** uploads this game over the other one; **Use the Other Device** loads that one here. Either
    way the one you pick becomes your game everywhere; the other device follows at its next check. **Decide Later**
    keeps playing here but uploads nothing until you choose (Settings → Game → Online → **Choose a Game** asks again).
  - There is no merging: you always get one whole game, so money and pets can't be doubled. A game the other device
    saved with a newer version than this one can't be loaded here; the question then says to update first.
  - A device that has never synced and already has a game asks the first time too; a device with no game at all just
    takes the cloud one.
- **Gifts, sales and trades stay right.** Every step of an offer is recorded in the save it was applied to (`mpDone`).
  After a device switches to another copy (either answer, or loading a newer game), it asks the server for the
  finished offers of the last 30 days again (`/api/offers?all=1`) and applies the steps that copy hasn't seen: a pet
  sold, given or traded away on one device leaves the kept game too and its money or traded pet arrives, and a pet
  received on the other device isn't lost. The same check stops a pet "at the post office" from being brought home by
  mistake when another device of yours already settled its offer. As a last guard the server refuses to send a pet in
  a new offer if the same pet already left in an accepted one (a device that hasn't caught up yet).
- **What isn't synced.** Sound, music, graphics, haptics, reduce motion, camera and left-handed controls and the server address
  are per device (separate `localStorage` keys), as are the player sign-in and the sync bookkeeping
  (`vivaria.cloud`: this device's revision, a fingerprint of the save at that revision, a random device id, the
  on/off choice). Hidden tanks are in the cloud save (only you can read it) but still never in the copy friends see.
- **Limits.** Saves up to 1 MB (the transfer code's limit); a bigger one isn't synced and Settings says so.

## How it works

| Part | Where |
| --- | --- |
| Server: names, tank copies, offers | `server/index.ts` (routes), `server/db.ts` (Postgres tables) |
| Game side: sign-up, check-ins, uploads, offers | `src/net/multiplayer.ts`, `src/net/api.ts` |
| Cloud save: revisions, uploads, asking which game to keep | `src/net/cloud.ts`; the question and reload in `src/main.ts`, the Settings row in `src/menus/settings.tsx` |
| UI: name prompt, Friends sheet (friends and offers tabs), visit bar, pet pickers | `src/ui/players.ts`; the pages of the Friends sheet in `src/menus/friends.tsx` |
| Visits (showing their tank, going home) | `src/main.ts` (multiplayer section) |
| The Market: selling steps, buying, the lock | `src/net/market.ts`, `src/systems/listed.ts`; its screens in `src/ui/market.ts` and `src/menus/market.tsx` |
| Moving pets in and out of your tanks, and money | `src/game/mpHost.ts` |

- **Identity.** Signing up returns an id and a secret token, kept in `localStorage` (`vivaria.player`, separate
  from the save, so Start over and Load backup keep your name). The server stores only a hash of the token. If the
  server no longer knows you (its database was reset), the game signs up again under the same name.
- **Check-ins.** Every minute while the game is open it asks the server for its offers (this is also the "online"
  heartbeat). Every 3 minutes, and when the app goes to the background, it uploads a copy of all its tanks if they
  changed. Others see that copy, so a visit shows your tanks as they were a few minutes ago.
- **Moving pets safely.** The save is the truth for your pets, so moving one is done in steps that each game applies
  to its own save exactly once. The steps are keyed by the offer's id and remembered in the save (`mpDone`):
  `sent:<id>` (your offered pet leaves), `done:<id>` (a traded pet or a sale's money arrives, or a declined /
  withdrawn / expired pet comes back), `paid:<id>` (you tapped Buy: the price left your money, with
  `cost:<id>:<cents>` noting it) and `got:<id>` (an accepted pet arrives; for a trade the pet they asked for leaves,
  for a sale the price is paid unless `paid` already did). If Buy gets a clear "no" the money comes back at once; if
  it gets no answer at all, the sale may still have gone through, so the money stays set aside and a list of offers
  fetched after that decides: accepted there, the pet arrives; still waiting there, Buy is sent again (the server
  answers a repeat the same way, so a request that was only slow can't be refunded and then go through); gone from
  the list (withdrawn, declined, expired) or a clear "no" to the repeat, the money comes back. `gone:<id>` marks an offered pet that had already left the save some
  other way (it died, or this copy of the game never had it): nothing waits at the post office for it, and a declined
  offer doesn't bring it back. `try:<id>` notes a send the pet hasn't left for yet: if its answer never came, trying the
  same again uses the same id, and if the pet has left another way by the time the offer turns up (sold to the Shop, sent
  to someone else), the game withdraws that offer by itself. `hold:<id>:<pet>:<species>` goes with it: while the server's
  answer is missing, a friend may be getting that pet, so it **can't be sold to the Shop or traded away**, online or
  offline (its profile says so). The hold ends when the pet leaves, on a clear "no", or when a check at least two minutes
  after the send doesn't list the offer. Then the game
  **settles** the offer so the server stops reporting it. A reply that gets lost or a reload in between can't
  duplicate or lose a pet: the step is simply applied at the next check-in. Offer ids are made by the game, so a
  retried send can't send twice. Pets waiting at the post office are also copied into the save (`mpOut`): if the
  server stops listing such an offer (its database was reset), the pet comes home two minutes after it was sent.
- **The Market** works in the same way, with its own steps in `mpDone`. `list:<id>:<pet>:<species>` is written before the
  server is asked, and is what locks the pet; `sold:<id>` takes the pet out and pays for it, once; `relist:…` notes when it
  may go on sale again. A buyer's `buy:<id>:<cents>` sets the money aside before asking, and `got:<id>` brings the pet in, or the
  money goes back on a clear "no". When an answer is missing nothing is guessed. A seller's game takes a listing back that
  the server doesn't report; the server then remembers it as canceled even if it never arrived, so a late request can't open
  it, or answers that it was sold. A buyer's game sends Buy again, and the server gives the same buyer the same answer. The
  server handles one request at a time for each player's pets, so a pet can't be on sale and in an offer at once. If its database is
  lost, the pets on sale are free again.
- **Old offers are removed.** The server deletes a finished offer (accepted, declined, canceled or expired) 30 days
  after it was decided, but only once both games have applied it (`purgeOffers` in `server/db.ts`, run when the server
  starts and daily after that). An offer a game hasn't picked up yet stays however long it takes, so its pet and money
  still arrive. For an accepted one, the pet's id, species and seed are kept in `gone_pets`, so a device that never
  caught up still can't send that pet again.
- **Visits** reuse the tank switcher: your game is saved and set aside (`visit.home`), the flat tank fields are
  filled with a cleaned copy of their tank (`visitTank` in `save.ts`, the same sanitizing as a loaded save) and the
  scene is rebuilt. While visiting, the simulation, money and tools are off, and `save()` writes your waiting game,
  not the visited tank (so a reload mid-visit comes back to your own tank). Going home puts your game back and
  rebuilds the scene.

### API

All JSON. Calls marked 🔑 need `Authorization: Bearer <token>`.

| Method | Path | |
| --- | --- | --- |
| GET | `/api/health` | the server and database are up |
| POST | `/api/register` | `{ name }` → `{ id, name, token }` (409 if the name is taken) |
| GET / PUT 🔑 | `/api/me` | who you are / `{ name }` to rename |
| PUT 🔑 | `/api/me/tanks` | `{ tanks: TankSave[] }`, up to 10 tanks and 600 kB |
| GET 🔑 | `/api/friends` | `{ friends, addedYou }`: your friends (each with `addedYou`: whether they added you back; one who hasn't comes as `{ id, name, addedYou: false }` only, without tank and pet counts or when they were online, and after the others), and players who added you that you haven't added back |
| POST 🔑 | `/api/friends` | `{ name }` → the friend, with `addedYou` (only `{ id, name, addedYou: false }` until they add you back; 404 if nobody has that name) |
| DELETE 🔑 | `/api/friends/:id` | remove a friend |
| GET 🔑 | `/api/players/:id` | one player's tanks and picture (only for players they added; 403 otherwise) |
| GET 🔑 | `/api/offers?sales=1` | your open offers and finished ones your game hasn't settled, plus `addedYou` (how many added you). Without `sales=1` (a game from before sales) sales sent to you are left out. `&all=1` also lists your finished offers of the last 30 days, settled or not (up to 200; each says `settled` for your side), for a cloud-save catch-up |
| GET 🔑 | `/api/save?have=<rev>` | your cloud save: `{ rev, updatedAt, device, deviceLabel, data }`, without `data` when your game already has that `rev`; `{ rev: 0 }` when there is none. Only your own token reads it (120 a minute) |
| PUT 🔑 | `/api/save` | `{ base, data, device, label }`: the whole save (up to 1 MB) made from revision `base` (0 = none yet) → `{ rev, updatedAt, … }`. 409 with the newer revision's details if the cloud moved on since `base` (30 a minute) |
| POST | `/api/transfer` · `/api/transfer/claim` | park a save and player under a one-time 6-character code (15 minutes) · fetch it once |
| POST 🔑 | `/api/offers` | `{ id, to, kind: "gift" \| "sale" \| "trade", pet, wantId?, price? }` (`to` must have added you; `price` in cents) |
| POST 🔑 | `/api/offers/:id/accept` | recipient, `{ sales: true }`; a trade also sends `pet`, the pet they asked for |
| POST 🔑 | `/api/gifts/:id/done` | your game added an [admin gift](#admin-page) to its save; the page then shows it as Delivered |
| GET 🔑 | `/api/market?sort=new\|low\|high&species=…&from=…` | other players' pets on sale, 24 at a time |
| POST 🔑 | `/api/market` | `{ id, pet, price }`: puts a pet on sale (`price` in cents). Your own listings come with `/api/offers?market=1`; a game that doesn't ask gets none |
| POST 🔑 | `/api/market/:id/buy` · `/cancel` · `/settle` | buys it (the same buyer may ask again) · the seller takes it off · your game applied the outcome |
| POST 🔑 | `/api/offers/:id/decline` · `/cancel` · `/settle` | recipient says no · sender takes it back · your game applied the outcome |

## Admin page

The server also serves an admin page at **/admin** (the game's Netlify site passes `/admin` through to it, so it opens on
the game's own address, and on other hosts an `admin.html` the build adds (`scripts/build.ts`) leads on to it; the game's service worker lets `/admin` through to the network, so an outage shows the real error instead of the cached game). It is for giving players money, food and care supplies, plants, decor, gear (tank upgrades
too) and pets, and for making a player a transfer code. Sign in with the user and password in `ADMIN_USER` / `ADMIN_PASS` on the server (Render: the service's
Environment settings); the defaults are in `admin/index.ts`, so set your own on a public server. A sign-in lasts 12 hours (or until the server restarts), and after 8 tries in a minute
it has to wait.

- **The list:** search by name, or show **All**, **Online** or **Offline** players. A player's page shows their money, supplies and tanks, and every gift as **Waiting** or **Delivered**.
- **What can be given:** **Money** (or taken away), **Food & Care** (a number below 0 takes that many away), **Items** (up to 50 plants or decor at a time, or one piece of gear) and
  **Pets** (up to 30 at a time, in a look you pick or a random one, with a name if you like, grown or as babies).

- **Who gets gifts:** anyone. A player who is online (their game checked in within the last 3 minutes; it does so every minute while
  open) gets it within about a minute, one who is offline when they next open the game. Until then it can be taken back. The list shows every player, those online first and then the ones seen last (200 at most; a search finds the rest), and refreshes every 20 seconds. The money, supplies and tanks
  shown come from the player's cloud save, so they update when their game syncs; players without cloud sync can still
  get gifts.
- **How a gift arrives:** it waits on the server (table `admin_gifts`) until the player's game collects it with its
  friends' offers, about once a minute. The game adds it to the running game the way a friend's gift arrives, shows
  "A gift for you: …", records it once in the save (`gift:<id>` in `mpDone`, so it is never added twice) and tells the
  server (`/api/gifts/:id/done`). The save is never replaced, so the player is never asked which game to keep. A game from
  before admin gifts leaves it waiting.
- **Where things go:** pets go into the tank on screen if it suits them (big enough, right water), else into one that does.
  Plants and decor go into the tank you pick (decor can go into the storage instead). Gear is fitted to the tank you pick,
  with the gear it needs (Filter Lv 3 brings Lv 1 and 2). Tank upgrades only make a tank bigger.
- **Transfer codes:** **Make Code** on a player's page gives a one-time code (15 minutes) that signs a device in as that
  player with their cloud save, for someone who lost or can't open their old device. It works for offline players too:
  search by name to find them. The player needs a cloud save. The new device gets its own sign-in (table
  `device_tokens`), so their other devices stay signed in. A code is full access to that player's game, so give it only to them.
- **Removing it:** delete `admin/`; the server runs without it. The lines marked "admin page" in `server/index.ts`,
  `src/net/multiplayer.ts` and `src/game/mpHost.ts`, the `/admin` redirects in `netlify.toml`, the admin lines in `Dockerfile` and
  `.dockerignore`, and `drop table admin_gifts` are listed in `admin/README.md`.
- **Locally:** `DATABASE_URL=postgres://… bun server/index.ts`, then open `http://localhost:8787/admin`.

## Hosting the server on Render

The server is the API plus the [admin page](#admin-page) (the game itself stays on Netlify) and is plain Bun with Bun's built-in Postgres client, so
it needs no npm packages of its own (only the admin page does: the game's catalog imports `three`, so the image installs it). Its Docker image holds `server/`, `admin/` and the game's `src/config` (the admin page reads the game's catalog), plus `package.json` and `bun.lock`; `.dockerignore` lets in nothing else.

1. Push the repository to GitHub, then in Render: **New → Blueprint**, pick the repository. `render.yaml` creates
   the web service `splashscreen` (Docker, from `Dockerfile`) and the Postgres database `splashscreen-db`, and
   wires `DATABASE_URL`. The tables are created on the first start (and new ones, such as `saves` for the cloud
   save, on the first start after an update: redeploy the server when it changes). Check it:
   `https://splashscreen-5tu0.onrender.com/api/health` answers `{"ok":true,…}`.
2. Netlify needs nothing: `netlify.toml` sets `MP_SERVER_URL` = `https://splashscreen-5tu0.onrender.com`, and the
   build bakes that address into the game. If the server ever moves to another address, change it there and redeploy. Without `MP_SERVER_URL` the game plays offline only: no name prompt
   and no Friends button.
3. Optionally set `ALLOWED_ORIGINS` on the Render service to your Netlify address (e.g. `https://your-site.netlify.app`;
   comma-separated for several) instead of `*`, so only your game's pages can call the API from a browser.
4. `CLIENT_IP_HEADER` (set in `render.yaml` to `cf-connecting-ip,true-client-ip`) tells the server which headers
   carry the caller's address for its rate limits. Render sits behind Cloudflare, which writes those headers itself.
   Don't use the first entry of `X-Forwarded-For`: callers can put anything there. Leave it unset when the server
   faces the internet directly, and it uses the connection's own address. A service created before this setting
   existed picks it up at the next Blueprint sync (or add it under Environment).

GitHub Pages needs nothing either: `.github/workflows/deploy.yml` builds with the same address (a repository variable
`MP_SERVER_URL` replaces it). Both copies of the game share one server, so players on Netlify and on GitHub Pages
see each other. They are separate sites, though: each keeps its own save and player name in the browser, so playing
on both makes two players. If you set `ALLOWED_ORIGINS` on Render, list both, e.g.
`https://your-site.netlify.app,https://you.github.io`.

Render's free plan puts the service to sleep after 15 minutes without visitors; the first call then takes up to a
minute while it wakes, and the game waits for it. Free Render Postgres databases expire after a while (see Render's
current limits): when that happens, players sign up again automatically and upload their tanks again, but open
offers are gone. Pets that were waiting at the post office aren't lost: their sender's game keeps a copy and brings
them home a couple of minutes later.

### Running it locally

```bash
# a Postgres database, e.g. with Docker:
docker run -d --name splash-db -e POSTGRES_PASSWORD=splash -p 5432:5432 postgres:16
DATABASE_URL=postgres://postgres:splash@localhost:5432/postgres bun run server   # → http://localhost:8787
```

The dev server (`bun run dev`) has no API of its own: open it with `?server=http://localhost:8787` once (it's
remembered on that device; `?server=` alone forgets it). The dev server takes any address this way. A production
build (Netlify, GitHub Pages) only takes a server on the same computer (`localhost`, `127.x.x.x`, `[::1]`), because
the game sends its server the player's sign-in token and saved game: a link with `?server=` pointing anywhere else
would hand both to that site. Point a production build at another server with `MP_SERVER_URL` at build time.
