// What the game remembers between visits: the cards you have, your packs and
// Critter Balls, which beast you fight with, how many fights each species has
// won (which is what makes it evolve), trophies, and whether the sound is off.

import {GOD} from "./config";

const KEY = "critter-cards";

export interface SaveData {
  /** Card number → how many of it you have. */
  owned: Record<number, number>;
  packs: number;
  balls: number;
  /** The card number of the beast you fight with; 0 before you have one. */
  active: number;
  /**
   * Your team, by card number, the leader first and always the same as
   * `active`. Empty in a save from before teams, which the game fills in.
   */
  team: Array<number>;
  /** Fights each species has won, by id. */
  wins: Record<string, number>;
  trophies: number;
  /** Bosses beaten, in order. */
  bosses: number;
  /** Boss fights won in a row since the last one lost. */
  bossStreak: number;
  /** Booster boxes waiting to be opened. */
  boxes: number;
  /** God packs owed: the next packs opened are God packs. */
  godPacks: number;
  /** Points, won by beating trainers and bosses, to spend in the shop. */
  points: number;
  /** What is in your bag, from the villages: how many of each. */
  items: Record<string, number>;
  /** Gift codes opened in this game, so none is opened twice. */
  redeemed: Array<string>;
  muted: boolean;
  /** The starter picked, from before there was a card book. */
  picked?: string;
}

function blank(): SaveData {
  return {
    owned: {},
    packs: 0,
    balls: 0,
    active: 0,
    team: [],
    wins: {},
    trophies: 0,
    bosses: 0,
    bossStreak: 0,
    boxes: 0,
    godPacks: GOD.gift,
    points: 0,
    items: {},
    redeemed: [],
    muted: false,
  };
}

const record = <T>(v: unknown): Record<string, T> =>
  typeof v === "object" && v !== null ? (v as Record<string, T>) : {};

const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

export function load(): SaveData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<SaveData>;
      return {
        owned: record<number>(d.owned),
        packs: num(d.packs),
        balls: num(d.balls),
        active: num(d.active),
        team: Array.isArray(d.team)
          ? d.team.filter((n): n is number => typeof n === "number")
          : [],
        wins: record<number>(d.wins),
        trophies: num(d.trophies),
        bosses: num(d.bosses),
        bossStreak: num(d.bossStreak),
        boxes: num(d.boxes),
        // A save from before God packs gets the gift too.
        godPacks: num(d.godPacks, GOD.gift),
        points: num(d.points),
        items:
          d.items && typeof d.items === "object"
            ? (d.items as Record<string, number>)
            : {},
        redeemed: Array.isArray(d.redeemed)
          ? d.redeemed.filter((x): x is string => typeof x === "string")
          : [],
        muted: d.muted === true,
        picked: typeof d.picked === "string" ? d.picked : undefined,
      };
    }
  } catch {
    // Private browsing, or storage switched off: start fresh every time.
  }
  return blank();
}

export function save(data: SaveData): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Nowhere to keep it; the game plays just the same.
  }
}
