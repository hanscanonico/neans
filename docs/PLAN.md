# Néans: design of record

"Néans (Doubs), 2 9xx habitants. Aucun n'existe."
A French town of about 2,900 people that does not exist: simulated person by person from 1674 to today, and living on in real time on a server.
The site is in French. It stands alone: its own address, no link to any collection.

The name: -ans is the ending of Franche-Comté towns (Ornans), and Néans sounds like "néant", nothing. Clerks wrote "Néant" when there was nothing to record.
People: les Néantais. River: la Vernoue (made up). Church: Saint-Vernier, patron of the winegrowers there.

## What a visitor does
1. Sees the town now: a scale model (plan-relief / model railway look) with the real hour, the real weather of 47.03 N 6.27 E, lit windows, people walking.
2. Slides the year from 1674 to today: houses appear and go, fire of the rue Basse, flood of 1910, railway, factory, housing estates.
3. Opens a house: everybody who ever lived there. Opens a person: profile, life in prose, where they are at this minute, family tree over ten generations with inherited noses, acts in the hand and words of their time.
4. Reads the town's newspaper of today (and of a hundred years ago), made of what really happened in the simulation.
5. Moves somebody in (a face, a name, an empty home, a trade; a few people a day) and comes back: what happened to them, what they did yesterday, who was there.
6. Reads three possible lives of anybody alive, and three possible towns of 2096.

## Rules
- Same seed, same town. History up to the opening is generated once and kept as data; from then on each morning's state is kept, and a log of the people brought by visitors.
- Visitors choose from lists. No free text is ever stored or shown, and nothing about the visitor is written down.
- No language model, nothing invented at display time: every page is a function of the data. Every number a page claims is counted.
- Demography follows sources (mortality, fertility, age at marriage, first names by year, literacy, war losses). A page says which.
- Real wars, laws, epidemics, weather. Invented people only. No real family, no real person of the region.
- Must not pass for an official site: the first line says that nobody here exists; no state logo, no state typeface.

## Parts
- `monde/` makes the history (Node, no dependencies): graine (random numbers by key), temps (calendars, Easter, republican dates), lieux (terrain, river, streets, parcels), demo (rates), noms, metiers, histoire (the loop), verifie (checks against sources), ecrit (files).
- `serveur/` holds the town in memory, writes the pages as HTML, moves the day forward, keeps the log.
- `public/` the model (WebGL 2, own engine), styles, fonts.
- `partage/` code used on both sides: what somebody does at a given minute, streets and ways.

## Look
- The model is the page. Around it French roadside enamel: the town sign (white, red border, black capitals), direction signs for the menu, blue street plates for addresses, brown heritage signs for the archives.
- People are black silhouettes in profile, as in the 18th century; the profile is inherited gene by gene.
- Documents look like their time: parish register, civil register with republican dates, printed form, typewriter, computer print.
