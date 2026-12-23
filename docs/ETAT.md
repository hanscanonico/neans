# Where things stand

Read this first when picking the project up again. `PLAN.md` says what the site is for and its rules.

## State (23 December 2026)
Open at neans.vantage-ledger.com since 23 December 2026, 13:24. The site stands alone: it is not linked from any collection, on purpose.

## How it fits together
- `monde/genere.mjs` writes the whole history once: `monde.json.gz`, about 53,000 people. Same code, same seed, same file.
- `serveur/serveur.mjs <port> <file>` keeps it in memory. `Monde.suite(day, minute)` plays the current day event by event.
- With `ETAT` set, each morning's state is written there (`ville-<date>.json.gz`) before the day is played. A restart loads the newest one and replays the day, which gives the same day again. If the newest cannot be read, the one before is used; if none can, the server stops and writes nothing (`outils/reprise.mjs` tests all of this).
- On the very first start with `ETAT`, a 256-bit secret is drawn and kept beside the states, in the file `secret`. Every draw from then on goes through a key made from it for that day (HMAC-SHA256), so nobody can compute the future from the public code. Without `ETAT` there is no secret, and tests stay repeatable. **Losing the file `secret` changes the future; showing it gives the future away.**
- **The history on the server is no longer the one the code would make.** Once open, never delete the state folder, and never regenerate the town: people would change under the visitors. A change to `monde/` or `partage/` also changes how the current day is replayed, so `hote/jour` holds such a version back until just after midnight.
- **People brought by visitors** (`serveur/arrivees.mjs`, form in `serveur/habiter.mjs`): each one is a line in `arrivees.jsonl`, written to disk before the town moves, and replayed at its minute if the day is played again (`Monde.venues`, `accueillir`). At most twelve a day and one per address; each replaces an ordinary arrival, so the town does not grow. **Keep `arrivees.jsonl` with the states and the secret.**
- **What somebody did yesterday** (`serveur/journees.mjs`) is read from the same daily schedule as the model (`journee` and `decor` in `partage/quotidien.mjs`), for everybody, so two people in the same bar were really there together.
- **Possible futures**: `serveur/avenir.mjs` is a separate program that gets the state, drops deaths already decided, draws a throw-away key and runs to 2096. `serveur/avenirs.mjs` starts it: three whole towns after midnight, and three lives at once for somebody who has just moved in. Results live in memory only. On the server a whole future takes about 8 seconds and up to 900 MB.
- When the server is late (power cut), it catches up a day at a time without writing, then writes the current morning. Thirteen months take a few seconds.
- One visitor cannot slow the others: heavy pages cost tokens per address (`trop` in `serveur/serveur.mjs`), and too many at once get a 429 page. The map asks again by itself.
- Files are asked for under `/v/<hash of public and partage>/…` and kept a year by browsers. Plain addresses work too.

## Hosting
`hote/installe` once per machine, then a timer runs `hote/jour` every two minutes: it follows `main` and restarts the container. The first start computes the town on the spot. The address goes through the Cloudflare tunnel of the repository `hanscanonico/websites` (`server/tunnel.yml`), whose network the container joins as `neans`.
Local check on the machine: `curl http://127.0.0.1:8150/api/sante`.

## Checks
README lists them. CI computes the town up to the current day and runs `coherence`, `adresses`, `reprise` and `pages`. `essaie.mjs` needs a browser and is run by hand, in Chromium and WebKit (`BROWSER=webkit`), four times each: `grand`, `petit`, `clavier`, and `habiter` (this last one really moves somebody in, so it refuses to run on anything but localhost).

## Decisions worth remembering
- Nobody real: the most common names of the area, drawn at random. Never add a real family.
- No suicides, crimes, family violence; persecutions, deportation and executions of the Occupation are not simulated. The page says so. Origins and trades never change how somebody is drawn.
- Pages of people and houses are not offered to search engines.
- Flood dates since 1840 come from official inventories (`CRUES` in `partage/temps.mjs`); 1711 and 1740 too, 1770 and 1802 are invented. Check a date before adding one.
- Sound is synthesised in the browser (`public/moteur/son.js`), nothing is recorded. What rings, and when, comes from the registers (`serveur/cloches.mjs`); captions say it in words (`public/interface/oreille.js`).
- Weak or software graphics: a still picture and a button (`plat()` in `public/app.js`), slower quality levels in `public/moteur/scene.js`.

## Ideas not done
- Friends and quarrels that last: today people meet, but nothing comes of it except couples.
- A letter from the town: the news of the people one follows, by mail or feed.
- A page per trade or per shop.
