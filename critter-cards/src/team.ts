import {TEAM} from "./config";
import {cardByNumber, statsOf} from "./dex";

// Your team: up to TEAM.size beasts, by card number, the leader first. The
// leader is the beast you fight with first, and is always `active` too, so
// everything that only knows about one beast still sees the right one.
//
// A team is never left short while you have the cards to fill it: the empty
// places are filled with your strongest cards. So there is no taking a beast
// off a team, only swapping another one onto it.

export interface HasTeam {
  owned: Record<number, number>;
  active: number;
  team: Array<number>;
}

/** How strong a card is, to choose who fills an empty place. */
function strength(n: number): number {
  const s = statsOf(cardByNumber(n));
  return s.puff + s.power;
}

/**
 * Put the team right: only cards you own, no beast twice, the leader first
 * and the same as `active`, and every place filled that can be.
 */
export function tidyTeam(c: HasTeam): void {
  const have = (n: number) => (c.owned[n] ?? 0) > 0;
  const team = [c.active, ...c.team].filter(
    (n, i, all) => n > 0 && have(n) && all.indexOf(n) === i,
  );
  if (team.length < TEAM.size) {
    const spare = Object.keys(c.owned)
      .map(Number)
      .filter(n => have(n) && !team.includes(n))
      .sort((a, b) => strength(b) - strength(a));
    team.push(...spare.slice(0, TEAM.size - team.length));
  }
  c.team = team.slice(0, TEAM.size);
  c.active = c.team[0] ?? c.active;
}

/** Make a card the leader, putting it on the team if it wasn't. */
export function lead(c: HasTeam, n: number): void {
  c.team = [n, ...c.team.filter(m => m !== n)].slice(0, TEAM.size);
  c.active = n;
}

/**
 * Put a card on the team. If the team is full it takes the last place, and
 * the beast that was there goes back to the book. Says who it replaced.
 */
export function join(c: HasTeam, n: number): number | undefined {
  if (c.team.includes(n)) {
    return undefined;
  }
  if (c.team.length < TEAM.size) {
    c.team.push(n);
    return undefined;
  }
  const out = c.team[c.team.length - 1];
  c.team[c.team.length - 1] = n;
  if (c.team.length === 1) {
    c.active = n;
  }
  return out;
}

/** A beast on the team evolved: its new card takes its place. */
export function evolved(c: HasTeam, from: number, to: number): void {
  c.team = c.team.map(n => (n === from ? to : n));
  if (c.active === from) {
    c.active = to;
  }
}
