# Critter Cards

Pick one of five critter cards, then battle the other trainers. Tap a move and
your critter jumps out of its card to use its special powers.

A touch-native 3D web game for a child on an iPad. TypeScript + Three.js +
Vite, built to one self-contained `index.html` and published by the gallery in
the repo root.

## How it plays

1. **Pick your beast.** Five cards, each a different kind of beast. Tap one
   to look at it, then tap **I pick …!**
2. **Battle.** Each trainer's card floats up off the grass, shakes and glows,
   and their critter pops out of it. Then yours does.
3. **Tap a move.** Every critter has three:
   - a **bump** (a bite, a slash, a smash) — it charges the other beast;
   - its **special move** — thrown from where it stands;
   - its **super move** (⭐) — greyed out until it has charged up over two
     turns, then it glows. Bigger, more of everything, and the screen shakes.
4. When a beast runs out of **puff** it is knocked out: it spins back into its
   card, and the card turns face down.
5. Beat all four other trainers to be **Champion** 🏆.

Losing is gentle: your beast is knocked out and you fight that battle again. The other trainers hit softer than you do, so a child tapping anything
at all wins most battles.

| Beast     | Kind     | What it is                          | Special      | Super           |
| --------- | -------- | ----------------------------------- | ------------ | --------------- |
| Blazefang | 🔥 Fire  | a horned wolf with a burning mane   | Fire Blast   | Inferno         |
| Tidejaw   | 💧 Water | a shark that walks on land          | Water Cannon | Tsunami         |
| Thornclaw | 🍃 Leaf  | a thorn-covered jungle giant        | Thorn Storm  | Jungle Fury     |
| Voltsting | ⚡ Spark | a scorpion with a lightning tail    | Thunderbolt  | Lightning Storm |
| Rockjaw   | 🪨 Rock  | a rock golem with lava in its chest | Boulder Drop | Earthquake      |

The beasts are meant to look fearsome — glowing slit eyes under a scowl, fangs,
claws, horns and spikes — and to hit hard: every hit shakes the screen and
blasts a shockwave across the floor, and a bump rips red claw marks across the
other beast. Nothing is gory, and losing is still gentle.

## A thousand cards

There are **1,000 cards**, numbered #1 to #1000, each with its own name, look,
colours, moves, size, home and rarity — ★ Common, ★★ Rare, ★★★ Epic, ★★★★
Legendary, and one ✦✦✦✦✦ Mythic: #1000, the Darkness King.

Five beasts are drawn by hand (`src/critters.ts`); `src/dex.ts` makes the other
328 species from one seed, the same way every time: one of **twelve body
plans** — the starters' wolf, shark, giant, scorpion and golem, and a dragon,
hooded serpent, raptor, spider, fortress tortoise, ape and walking squid
(`src/bodies.ts`) — a kind, colours from that kind, a stretch of the shape, a
**pattern** (plain, stripes, spots or a dark saddle), a few extra parts —
horns, back spikes, bat wings, a crown, armour, a gem, a third eye, tusks — a
name made of two halves (Pyrotooth, Smokedrake, Cinderwidow), three moves and
some facts.
Three forms each makes 999 cards, and the Darkness King makes 1,000. Card art
is drawn the first time a card is wanted, and the latest 90 are kept.

**Home** has six things to do:

- **👹 Boss Battles** — thirteen bosses, one after another: a giant Mega beast
  of each of the twelve kinds, each on a different body plan (from the Lord of
  Flames to the Shadow Lord), and last the Darkness King, Ruler of the
  Darkness. A boss arrives with a
  warning, a storm of lightning and the ground shaking, and climbs out of a
  huge hole; it is half as big again as a beast (never so tall its head leaves
  the screen) and has a long puff bar. At half puff it is **enraged** — it
  glows red, hits harder and uses its super move more. Beating one wins its
  card, 3 packs and 5 Critter Balls, and opens the next; the Darkness King's is
  card #1000. A boss win counts toward evolving. Numbers are `BOSS` in
  `src/config.ts`.
- **⚔️ Fight Trainers** — the four fights. Each win gives a booster pack and 2
  Critter Balls; beating all four gives 3 more packs and a 📦 booster box.
  Bosses are hard on purpose: it takes a Mega beast, and an enraged boss
  sometimes attacks twice in one turn. Win **3 boss battles in a row** for a
  **📦 booster box** — 8 booster packs and 5 bonus cards, the first Legendary or
  better and one of them futuristic (`BOX` in `src/config.ts`). Losing a boss
  battle starts the streak again. The streak shows as flames on the home screen's
  Boss Battles button and on the boss screen, and a box won gets a screen of
  its own, so it can't be missed.
- **👫 2 Players** — two people on one iPad. Each picks a beast from the
  cards on it, a coin toss says who goes first, and they take turns tapping
  their moves; a bubble over the moves says whose turn it is, blue for
  Player 1 and red for Player 2. The winner gets a trophy, and **Rematch!**
  keeps the same beasts. Nothing is counted toward evolving, and nothing is
  won or lost from the book.
- **🌃 Hunt Wild Beasts** — a wild beast climbs out of a dark hole in the
  roof. Fight it, and throw a **Critter Ball** 🔮 (dark metal with a glowing
  ring) to catch it: the weaker it is, the better the chance it stays in. One
  worn right out can't escape at all. You start with 10 balls.
- **🎁 Open Packs** — tear one open and flip its five cards one at a time. The
  last card is the lucky one, never a Common. You start with 3 packs.
- **Opening packs and boxes.** The thousand cards come in **three sets**,
  each with its own pack and box design — its colours, foil stripes, rays
  and its set's beast on the front (`SETS` in `src/dex.ts`, art in
  `src/cards.ts`): **Darkness City** (#1–333), **Storm Rising** (#334–666) and
  **Mega Mayhem** (#667–1000, with the Darkness King on its pack). Pick a set,
  then **slide a finger across the top** of the pack — or the box's lid — to
  tear it open: the strip peels off as you slide, and rips away once you've
  slid far enough. A pack's cards all come from its set.
- **⭐ Promo cards** — twelve special beasts (Golden, Galaxy, Crystal,
  Rainbow…) that never come in a pack. Every booster box has one, revealed on
  its own in a spotlight of turning gold rays before the box's bonus cards.
  They are numbered #P1–#P12 and have a gold edge and a PROMO star.
- **📖 My Cards** — the book of all 1,000, twenty to a page, with "?" for the
  ones still to find. Tap a card for everything about it, and to fight with it.

The odds, prizes and catch chances are `PACKS` and `HUNT` in
`src/config.ts`.

## Hunting: walking in the land 🌲

Hunting is a walk (`explore.ts`, `EXPLORE` in `src/config.ts`): out in a sunny
field or a dark land, with the stick, a map in the corner showing you, the
wild beasts and the villages. Walk into a wild beast and the fight starts;
afterwards it is gone and another turns up somewhere else. Your team leader walks with you as your pet (`PET`), hopping along behind and
looking about when you stop. Walk into a village
and, the first time, the villagers give you a present; they also sell things
for your bag, and Critter Balls, for points.

## The bag 🎒

Items (`ITEMS` and `ITEM`) are used in a fight instead of a move, from the bag
button beside the moves: a Potion gives back HP (not offered at full HP), a
Power Berry makes your next hits stronger, and a Shield Leaf softens the next
hits on you. Not in two-player fights.

## 2 Players 👫

The 2 Players button opens a menu (`together` in `main.ts`): team up against
the four trainers or a boss, fight each other, or open packs taking turns.
Teamed up, Player 1 brings their team leader and Player 2 picks any card; both
beasts stand on your side (`TEAMUP` in `src/config.ts`, `teamUp` in
`battle.ts`, Player 2's on the `ally` side with its own panel and trainer).
Player 1 then Player 2 choose a move, then the foe — given more HP, since it is
two against one — hits one of them; you lose only when both are out. Prizes go
to the one collection on the iPad, just as a normal fight's do.

## Sending packs to friends 📨

A pack holds 10 cards (`PACKS.cards`). Packs can be sent to a friend from Open
Packs (`gift.ts`, `GIFT`): there is no server, so the packs leave your game
and become an 8-letter code (XXXX-XXXX), shared as a link or typed in under "I
got a gift code". A code carries how many packs it holds and a check, so a
mistyped or made-up code is turned away; each game remembers the codes it has
opened (`redeemed` in the save), so a code opens once per device — the same
code on two different devices would open on both, which for a family game is
fine. A link with `?gift=CODE` opens the gift as the game starts.

## Points and the shop 🛒

Beating a trainer wins points (`POINTS` in `src/config.ts`), beating all four
wins more, and a boss more still. The Shop on the home screen spends them on
booster packs, booster boxes, and holographic cards — which are found nowhere
else.

## Holographic cards 🌈

A holo card is any card in rainbow foil (its number plus 50000; `holofy` in
`dex.ts`), stronger than a shiny, with foil that shimmers on its live card.
Buying one plays its film (`holo.ts`): you go into the card, and find a moment
of a fight frozen in time in the beast's own place — it in mid-leap, its blast
hanging in the air, a Mega it beats or a boss knocked back — while the camera
drifts round it. Everything in the film comes from the card's number, so every
holo card's film is different and always its own. Its details have a button to
watch it again.

## Epic battles ⚡

A fight with a rare beast in it — Super Rare or better, futuristic, promo or
shiny, on either side or anywhere on your team — is an Epic Battle (`EPIC` in
`src/config.ts`): the storm breaks, a gold EPIC BATTLE sign comes up, lightning
lands beside each rare beast as it comes out, and rare beasts sparkle gold all
fight long. Bosses keep their own arrival.

## Health and attack

Every card shows its ❤️ HP and ⚔️ ATK, from `statsOf` in `dex.ts` — the same
numbers the battle uses: HP is the puff it starts with, and ATK scales every
hit it lands (100 is a plain first form).

## Shiny cards ✨

Any card can turn up shiny (`SHINY` in `src/config.ts`): the same beast with
its colours turned round the colour wheel, a pearly rainbow card edge covered
in twinkles, a SHINY tag, a little more HP and ATK, and sparkles round it in
battle. A shiny card's number is its plain one's plus 30000. They come in packs
(more often as the lucky card), on the hunt, as one of a box's bonus cards and
as the first card of a God pack, and they stay shiny when they evolve.

## Your team 👥

You fight with a team of up to six (`TEAM` in `src/config.ts`, `team.ts`).
The leader goes out first; when a beast is knocked out the next comes out of
its card in its place, and you lose only when all of them are. Trainers and
bosses still bring one beast each, so a full team makes fights much easier —
which is what it was asked for. Empty places are filled with your strongest
cards whenever you come back to the home screen, so a team is never short;
open a card in My Cards to put it on the team (swapping out the last one) or
make it leader. Two-player fights are one beast each. The panel shows a dot
per team member, hollow once knocked out.

## Opening a pack

The cards come out in a pile, the first on top. Each turns over as it comes to
the top; swipe it off to either side to see the next. After the last, all of
them are laid out small, to tap and look at again.

## God packs ✨

A God pack is a pack where every card is a Legendary Mega, the strongest
there is short of the one Mythic, so any of them wins fights; the last is
futuristic too, or now and then the Darkness King himself. About one pack in
twenty is a God pack by luck, every booster box has one among its packs, and
every player is given one as a present (`GOD` in `src/config.ts`). One that is
owed (`godPacks` in the save) shimmers through the rainbow on the packs
screen, and tearing it open brings up a big GOD PACK! before its cards.

## Trainers in the fight

You and the trainer you're fighting stand behind your beasts (`trainers.ts`,
`TRAINER` in `src/config.ts`): you in a red cap, Pip, Juno, Bo and Rex each
their own way, and Player 2 in a two-player fight. A wild beast or a boss has
no trainer. They act out the fight: throw the card down to send their beast
out, point at the other beast when theirs attacks, pump a fist for a super
move, cheer when it lands a hit, grab their head when theirs is hit, and slump
when it is knocked out. Your trainer throws the Critter Balls too.

## Places, live cards, connecting and perspective cards

- **Places.** Every kind has a home painted behind it (`places.ts`): a volcano
  for fire, the seaside for water, a forest, wind turbines, a desert canyon,
  misty peaks, floating crystals, a dojo, a moonlit village, a graveyard, a
  rainbow garden, a harbour. Each comes sunny for a cute first form and stormy
  for an evolved or Mega one, and each card's number seeds where things go, so
  no two cards are quite the same.
- **Live cards.** Your beast on the home screen, and any card opened big, is
  alive: the card is drawn without its beast and the beast stands in its
  window in 3D, breathing, looking about, and every couple of seconds hopping,
  spinning, roaring or lunging. Tap it to make it do one. `ALIVE` in
  `src/config.ts`.
- **Connecting cards 🔗.** Twelve sets of three (`LINKS` in `dex.ts`), one per
  kind: three different beasts whose pictures are thirds of one wide scene,
  so laid side by side they make one picture. A card's details show the whole
  set.
- **Perspective cards 👀.** Eight pairs (`PAIRS`): two beasts in one place. The
  A side has the first in front and the second far off with its back to us;
  the B side is the same place seen from the other side.
- A pack's first card is one of these about one time in four
  (`PACKS.specialChance`).

## Futuristic cards 🤖

Any card can turn up **futuristic**, rarely: 4 in 100 cards in a booster pack,
10 in 100 for the lucky last card, and 6 in 100 wild beasts in a hunt
(`FUTURE` in `src/config.ts`). A futuristic beast is a robot version of the
plain one — Cyber Blazefang — made of polished chrome that reflects the city,
with a glowing visor, an antenna, neon rings round its body and two rocket
boosters always burning. Its special move is a stream of **laser** bolts and
its super move is a **Mega Laser**, in its kind's neon, and it is a little
stronger. Its card is dark metal etched with glowing circuits, a hologram grid
behind the picture, a rainbow holographic edge and sheen, and a FUTURISTIC
banner; it glows and shimmers when it comes out of a pack.

In the save, a futuristic card is kept under its plain number plus 10,000, so
the book can show it in its plain card's place (with a 🤖) and count it apart.
It stays futuristic when it evolves.

## Kinds

Twelve kinds, each with its own special move:

| Kind        | Special move looks like                              |
| ----------- | ---------------------------------------------------- |
| 🔥 Fire     | fireballs                                            |
| 💧 Water    | jets of water                                        |
| 🍃 Leaf     | thorns shot like arrows                              |
| ⚡ Spark    | lightning out of the sky                             |
| 🪨 Rock     | boulders falling                                     |
| 🐲 Dragon   | a stream of purple-and-blue dragon fire              |
| 🔮 Psychic  | glowing pink rings that squeeze the target           |
| 🥊 Fighting | a flurry of glowing fists                            |
| 🌑 Dark     | black spikes bursting out of the ground round it     |
| 👻 Ghost    | see-through glowing spirits drifting in              |
| 🧚 Fairy    | a twirling ribbon of glitter and petals              |
| ⚙️ Steel    | spinning blades of polished chrome, showering sparks |

The attacks are meant to look real (`src/fx.ts`): fire and magic are
hundreds of soft glowing particles that add their light together, so they burn
white where they're thickest and fade to their colour at the edges; smoke and
dust roll up after them; a fireball, a ring or a fist carries a real light
that shines on the floor and on both beasts, and every blast flashes one;
rocks are lumpy boulders with a cracked stone texture and bumps that catch the
light; water and the dark kind's obsidian spikes are glossy and reflect a soft
room of light; and lightning lights up the whole roof.

The picture goes through a **bloom** (`BLOOM` in `src/config.ts`): anything
brighter than white — fire, lightning cores, lasers, magic — spills a haze of
light round itself, the way a camera sees bright things. Water is a real
flowing stream (a shader of deep and pale blue swirling along it, foam racing
with the flow and a bright rim), pouring out of a mouth or rising as a
geyser's column, spraying and splashing where it lands. Lightning forks into
branches, strikes again and again down the same path in a new jagged shape
each time, crawls over its target in little arcs and leaves a scorch mark on
the roof. Psychic power is energy — see-through in the middle and blazing at
its edges, with bands of light rippling across it — in its rings, the
bubble that squeezes a target, and the halo round a black hole.

**Every move does what it is called** (`src/moves.ts` reads the name). Up
close: a bite snaps giant jaws shut, a punch throws a glowing fist, a kick is a
spinning kick, a tail swipe turns a full circle, a stomp or a slam leaps high
and crashes down in a cloud of dust, a sting darts in with a needle, a squeeze
wraps coils round the target, a headbutt or a ram charges flat out and leaves
stars spinning round its head, and an ink splat spits. From a distance: a
meteor falls burning out of the sky; a geyser, a volcano, roots or an
earthquake burst up out of the ground; a tsunami, a flood or a heat wave rolls
across the roof as a wall; a roar, a pulse or a shock wave blasts out in
rings; a whirlpool or a hurricane spins round the target; a black hole sucks
everything in and bursts; a cannon or a beam is one long blazing beam; a fang
is giant jaws; a cloud smothers; a bloom is a giant flower opening; a crush
closes in and squeezes; stars rain down. Anything else is its kind's own
throw. Each comes in its kind's colours and materials.

**They never stand still.** Out of their cards they bounce on their feet like
boxers, sway and rock, and now and then show off — two quick jabs at the air,
a roar, a hop. To attack they wind up first, crouching and leaning back (and
twisting, for a punch), then throw their whole body into it.

**They react to being hit, differently for each kind of hit**
(`reactionOf` in `src/moves.ts`): punched, kicked, rammed or bitten, the head
snaps back and it rocks on its heels; slashed, it twists away; a tail swipe or
a whirlpool spins it round; stomped or hit by a meteor, it squashes flat;
burned, it hops from foot to foot glowing, with flames licking off it; zapped,
it jolts and flickers with sparks; soaked, it shakes itself off like a dog;
psychic power lifts it off the ground, turning, and drops it; the dark makes it
shrink and shudder in black smoke; squeezed, it's squished thin. The big hits
— punches, kicks, rams, slams, bites, meteors, every super move, and a
knockout — go into **slow motion** for a moment (`LIVELY` in
`src/config.ts`).

Who beats whom is `STRONG_AGAINST` in `src/critters.ts`: every kind is strong
against at least one other and weak against at least one other. The five
starters are the first five kinds; generated beasts cycle through all twelve,
and there is a boss for each kind — thirteen bosses with the Darkness King.
A ghost hit leaves its target shivering, pale and chilled.

## Evolution and Mega Evolution

**Cute, then fearsome.** A first form is cute: big shiny anime eyes with
highlights and blush, no fangs or claws, a chubbier build (`parts.cute`, set in
`buildCritter`). Its card's picture is a sunny meadow, and a battle against one
happens in a sunny meadow arena with drifting pollen (`Stage.setMood("calm")`).
Evolved and Mega beasts, futuristic ones and every boss keep their fangs, get a
stormy red card background with ruined towers, and fight in the darkness city.

Every beast has three forms, and **each is a completely different shape**: a
wolf might grow into a raptor and then a dragon, a shark into a squid and then
a sea serpent (`EVOLVED_BODY` in `critters.ts`, two paths per body plan). Megas
always have spikes. Each is bigger, has more puff and hits harder
(`FORM_SCALE`, `FORM_PUFF`, `FORM_HIT` in `src/config.ts`):

| First form | Evolved      | Mega Evolved      |
| ---------- | ------------ | ----------------- |
| Blazefang  | Infernofang  | Mega Infernofang  |
| Tidejaw    | Abyssjaw     | Mega Abyssjaw     |
| Thornclaw  | Thornking    | Mega Thornking    |
| Voltsting  | Stormstinger | Mega Stormstinger |
| Rockjaw    | Magmatitan   | Mega Magmatitan   |

A beast **evolves after its first win** and **Mega Evolves after its third**
(a catch counts as a win),
right there on the roof: it glows, spins faster and faster, and bursts into its
new form with a new name, a new card and full puff. Wins are counted for each
beast and saved, so an evolved beast stays evolved, and the pick screen shows
each one in the form it has reached. The later trainers bring evolved and Mega
beasts too. A Mega beast smoulders, dark sparks rising round it all the time.

Each builder in `src/models.ts` makes all three forms: the evolved form adds
horns, spikes and armour to the first, and the Mega form adds again and changes
colours — blue fire, glowing stripes, a crown, wings, a volcano.

The fights happen in a **darkness world**: a stone arena on the roof of a
skyscraper in a city at night, black towers with windows lit here and there,
neon rings on the floor, rain, low storm clouds, and lightning striking the
towers every few seconds — the whole scene flashes, then the thunder comes.

A special or super move that is strong against the other critter's kind is a
**Super hit!** for half as much again. Who beats whom is `STRONG_AGAINST` in
`src/critters.ts`.

## Running it

```bash
npm --prefix critter-cards run dev
```

## Commands

```bash
npm --prefix critter-cards run dev         # dev server, hot reload
npm --prefix critter-cards run typecheck   # tsc --noEmit
npm --prefix critter-cards run build       # typechecks, then one dist/index.html
```

## Layout

```
src/
  config.ts    every tunable number: spots, camera, timings, puff, damage
  critters.ts  the five starters, forms, rarity, card numbers, who beats whom
  dex.ts       the other 995 cards, made from one seed; packs' and hunts' draws
  menu.ts      home, booster packs, the card book, a card's details
  parts.ts     the kit: painted spheres, cones, limbs, eyes, fangs, claws
  models.ts    the starters' five bodies, extra parts, patterns, toon and outline
  bodies.ts    seven more body plans, and where extras go on each
  cards.ts     card art drawn on a canvas, with a portrait rendered from the model
  places.ts    the 24 scenes behind the beasts on cards: each kind's home, sunny or stormy
  alive.ts     LiveCard: a card with its beast moving on it in 3D
  explore.ts   hunting: walking in a field or a dark land, with villages
  gift.ts      gift codes: packs sent to and from friends
  holo.ts      a holo card's film: a frozen moment of a fight
  team.ts      your team of up to six: who is on it, the leader, filling empty places
  trainers.ts  the trainers who stand behind the beasts in a fight, and their gestures
  stage.ts     renderer, the darkness city and its storm, camera, particles
  battle.ts    one battle as a script: summon, turns, hits, faint
  moves.ts     what each move does, read from its name
  effects.ts   every move's look: fire, water, meteors, beams, jaws, coils…
  fx.ts        glowing particles, smoke, attack lights, rock and leaf textures
  anim.ts      a clock whose waits and tweens are promises
  ui.ts        pick screen, puff panels, moves, popups, result card
  audio.ts     every sound synthesised with Web Audio
  save.ts      cards owned, packs, boxes, balls, fighter, wins, bosses, streak
```

There are no model, texture or sound files. The card art is drawn at start-up,
and the picture on each card is that critter's own 3D model, rendered once by a
small throwaway renderer.

## Verifying a change

In a dev build `window.game` is the live game. Stop its real-time loop and step
it yourself — yielding between frames, because the battle is a chain of
promises and they only move on when the microtask queue gets a turn:

```js
const g = window.game;
g.running = false;
for (let i = 0; i < 120; i++) {
  g.step(1 / 60);
  await new Promise(r => setTimeout(r, 0));
}
```

`g.battle` is the battle in progress; its fighters' `puff` can be set directly
to jump to the end of one.
