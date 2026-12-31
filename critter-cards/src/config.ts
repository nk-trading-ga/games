// Every tunable number in the game, grouped by system.

export const ARENA = {
  /** Where each critter stands. The player's is near the camera, on the left. */
  playerSpot: {x: -2.1, z: 1.3},
  foeSpot: {x: 2.1, z: -1.3},
  /**
   * How far beside its critter a card lies once the critter is out. To the
   * side rather than in front, so the player's card never covers its critter.
   */
  cardBeside: 1.15,
  /** Radius of the grassy platform the battle happens on. */
  radius: 7,
};

export const CAMERA = {
  position: {x: -3.5, y: 2.8, z: 7.6},
  lookAt: {x: 0.3, y: 0.85, z: -0.1},
  /** Vertical field of view on a landscape screen. */
  fov: 38,
  /**
   * The horizontal angle the camera must always see, in degrees. On a tall,
   * narrow phone the vertical fov is widened until this much fits across, so
   * both critters stay on screen. 50° keeps both critters and their cards
   * in on a phone held upright without shrinking them to dots.
   */
  minHorizontalFov: 50,
};

export const CARD = {
  width: 1.0,
  height: 1.4,
  thickness: 0.03,
  /** Pixel size of the art drawn on a card, for the screen and the 3D card. */
  artWidth: 320,
  artHeight: 448,
  /** How high a card floats when its critter comes out. */
  riseHeight: 1.35,
  /** The card's size when it lies beside its critter, as a fraction. */
  restScale: 0.55,
};

export const TIMING = {
  /** Card rising up off the grass and turning to face you. */
  cardRise: 0.7,
  /** The card shaking and glowing before the critter pops out. */
  cardGlow: 0.55,
  /** The critter growing out of the card. */
  popOut: 0.45,
  /** Dropping from the card down onto its spot. */
  drop: 0.35,
  /** A pause between one critter's move and the other's, to take it in. */
  betweenTurns: 0.7,
  /** How long a line in the message banner stays before the action. */
  announce: 0.75,
  /** Shrinking back into the card when it has no puff left. */
  faint: 0.9,
  /** A critter hit: how long it flashes white. */
  hitFlash: 0.28,
};

export const BATTLE = {
  /**
   * The other trainers, in the order you meet them. Each gets a bit more puff,
   * and hits a bit harder, so the last battle is the hardest one. Their hits
   * are scaled down from yours so a child who taps anything at all still wins
   * most battles: a turn of ours is about 16, theirs about 16 × 0.6 ≈ 10 at
   * first, so the first battle takes them ten turns to win and us about four.
   * The later trainers bring evolved and Mega beasts, but by then yours has
   * evolved too (see EVOLVE), and its puff and its hits grow with its form.
   */
  trainers: [
    {name: "Pip", form: 0, puff: 70, hitScale: 0.6},
    {name: "Juno", form: 0, puff: 90, hitScale: 0.65},
    {name: "Bo", form: 1, puff: 125, hitScale: 0.7},
    {name: "Rex", form: 2, puff: 165, hitScale: 0.75},
  ],
  /** Damage of each kind of move, as [lowest, highest]. */
  damage: {
    tackle: [9, 12] as const,
    special: [14, 18] as const,
    superMove: [27, 32] as const,
  },
  /** The bonus when a move's kind is strong against the target's. */
  superHitScale: 1.5,
  /** Turns of your own before your super move is ready. */
  superCharge: 2,
};

export const MOTION = {
  /** How far a tackle runs at the other critter, as a fraction of the gap. */
  tackleReach: 0.72,
  tackleOut: 0.28,
  tackleBack: 0.35,
  /** How far a critter is knocked back by a hit. */
  knockback: 0.55,
  /** Idle breathing: how much it squashes and how fast. */
  breathe: 0.025,
  breatheRate: 2.4,
};

export const EFFECTS = {
  /** Screen shake for a super move, in world units, and how long it lasts. */
  shake: 0.16,
  shakeTime: 0.45,
  /** Seconds a projectile takes to cross from one critter to the other. */
  flight: 0.55,
  /** Gap between one projectile and the next in a volley. */
  stagger: 0.09,
  /** How much bigger everything is in a super move. */
  superScale: 1.6,
};

export const CITY = {
  /**
   * The street, far below. The arena is on the roof of a skyscraper, so the
   * rest of the city's towers rise from down here and only their tops come up
   * round it — which leaves the sky, its clouds and its lightning in view.
   */
  streetLevel: -14,
  /** Buildings stand in a ring between these distances from the middle. */
  innerRadius: 11,
  outerRadius: 36,
  buildings: 72,
  /** How tall a building can be, lowest to highest, from the street. */
  minHeight: 11,
  maxHeight: 24,
  /** Of the windows on a building, how many have a light on. */
  litWindows: 0.45,
};

export const STORM = {
  /** Seconds between flashes of lightning over the city, as [least, most]. */
  gap: [3.5, 8] as const,
  /** How long the whole scene stays lit up by a flash. */
  flash: 0.35,
  /**
   * The thunder comes after the flash, the way it does when the storm is a
   * little way off.
   */
  thunderDelay: 0.5,
  /** Raindrops, and how fast they fall in units a second. */
  drops: 700,
  rainSpeed: 22,
};

/**
 * The three forms of every beast: as it starts, evolved, and Mega Evolved.
 * Each is bigger, has more puff and hits harder than the last.
 */
export const FORM_SCALE = [1, 1.15, 1.32] as const;
export const FORM_PUFF = [100, 130, 170] as const;
export const FORM_HIT = [1, 1.2, 1.45] as const;

export const EVOLVE = {
  /**
   * How many fights a beast has to win to evolve, and to Mega Evolve. Counted
   * for each beast and kept between visits, so one that has evolved stays
   * evolved. Winning the first fight evolves it, the third Mega Evolves it,
   * so a first run through the four trainers shows both.
   */
  winsToEvolve: 1,
  winsToMega: 3,
  /** The evolution: glowing and spinning faster, then the burst. */
  glow: 2.2,
  burst: 0.6,
};

export const DEX = {
  /** Every generated beast comes from this seed: change it, change them all. */
  seed: 2026,
  /**
   * Species, the five starters included. Three cards each, one per form, and
   * one more for the Darkness King: 333 × 3 + 1 = 1000 cards.
   */
  species: 333,
};

/**
 * How often each rarity turns up — Common, Rare, Epic, Legendary, Mythic — as
 * weights. A booster pack has five cards; the last is the lucky one.
 */
export const PACKS = {
  cards: 10,
  odds: [70, 24, 5, 1, 0] as const,
  luckyOdds: [0, 60, 28, 11, 1] as const,
  /** Packs to start with, and what winning a fight earns. */
  start: 3,
  perWin: 1,
  forChampion: 3,
  /**
   * The chance a pack's first card is a connecting or a perspective one (see
   * LINKS and PAIRS in dex.ts) — about one pack in four.
   */
  specialChance: 0.25,
};

export const HUNT = {
  /** Which rarities wild beasts come in. */
  odds: [60, 28, 10, 2, 0] as const,
  /** Critter Balls to start with, and how many a won fight gives. */
  startBalls: 10,
  ballsPerWin: 2,
  /**
   * The chance a ball holds, by rarity, with a beast at full puff. It goes up
   * as its puff goes down, by `weakBonus` at no puff at all; and a beast
   * knocked out can't get away.
   */
  catchChance: [0.5, 0.35, 0.22, 0.12, 0.05] as const,
  weakBonus: 0.5,
  /** Wild beasts hit softer than trainers' do. */
  hitScale: 0.55,
};

export const BOSS = {
  /** How much bigger than a normal beast a boss stands. */
  scale: 1.6,
  /**
   * But never taller than this, in world units: past it the head goes off the
   * top of the screen. A tall boss is grown less than a squat one.
   */
  maxHeight: 3.3,
  /**
   * A boss stands this much further back than a trainer's beast, so all of
   * it — head, horns, crown — fits on screen.
   */
  pushBack: 2.6,
  /**
   * Puff for each boss in turn, the last being the Darkness King, and how
   * hard they hit. Hard on purpose: an evolved beast rarely wins, and it takes
   * a Mega one. Simulated over thousands of fights, a Mega starter beats the
   * first boss about 9 times in 10, the seventh 7 in 10 and the twelfth 4 in
   * 10; the Darkness King needs a rare Mega or a futuristic one, which beat
   * him about 1 time in 4 and 1 in 2. Losing just means fighting again.
   */
  puff: [
    260, 265, 270, 275, 280, 285, 290, 295, 300, 305, 310, 315, 360,
  ] as const,
  hitScale: [
    0.47, 0.472, 0.474, 0.476, 0.478, 0.48, 0.482, 0.484, 0.486, 0.488, 0.49,
    0.492, 0.45,
  ] as const,
  /** Below this much of its puff, a boss is enraged: it glows and hits harder. */
  rageAt: 0.5,
  rageHit: 1.4,
  /** The chance an enraged boss attacks a second time in the same turn. */
  rageTwice: 0.3,
  /** What beating one wins. */
  packs: 3,
  balls: 5,
  /** Seconds between flashes of lightning while a boss is out. */
  stormGap: [0.8, 2] as const,
};

export const LIVELY = {
  /** The boxer's bounce: how high, and how fast. */
  bounce: 0.05,
  bounceRate: 5,
  /** Swaying side to side and rocking forward and back, in radians. */
  sway: 0.06,
  rock: 0.05,
  /** Seconds between showing off — a jab, a roar, a hop — as [least, most]. */
  tauntGap: [3, 6] as const,
  /** Slow motion for a big hit: how slow, and for how long in real seconds. */
  slowScale: 0.22,
  slowTime: 0.55,
};

export const FUTURE = {
  /**
   * A futuristic card's number is its plain card's plus this, so the save
   * keeps them apart without a second list: #12 futuristic is 10012.
   */
  offset: 10000,
  /** How often a card turns up futuristic: in a pack, its lucky card, a hunt. */
  packChance: 0.04,
  luckyChance: 0.1,
  huntChance: 0.06,
  /** A little stronger than the plain one: more puff, harder hits. */
  puff: 15,
  power: 1.15,
};

export const BLOOM = {
  /**
   * How bright, in linear light, something must be before it glows. High,
   * so only the truly bright glows — fire, lightning, magic — and not a
   * beast's yellow shell or a card's white edge.
   */
  threshold: 0.95,
  strength: 0.55,
  radius: 0.4,
};

export const BOX = {
  /** Boss fights won in a row, without losing one, to earn a booster box. */
  streak: 3,
  /** What is in one: this many booster packs… */
  packs: 8,
  /**
   * …and five bonus cards, of these rarities (Common 0 … Mythic 4): one is
   * always futuristic, and the first is always Legendary or better.
   */
  bonus: [3, 3, 2, 2, 2] as const,
};

export const PROMO = {
  /** A promo card's number is this plus its place in the promo list. */
  offset: 20000,
  /** How many promo cards there are. */
  count: 12,
};

export const ALIVE = {
  /** The live beast's picture, in pixels square. */
  pixels: 384,
  /** Its idle bounce: how high, as a fraction of its height, and how fast. */
  bounce: 0.04,
  bounceRate: 3,
  /** How far it turns its head to look about, in radians. */
  look: 0.35,
  /** How long a hop, spin, roar or lunge takes, and the gap between them. */
  actionTime: 0.9,
  gap: [1.6, 3.2] as const,
};

export const TRAINER = {
  /** A trainer stands about 1.5 tall: a little taller than a first form. */
  scale: 1.2,
  /** How long a gesture — a point, a cheer — takes, in seconds. */
  actionTime: 1.1,
  /**
   * Where each trainer stands: behind their beast, off the line the moves fly
   * along, and on screen even on a phone held upright. Yours can't stand to
   * your beast's left — there is no room left of it on screen — so stands
   * back behind it, over its shoulder. Found by projecting spots through the
   * camera at a laptop, a phone and an upright iPad.
   */
  playerSpot: {x: -1.6, z: -3.2},
  foeSpot: {x: 4.6, z: -2.0},
};

export const GOD = {
  /**
   * The chance any pack turns out to be a God pack: every card in it a
   * Legendary Mega, the last one futuristic too. About one pack in twenty.
   */
  chance: 0.05,
  /** And the chance its last card is the one Mythic instead. */
  mythicChance: 0.1,
  /** God packs every player is given once, as a present. */
  gift: 1,
  /** And every booster box has this many in it, among its packs. */
  perBox: 1,
};

export const TEAM = {
  /**
   * How many beasts fight on your team. The first is the leader and goes out
   * first; when one is knocked out the next comes out, and you lose only when
   * the whole team is. Trainers and bosses still bring one beast, so a full
   * team makes fights a good deal easier, which is the point.
   */
  size: 6,
};

export const EPIC = {
  /**
   * A fight is an Epic Battle when either beast in it is at least this rare
   * (2 is Super Rare: every Mega, and the strongest evolved beasts). Bosses
   * have their own arrival and are left as they are.
   */
  minRarity: 2,
  /** Seconds the EPIC BATTLE banner is up. */
  banner: 2.6,
  /** How often, per frame, a gold sparkle rises round an epic beast. */
  sparkle: 0.5,
  /** The gold of an epic beast's sparkles and its banner. */
  gold: 0xffd23f,
};

export const SHINY = {
  /**
   * A shiny card's number is its ordinary card's plus this, the way a
   * futuristic one's is: #12 shiny is 30012. Above the promos' 20000s.
   */
  offset: 30000,
  /** How often a card turns up shiny: in a pack, its lucky card, a hunt. */
  packChance: 0.03,
  luckyChance: 0.08,
  huntChance: 0.08,
  /**
   * How far round the colour wheel a shiny's colours are turned, 0 to 1:
   * about a third, so a red beast comes out green-gold or blue, never a
   * slightly different red.
   */
  hue: 0.38,
  /** A little stronger than the ordinary one: more puff, harder hits. */
  puff: 10,
  power: 1.1,
  /** How often, per frame, a sparkle twinkles round a shiny beast. */
  sparkle: 0.7,
};

export const HOLO = {
  /**
   * A holographic card's number is its ordinary card's plus this: #12 holo is
   * 50012. Above the shinies' 30000s and the shiny futuristic 40000s.
   */
  offset: 50000,
  /** Stronger than a shiny: the rarest way to have a beast. */
  puff: 20,
  power: 1.2,
  /** How long its film plays before the button to carry on comes up, s. */
  film: 7,
  /** How often a holo card's film is of a fight with a boss. */
  bossChance: 0.35,
};

export const POINTS = {
  /** Points for each trainer beaten, and on top for beating all four. */
  trainer: 10,
  champion: 30,
  /** Points for a boss beaten. */
  boss: 40,
  /**
   * What the shop sells, for how many points. A pack is two trainer wins; a
   * box is a full ladder and a bit; a holo card is a good few bosses — the
   * one thing here you can't get any other way.
   */
  pack: 20,
  box: 120,
  holo: 200,
};

/** Things in your bag, from the villages, used in a fight instead of a move. */
export type ItemId = "potion" | "berry" | "shield";

export const ITEMS: Record<
  ItemId,
  {icon: string; name: string; about: string; price: number}
> = {
  potion: {
    icon: "🧪",
    name: "Potion",
    about: "Gives back 60 HP",
    price: 15,
  },
  berry: {
    icon: "🍓",
    name: "Power Berry",
    about: "Your next 3 hits are much stronger",
    price: 20,
  },
  shield: {
    icon: "🛡️",
    name: "Shield Leaf",
    about: "The next 2 hits on you do half",
    price: 20,
  },
};

export const ITEM = {
  /** HP a potion gives back. */
  heal: 60,
  /** How many hits a Power Berry makes stronger, and by how much. */
  berryHits: 3,
  berryHit: 1.5,
  /** How many hits a Shield Leaf softens, and to how much. */
  shieldHits: 2,
  shieldHit: 0.5,
  /** Critter Balls in the village, three at a time, for this many points. */
  ballsPrice: 15,
  ballsCount: 3,
};

export const EXPLORE = {
  /** How far the land goes from the middle, in metres. */
  radius: 42,
  /** How fast you walk at a full push of the stick, metres a second. */
  speed: 6,
  /** Wild beasts about at once, and how close you get to start a fight. */
  wilds: 7,
  meet: 1.7,
  /** How fast wild beasts wander. */
  wander: 1.2,
  /** Villages in a land, how wide one is, and how close is "in" it. */
  villages: 2,
  villageSize: 5,
  enter: 3.2,
};

export const PET = {
  /** How far behind you your pet walks, and how far before it pops back. */
  gap: 1.8,
  lost: 12,
};

export const GIFT = {
  /** Mixed into every gift code's check; see gift.ts. */
  salt: 0x5eed_c0de,
  /** How many packs at once you can send, as the buttons offer them. */
  choices: [1, 3, 5] as const,
  /** The most packs one code can hold. */
  most: 9,
};

export const TEAMUP = {
  /**
   * Two players on one side, against a trainer or a boss. Player 2's beast
   * stands behind and to the right of Player 1's, and their trainer further
   * back; found by projecting through the camera at iPad, portrait and phone
   * sizes so all of it shows.
   */
  allySpot: {x: -0.7, z: -1.3},
  coachSpot: {x: 0.4, z: -3.9},
  /** The foe has this much more HP, since it is two against one. */
  foePuff: 1.7,
};
