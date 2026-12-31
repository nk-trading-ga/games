import {GIFT} from "./config";

// Sending packs to a friend. There is no server, so a gift is a code: the
// packs leave your game when you make it, and come into theirs when they type
// it in or open the link it comes in. A code says how many packs it holds and
// carries a check, so a code typed wrong — or made up — is turned away. Each
// game remembers the codes it has opened, so one can't be opened twice there.
//
// Eight letters and numbers, as XXXX-XXXX, with none that look alike (no 0 and
// O, no 1 and I): 40 bits, five to a letter. 4 bits of packs, 28 of chance to
// make every code different, and 8 of check.

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function check(packs: number, nonce: number): number {
  // A small mixing hash of the rest of the code, salted so the check isn't
  // just a sum anyone could work out by looking.
  let h = (GIFT.salt ^ (packs * 0x9e3779b1) ^ nonce) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) & 0xff;
}

/** A new code holding this many packs. */
export function makeCode(packs: number): string {
  const nonce = Math.floor(Math.random() * 2 ** 28);
  // 40 bits: too many for one JavaScript bit-op, so built as a plain number.
  let n = packs * 2 ** 36 + nonce * 2 ** 8 + check(packs, nonce);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out = LETTERS[n % 32] + out;
    n = Math.floor(n / 32);
  }
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

/** How many packs a code holds, or 0 if it isn't a real one. */
export function readCode(text: string): number {
  const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length !== 8) {
    return 0;
  }
  let n = 0;
  for (const ch of clean) {
    const v = LETTERS.indexOf(ch);
    if (v < 0) {
      return 0;
    }
    n = n * 32 + v;
  }
  const packs = Math.floor(n / 2 ** 36);
  const nonce = Math.floor(n / 2 ** 8) % 2 ** 28;
  const sum = n % 2 ** 8;
  if (packs < 1 || packs > GIFT.most || sum !== check(packs, nonce)) {
    return 0;
  }
  return packs;
}

/** The same code however it was typed, for remembering it was opened. */
export function codeKey(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** A link to the game that opens this gift when tapped. */
export function giftLink(code: string): string {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("gift", code);
  return url.toString();
}
