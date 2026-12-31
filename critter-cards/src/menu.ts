import type {Sounds} from "./audio";
import {RARITY_COLOUR, boxArt, packArt, type CardArt} from "./cards";
import {
  KIND_ICON,
  KIND_NAME,
  RARITY,
  RARITY_STARS,
  cardNumber,
  rarityOf,
  type Critter,
} from "./critters";
import {
  BOSSES,
  CARD_COUNT,
  PAIRS,
  SETS,
  cardByNumber,
  cardId,
  linkOf,
  pairOf,
  statsOf,
} from "./dex";
import {
  BOX,
  FUTURE,
  GIFT,
  HOLO,
  ITEM,
  ITEMS,
  PACKS,
  POINTS,
  PROMO,
  SHINY,
  TEAM,
  type ItemId,
} from "./config";
import {join, lead} from "./team";
import {LiveCard} from "./alive";
import {HoloFilm, sceneOf} from "./holo";
import {giftLink} from "./gift";

// The screens between fights: home, booster packs, the card book, and a
// card's details.

export type HomeChoice =
  "boss" | "fight" | "hunt" | "versus" | "packs" | "shop" | "cards";

/** What the screens need to know, and to change, about the player's things. */
export interface Collection {
  owned: Record<number, number>;
  packs: number;
  balls: number;
  active: number;
  /** Your team, by card number, the leader first. */
  team: Array<number>;
  /** How many of the bosses, in order, have been beaten. */
  bosses: number;
  /** Boss fights won in a row, toward a booster box. */
  bossStreak: number;
  /** Booster boxes waiting to be opened. */
  boxes: number;
  /** God packs owed: the next packs opened are God packs. */
  godPacks: number;
  /** Points to spend in the shop. */
  points: number;
  /** What is in your bag. */
  items: Record<string, number>;
}

const PER_PAGE = 20;

/** How far, in pixels, a card must be dragged to swipe it off the pile. */
const SWIPE = 70;

/** What two players can do together. */
export type TogetherChoice = "trainers" | "boss" | "versus" | "packs" | "back";

/** Sending and opening gifts of packs: what the menu asks the game to do. */
export interface Gifts {
  /** Takes the packs out of your game and gives back the code for them. */
  send: (packs: number) => string;
  /** Packs got from a code; 0 if it isn't a real code, -1 if used here. */
  receive: (code: string) => number;
}

/** A card out of a pack: its number, and whether it's the first of it. */
export interface Pulled {
  n: number;
  isNew: boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent?: HTMLElement,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  if (text !== undefined) {
    e.textContent = text;
  }
  parent?.appendChild(e);
  return e;
}

export class Menu {
  private readonly root: HTMLDivElement;

  constructor(
    mount: HTMLElement,
    private readonly art: CardArt,
    private readonly sounds: Sounds,
  ) {
    this.root = el("div", "menu-layer", mount);
  }

  private screen(className: string): HTMLDivElement {
    this.root.replaceChildren();
    return el("div", `screen ${className}`, this.root);
  }

  hide(): void {
    this.root.replaceChildren();
  }

  private button(
    parent: HTMLElement,
    className: string,
    text: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const b = el("button", className, parent, text);
    b.addEventListener("click", () => {
      this.sounds.unlock();
      this.sounds.play("tap");
      onClick();
    });
    return b;
  }

  /** Home: your beast, and what to do next. */
  home(c: Collection): Promise<HomeChoice> {
    const s = this.screen("home");
    el("h1", "home-title", s, "Critter Cards");
    const row = el("div", "home-row", s);
    const mine = cardByNumber(c.active);
    const side = el("div", "home-active", row);
    // Your beast, alive on its card.
    new LiveCard(side, mine, this.art, "home-card");
    el("div", "home-caption", side, `Leader: ${mine.name}`);
    // The rest of the team, small, beside one another; an empty place
    // says to go and pick one.
    const team = el("div", "home-team", side);
    for (let i = 1; i < TEAM.size; i++) {
      const n = c.team[i];
      if (n) {
        const im = el("img", "home-team-card", team);
        im.src = this.art.url(cardByNumber(n));
        im.alt = cardByNumber(n).name;
      } else {
        el("div", "home-team-card home-team-empty", team, "+");
      }
    }
    const owned = Object.keys(c.owned).filter(n => +n <= CARD_COUNT).length;
    return new Promise(resolve => {
      const buttons = el("div", "home-buttons", row);
      const go = (choice: HomeChoice) => () => {
        this.hide();
        resolve(choice);
      };
      const big = (cls: string, icon: string, label: string, sub: string) => {
        const b = this.button(
          buttons,
          `home-button ${cls}`,
          "",
          go(cls as HomeChoice),
        );
        el("span", "home-icon", b, icon);
        const words = el("span", "home-words", b);
        el("span", "home-label", words, label);
        el("span", "home-sub", words, sub);
        return b;
      };
      const boss = Math.min(c.bosses, BOSSES.length - 1);
      const bossButton = big(
        "boss",
        "👹",
        "Boss Battles",
        c.bosses >= BOSSES.length
          ? "You beat them all! Fight them again"
          : `Boss ${boss + 1} of ${BOSSES.length}: ${BOSSES[boss].title}`,
      );
      // How close the next booster box is: only boss wins in a row count.
      el(
        "span",
        "box-streak",
        bossButton.querySelector<HTMLElement>(".home-words") ?? bossButton,
        `${"🔥".repeat(c.bossStreak)}${"⚫".repeat(BOX.streak - c.bossStreak)} Win ${BOX.streak} boss battles in a row for a 📦 booster box!`,
      );
      big(
        "fight",
        "⚔️",
        "Fight Trainers",
        "Win packs, Critter Balls and points",
      );
      big("versus", "👫", "2 Players", "Fight a friend on this iPad");
      big(
        "hunt",
        "🌃",
        "Hunt Wild Beasts",
        `Catch them! 🔮 × ${c.balls} Critter Balls`,
      );
      const packs = big(
        "packs",
        "🎁",
        "Open Packs",
        c.boxes > 0
          ? `📦 ${c.boxes} booster box${c.boxes === 1 ? "" : "es"} + ${c.packs} packs!`
          : c.godPacks > 0 && c.packs > 0
            ? `✨ ${c.packs} packs, and a GOD PACK! ✨`
            : c.packs > 0
              ? `You have ${c.packs}!`
              : "Win fights to get more",
      );
      if (c.packs + c.boxes > 0) {
        el("span", "badge", packs, c.boxes > 0 ? "📦" : String(c.packs));
      }
      big("cards", "📖", "My Cards", `${owned} of ${CARD_COUNT} found`);
      big("shop", "🛒", "Shop", `🪙 ${c.points} points to spend`);
      this.button(side, "small-button", "👥 Change team", go("cards"));
    });
  }

  /**
   * Opening booster packs and boxes. You pick a set, then slide a finger
   * across the top of the pack (or the box's lid) to tear it open. `open`
   * uses up a pack of a set and says what was in it; `openBox` a box, which
   * holds a promo card on its own, five bonus cards, and more packs.
   */
  packs(
    c: Collection,
    open: (set: number) => {cards: Array<Pulled>; god: boolean},
    openBox: (set: number) => {promo: number; cards: Array<Pulled>},
    gifts: Gifts,
    /** Two players opening packs together: they take turns. */
    together = false,
  ): Promise<void> {
    return new Promise(resolve => {
      let set = 0;
      let turn = 0;
      let boxes = c.boxes > 0;
      const leave = () => {
        this.hide();
        resolve();
      };
      const show = () => {
        const s = this.screen("packs");
        this.button(s, "close-button", "✕", leave);
        el("h2", "screen-title", s, boxes ? "Booster Boxes" : "Booster Packs");
        // Packs to and from friends.
        const giftRow = el("div", "gift-row", s);
        if (c.packs > 0) {
          this.button(
            giftRow,
            "small-button",
            "📨 Send packs to a friend",
            () => void this.sendGift(s, c, gifts).then(show),
          );
        }
        this.button(
          giftRow,
          "small-button",
          "🎟️ I got a gift code",
          () => void this.getGift(s, gifts).then(show),
        );
        if (c.packs <= 0 && c.boxes <= 0) {
          el("p", "screen-note", s, "No packs left. Win fights to get more!");
          this.button(s, "big-button", "Back", leave);
          return;
        }
        // Boxes or packs, when there are both.
        if (c.boxes > 0 && c.packs > 0) {
          const tabs = el("div", "pack-tabs", s);
          const tab = (label: string, on: boolean, pick: boolean) => {
            const b = this.button(
              tabs,
              `small-button${on ? " on" : ""}`,
              label,
              () => {
                boxes = pick;
                show();
              },
            );
            return b;
          };
          tab(`📦 Boxes (${c.boxes})`, boxes, true);
          tab(`🎁 Packs (${c.packs})`, !boxes, false);
        }
        if (!boxes && c.packs <= 0) {
          boxes = true;
        }
        if (boxes && c.boxes <= 0) {
          boxes = false;
        }
        // Which set: each with its own design.
        const sets = el("div", "set-row", s);
        SETS.forEach((cardSet, i) => {
          const b = this.button(
            sets,
            `set-pick${i === set ? " on" : ""}`,
            "",
            () => {
              set = i;
              show();
            },
          );
          const img = el("img", "", b);
          img.src = packArt(cardSet).toDataURL();
          img.alt = "";
          el("span", "set-name", b, cardSet.name);
        });
        const cardSet = SETS[set];
        el(
          "p",
          "screen-note",
          s,
          boxes
            ? `${cardSet.name} box. Slide your finger along the top to open the lid! 👉`
            : `${cardSet.name} pack. Slide your finger across the top to tear it open! 👉`,
        );
        const art = boxes ? boxArt(cardSet) : packArt(cardSet);
        const url = art.toDataURL();
        // A God pack that is owed shows as one: gold and shimmering.
        const godNext = !boxes && c.godPacks > 0;
        if (godNext) {
          s.querySelector(".screen-note")!.textContent =
            "✨ This one is a GOD PACK! Slide your finger across the top! ✨";
        }
        if (together) {
          const note = s.querySelector(".screen-note")!;
          note.textContent = `👫 ${turn === 0 ? "Player 1" : "Player 2"}'s turn! ${note.textContent}`;
        }
        const wrap = el(
          "div",
          boxes
            ? "tearable box-art"
            : `tearable pack-art${godNext ? " god" : ""}`,
          s,
        );
        const body = el("img", "tear-body", wrap);
        body.src = url;
        body.alt = "";
        body.draggable = false;
        // The strip along the top is the same picture, cut off: it is what
        // comes away as you slide.
        const strip = el("div", "tear-strip", wrap);
        strip.style.backgroundImage = `url(${url})`;
        el("span", "tear-hand", wrap, "👆");
        this.tearToOpen(wrap, strip, () => {
          turn = 1 - turn;
          if (boxes) {
            const {promo, cards} = openBox(set);
            void this.promoReveal(s, promo).then(() =>
              reveal(
                s,
                cards,
                `+${BOX.packs} booster packs, and one is a ✨ GOD PACK ✨!`,
              ),
            );
          } else {
            const {cards, god} = open(set);
            if (god) {
              void this.godReveal(s).then(() =>
                reveal(s, cards, "✨ All Legendary Megas! ✨"),
              );
            } else {
              reveal(s, cards);
            }
          }
        });
      };
      const reveal = (
        s: HTMLDivElement,
        cards: Array<Pulled>,
        /** Said above the pile, before how to swipe it. */
        intro = "",
      ) => {
        s.querySelector(".tearable")?.remove();
        s.querySelector(".set-row")?.remove();
        s.querySelector(".pack-tabs")?.remove();
        // The cards in a pile, the first on top. Each is turned over as it
        // comes to the top; swipe it off to the side to see the next one.
        const note = s.querySelector(".screen-note")!;
        const stack = el("div", "pack-stack", s);
        const done = el("div", "pack-done hidden", s);
        const pile = cards.map(({n, isNew}, i) => {
          const critter = cardByNumber(n);
          const rarity = rarityOf(critter);
          const card = el(
            "button",
            `flip stack-card rarity-${critter.future ? "future" : rarity}${critter.shiny ? " shiny" : ""}`,
            stack,
          );
          // Lower in the pile: nudged down and right, under the ones above.
          card.style.zIndex = String(cards.length - i);
          card.style.setProperty("--depth", String(i));
          card.style.animationDelay = `${i * 70}ms`;
          const inner = el("div", "flip-inner", card);
          const back = el("img", "flip-back", inner);
          back.src = this.art.back.toDataURL();
          const front = el("img", "flip-front", inner);
          front.src = this.art.url(critter);
          if (isNew) {
            el("span", "new-badge", card, "NEW!");
          }
          return {card, critter, rarity};
        });
        let top = 0;
        const turnOver = () => {
          const t = pile[top];
          if (!t) {
            return;
          }
          note.textContent = `${intro ? `${intro} ` : ""}Swipe it to the side to see the next one! 👉 (${top + 1} of ${pile.length})`;
          window.setTimeout(() => {
            t.card.classList.add("flipped");
            this.sounds.unlock();
            this.sounds.play(t.rarity >= 2 ? "win" : "pick");
          }, 250);
        };
        // All swiped through: every card laid out small, to look at again.
        const finish = () => {
          stack.remove();
          note.textContent = "Tap a card to look at it!";
          const row = el("div", "pack-cards", s);
          s.insertBefore(row, done);
          for (const {critter, rarity} of pile) {
            const small = el(
              "button",
              `flip flipped rarity-${critter.future ? "future" : rarity}${critter.shiny ? " shiny" : ""}`,
              row,
            );
            const inner = el("div", "flip-inner", small);
            const front = el("img", "flip-front", inner);
            front.src = this.art.url(critter);
            small.addEventListener("click", () => {
              void this.details(critter, c);
            });
          }
          done.classList.remove("hidden");
        };
        // Dragging the top card: it follows the finger, tipping as it goes;
        // let go far enough out and it flies off, otherwise it springs back.
        let startX = 0;
        let dx = 0;
        let dragging = false;
        stack.addEventListener("pointerdown", e => {
          const t = pile[top];
          if (!t || !t.card.contains(e.target as Node)) {
            return;
          }
          // Not the browser's own drag of the picture, which would cancel ours.
          e.preventDefault();
          dragging = true;
          startX = e.clientX;
          dx = 0;
          t.card.classList.add("dragging");
          stack.setPointerCapture(e.pointerId);
        });
        stack.addEventListener("pointermove", e => {
          const t = pile[top];
          if (!dragging || !t) {
            return;
          }
          dx = e.clientX - startX;
          t.card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
        });
        const release = () => {
          const t = pile[top];
          if (!dragging || !t) {
            return;
          }
          dragging = false;
          t.card.classList.remove("dragging");
          if (Math.abs(dx) < 8) {
            // A tap, not a swipe: a closer look.
            t.card.style.transform = "";
            if (t.card.classList.contains("flipped")) {
              void this.details(t.critter, c);
            }
            return;
          }
          if (Math.abs(dx) < SWIPE) {
            t.card.style.transform = "";
            return;
          }
          const way = Math.sign(dx);
          t.card.style.transform = `translateX(${way * 120}vw) rotate(${way * 40}deg)`;
          t.card.style.opacity = "0";
          this.sounds.play("whoosh");
          top++;
          window.setTimeout(() => t.card.remove(), 400);
          if (top < pile.length) {
            turnOver();
          } else {
            window.setTimeout(finish, 350);
          }
        };
        stack.addEventListener("pointerup", release);
        stack.addEventListener("pointercancel", release);
        turnOver();
        if (c.packs > 0 || c.boxes > 0) {
          this.button(
            done,
            "big-button",
            c.boxes > 0
              ? `Open the next box (${c.boxes})`
              : `Open another (${c.packs})`,
            () => {
              boxes = c.boxes > 0;
              show();
            },
          );
        }
        this.button(done, "small-button", "Back", leave);
      };
      show();
    });
  }

  /**
   * Tearing a pack open: a finger put down near the top and slid across peels
   * the strip away; slid far enough, it rips off and `opened` runs. Let go too
   * soon and it settles back.
   */
  private tearToOpen(
    wrap: HTMLDivElement,
    strip: HTMLDivElement,
    opened: () => void,
  ) {
    let from: number | null = null;
    let done = false;
    const progress = (x: number) => {
      const w = wrap.getBoundingClientRect().width;
      return Math.min(1, Math.abs(x - (from ?? x)) / (w * 0.8));
    };
    const show = (p: number) => {
      strip.style.transform = `translateY(${-p * 14}px) rotate(${-p * 8}deg)`;
      strip.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
      wrap.style.setProperty("--tear", String(p));
    };
    wrap.addEventListener("pointerdown", e => {
      if (done) {
        return;
      }
      const box = wrap.getBoundingClientRect();
      // Only from the top of it: that's where packs tear.
      if (e.clientY - box.top > box.height * 0.3) {
        wrap.classList.add("nudge");
        window.setTimeout(() => wrap.classList.remove("nudge"), 500);
        return;
      }
      this.sounds.unlock();
      from = e.clientX;
      wrap.setPointerCapture(e.pointerId);
      wrap.classList.add("tearing");
    });
    wrap.addEventListener("pointermove", e => {
      if (from === null || done) {
        return;
      }
      const p = progress(e.clientX);
      show(p);
      if (Math.random() < 0.25) {
        this.sounds.play("tap");
      }
      if (p >= 0.75) {
        done = true;
        from = null;
        this.sounds.play("whoosh");
        wrap.classList.add("torn");
        window.setTimeout(opened, 650);
      }
    });
    const release = () => {
      if (done || from === null) {
        return;
      }
      from = null;
      wrap.classList.remove("tearing");
      // Not far enough: it settles back.
      show(0);
    };
    wrap.addEventListener("pointerup", release);
    wrap.addEventListener("pointercancel", release);
  }

  /**
   * Two players on one iPad: fight each other, team up against the trainers
   * or a boss, or open packs taking turns.
   */
  together(): Promise<TogetherChoice> {
    return new Promise(resolve => {
      const s = this.screen("home together");
      const go = (choice: TogetherChoice) => () => {
        this.hide();
        resolve(choice);
      };
      this.button(s, "close-button", "✕", go("back"));
      el("h1", "home-title", s, "👫 2 Players");
      const buttons = el("div", "home-buttons together-buttons", s);
      const big = (
        choice: TogetherChoice,
        cls: string,
        icon: string,
        label: string,
        sub: string,
      ) => {
        const b = this.button(buttons, `home-button ${cls}`, "", go(choice));
        el("span", "home-icon", b, icon);
        const words = el("span", "home-words", b);
        el("span", "home-label", words, label);
        el("span", "home-sub", words, sub);
      };
      big(
        "trainers",
        "fight",
        "🤝",
        "Team Up: Trainers",
        "Both your critters against each trainer",
      );
      big("boss", "boss-coop", "🤝", "Team Up: Boss", "Beat a boss together!");
      big("versus", "versus", "⚔️", "Fight Each Other", "Who will win?");
      big("packs", "packs", "🎁", "Open Packs Together", "Take turns tearing");
    });
  }

  /**
   * Sending packs: pick how many, and they become a code to share. The packs
   * leave your game as the code is made.
   */
  private sendGift(s: HTMLElement, c: Collection, gifts: Gifts): Promise<void> {
    return new Promise(resolve => {
      const layer = el("div", "gift-layer", s);
      const card = el("div", "gift-card", layer);
      const close = () => {
        layer.remove();
        resolve();
      };
      el("h2", "gift-title", card, "📨 Send packs to a friend");
      el("p", "gift-text", card, "How many packs do you want to send?");
      const row = el("div", "gift-choices", card);
      for (const k of GIFT.choices) {
        const b = this.button(row, "big-button", `🎁 ${k}`, () => {
          const code = gifts.send(k);
          card.replaceChildren();
          el(
            "h2",
            "gift-title",
            card,
            `You sent ${k} pack${k > 1 ? "s" : ""}! 🎉`,
          );
          el(
            "p",
            "gift-text",
            card,
            "Give your friend this code. They tap 🎟️ I got a gift code in their game and type it in!",
          );
          el("div", "gift-code", card, code);
          const link = giftLink(code);
          const text = `I sent you ${k} Critter Cards pack${k > 1 ? "s" : ""}! 🎁 Open this link, or type the code ${code} in Open Packs: ${link}`;
          const share = this.button(card, "big-button", "📤 Share it", () => {
            if (navigator.share) {
              void navigator.share({text}).catch(() => undefined);
            } else {
              void navigator.clipboard?.writeText(text);
              share.textContent = "✅ Copied!";
            }
          });
          this.button(card, "small-button", "Done", close);
        });
        b.disabled = c.packs < k;
      }
      this.button(card, "small-button", "Cancel", close);
    });
  }

  /** Opening a friend's gift: type the code, and the packs are yours. */
  private getGift(s: HTMLElement, gifts: Gifts): Promise<void> {
    return new Promise(resolve => {
      const layer = el("div", "gift-layer", s);
      const card = el("div", "gift-card", layer);
      const close = () => {
        layer.remove();
        resolve();
      };
      el("h2", "gift-title", card, "🎟️ Open a gift");
      el("p", "gift-text", card, "Type the code your friend sent you:");
      const input = el("input", "gift-input", card);
      input.placeholder = "ABCD-EFGH";
      input.maxLength = 9;
      input.autocapitalize = "characters";
      input.autocomplete = "off";
      input.spellcheck = false;
      const said = el("p", "gift-text", card, "");
      this.button(card, "big-button", "🎁 Open it!", () => {
        const got = gifts.receive(input.value);
        if (got > 0) {
          this.sounds.play("win");
          card.replaceChildren();
          el(
            "h2",
            "gift-title",
            card,
            `🎉 You got ${got} pack${got > 1 ? "s" : ""}!`,
          );
          el(
            "p",
            "gift-text",
            card,
            "A present from your friend. Go open them!",
          );
          this.button(card, "big-button", "Yay!", close);
        } else {
          said.textContent =
            got < 0
              ? "That code was already opened in this game."
              : "Hmm, that code doesn't look right. Check each letter!";
        }
      });
      this.button(card, "small-button", "Cancel", close);
    });
  }

  /** A gift that came in a link: say what it was. */
  giftArrived(got: number): Promise<void> {
    return new Promise(resolve => {
      const layer = el("div", "gift-layer", this.root);
      const card = el("div", "gift-card", layer);
      if (got > 0) {
        this.sounds.play("win");
        el(
          "h2",
          "gift-title",
          card,
          `🎉 A friend sent you ${got} pack${got > 1 ? "s" : ""}!`,
        );
        el("p", "gift-text", card, "Find them in Open Packs.");
      } else {
        el(
          "h2",
          "gift-title",
          card,
          got < 0
            ? "That gift was already opened."
            : "That gift link is broken.",
        );
      }
      this.button(card, "big-button", "OK", () => {
        layer.remove();
        resolve();
      });
    });
  }

  /**
   * A village, found on a hunt: the first time, the villagers give you a
   * present; and they sell things for your bag, and Critter Balls, for points.
   */
  village(
    c: Collection,
    name: string,
    gift: ItemId | undefined,
  ): Promise<void> {
    return new Promise(resolve => {
      const show = (said: string) => {
        const s = this.screen("shop village");
        el("h2", "screen-title", s, `🏘️ ${name}`);
        el("p", "screen-note", s, said);
        el("p", "shop-points", s, `🪙 ${c.points} points`);
        const shelf = el("div", "shop-shelf", s);
        const item = (
          icon: string,
          title: string,
          about: string,
          price: number,
          have: number,
          buy: () => string,
        ) => {
          const tile = el("div", "shop-item", shelf);
          el("div", "shop-icon", tile, icon);
          el("div", "shop-name", tile, title);
          el("div", "shop-about", tile, `${about} · you have ${have}`);
          const can = c.points >= price;
          const b = this.button(
            tile,
            "big-button shop-buy",
            can ? `🪙 ${price}` : `Need ${price - c.points} more`,
            () => {
              if (c.points < price) {
                return;
              }
              c.points -= price;
              this.sounds.play("pick");
              show(buy());
            },
          );
          b.disabled = !can;
        };
        for (const id of Object.keys(ITEMS) as Array<ItemId>) {
          const it = ITEMS[id];
          item(it.icon, it.name, it.about, it.price, c.items[id] ?? 0, () => {
            c.items[id] = (c.items[id] ?? 0) + 1;
            return `You bought a ${it.name}! It's in your bag for battles. 🎒`;
          });
        }
        item(
          "🔮",
          `${ITEM.ballsCount} Critter Balls`,
          "For catching wild critters",
          ITEM.ballsPrice,
          c.balls,
          () => {
            c.balls += ITEM.ballsCount;
            return `You bought ${ITEM.ballsCount} Critter Balls!`;
          },
        );
        this.button(s, "big-button", "Keep exploring 🌲", () => {
          this.hide();
          resolve();
        });
      };
      let hello = "Welcome! Buy things for your bag to help in battles.";
      if (gift) {
        c.items[gift] = (c.items[gift] ?? 0) + 1;
        this.sounds.play("win");
        hello = `The villagers are so happy to see you! They give you a present: ${ITEMS[gift].icon} ${ITEMS[gift].name}! 🎁`;
      }
      show(hello);
    });
  }

  /**
   * The shop: points buy booster packs, booster boxes, and holographic cards,
   * which can't be found anywhere else. `holo` buys one and says which.
   */
  shop(c: Collection, holo: () => number): Promise<void> {
    return new Promise(resolve => {
      const show = () => {
        const s = this.screen("shop");
        this.button(s, "close-button", "✕", () => {
          this.hide();
          resolve();
        });
        el("h2", "screen-title", s, "🛒 Shop");
        el("p", "shop-points", s, `🪙 ${c.points} points`);
        el(
          "p",
          "screen-note",
          s,
          `Win trainer fights (+${POINTS.trainer}) and boss battles (+${POINTS.boss}) to get more points!`,
        );
        const shelf = el("div", "shop-shelf", s);
        const item = (
          cls: string,
          icon: string,
          name: string,
          about: string,
          price: number,
          buy: () => void,
        ) => {
          const tile = el("div", `shop-item ${cls}`, shelf);
          el("div", "shop-icon", tile, icon);
          el("div", "shop-name", tile, name);
          el("div", "shop-about", tile, about);
          const can = c.points >= price;
          const b = this.button(
            tile,
            "big-button shop-buy",
            can ? `🪙 ${price}` : `Need ${price - c.points} more`,
            () => {
              if (c.points < price) {
                return;
              }
              c.points -= price;
              this.sounds.play("win");
              buy();
            },
          );
          b.disabled = !can;
        };
        item(
          "shop-pack",
          "🎁",
          "Booster Pack",
          `${PACKS.cards} cards`,
          POINTS.pack,
          () => {
            c.packs++;
            show();
          },
        );
        item(
          "shop-box",
          "📦",
          "Booster Box",
          "8 packs, bonus cards and a promo",
          POINTS.box,
          () => {
            c.boxes++;
            show();
          },
        );
        item(
          "shop-holo",
          "🌈",
          "Holographic Card",
          "Super rare! Only in the shop",
          POINTS.holo,
          () => {
            void this.holoFilm(s, holo()).then(show);
          },
        );
      };
      show();
    });
  }

  /**
   * A holographic card is found: everything stops, and its film plays — the
   * card flies in shimmering, and its beast comes alive and shows off. Then
   * it's yours.
   */
  private holoFilm(s: HTMLElement, n: number): Promise<void> {
    const critter = cardByNumber(n);
    const scene = sceneOf(critter);
    return new Promise(resolve => {
      const layer = el("div", "holo-film", s);
      new HoloFilm(layer, critter, scene);
      // Into the card: it fills the screen and fades, and the film is behind.
      const door = el("img", "holo-film-door", layer);
      door.src = this.art.url(critter);
      el("div", "holo-film-bar holo-film-top", layer);
      el("div", "holo-film-label", layer, "● HOLO FILM");
      el("h2", "holo-film-title", layer, "HOLOGRAPHIC CARD!");
      const words = el(
        "p",
        "holo-film-name",
        layer,
        `${critter.name} vs ${scene.boss ? "the boss " : ""}${scene.foe.name}!`,
      );
      const bottom = el("div", "holo-film-bar holo-film-bottom", layer);
      const progress = el("div", "holo-film-progress", bottom);
      progress.style.animationDuration = `${HOLO.film}s`;
      const beats: Array<[number, () => void]> = [
        [0.3, () => this.sounds.play("charge")],
        [1.6, () => this.sounds.cry(critter)],
        [2.4, () => words.classList.add("shown")],
        [3.4, () => this.sounds.cry(scene.foe)],
        [5.0, () => this.sounds.play("win")],
      ];
      for (const [at, beat] of beats) {
        window.setTimeout(() => layer.isConnected && beat(), at * 1000);
      }
      window.setTimeout(() => {
        if (!layer.isConnected) {
          return;
        }
        this.button(layer, "big-button holo-film-done", "Awesome! 🌈", () => {
          layer.remove();
          resolve();
        });
      }, HOLO.film * 1000);
    });
  }

  /** A promo card arrives on its own: a spotlight, rays, and just it. */
  /** A God pack! Before its cards are turned over, everyone should know. */
  private godReveal(s: HTMLDivElement): Promise<void> {
    return new Promise(resolve => {
      this.sounds.play("win");
      const layer = el("div", "promo-reveal god-reveal", s);
      el("div", "promo-rays", layer);
      el("h2", "promo-title", layer, "✨ GOD PACK! ✨");
      el("div", "god-burst", layer, "🌟");
      el(
        "p",
        "promo-name",
        layer,
        "Every card in it is a Legendary Mega! Super strong in battle!",
      );
      this.button(layer, "big-button", "Show me!", () => {
        layer.remove();
        resolve();
      });
    });
  }

  private promoReveal(s: HTMLDivElement, n: number): Promise<void> {
    const critter = cardByNumber(n);
    return new Promise(resolve => {
      this.sounds.play("win");
      const layer = el("div", "promo-reveal", s);
      el("div", "promo-rays", layer);
      el("h2", "promo-title", layer, "⭐ PROMO CARD! ⭐");
      const img = el("img", "promo-card", layer);
      img.src = this.art.url(critter);
      img.alt = critter.name;
      el(
        "p",
        "promo-name",
        layer,
        `${critter.name} — only ever found in a booster box!`,
      );
      this.button(layer, "big-button", "Awesome!", () => {
        layer.remove();
        resolve();
      });
    });
  }

  /**
   * The bosses, in a row: the ones beaten, the next one to fight, and the
   * rest locked. Resolves with the one picked, or -1 to go back.
   */
  bosses(c: Collection): Promise<number> {
    return new Promise(resolve => {
      const s = this.screen("bosses");
      this.button(s, "close-button", "✕", () => {
        this.hide();
        resolve(-1);
      });
      el("h2", "screen-title", s, "👹 Boss Battles 👹");
      el(
        "p",
        "screen-note",
        s,
        c.bosses >= BOSSES.length
          ? "You beat every boss! Fight any of them again."
          : "Beat a boss to win its card, 3 packs and 5 Critter Balls!",
      );
      // The streak toward a booster box, as flames out of three.
      const flames = Array.from({length: BOX.streak}, (_, i) =>
        i < c.bossStreak ? "🔥" : "⚫",
      ).join(" ");
      el(
        "p",
        "streak",
        s,
        `${flames}  Win ${BOX.streak} boss battles in a row for a 📦 BOOSTER BOX!`,
      );
      const row = el("div", "boss-row", s);
      BOSSES.forEach((boss, i) => {
        const beaten = i < c.bosses;
        const open = i <= c.bosses;
        const slot = el(
          "div",
          `boss-slot${open ? "" : " locked"}${i === BOSSES.length - 1 ? " final" : ""}`,
          row,
        );
        if (open) {
          const critter = cardByNumber(boss.n);
          const img = el("img", "boss-card", slot);
          img.src = this.art.url(critter);
          img.alt = critter.name;
          el("div", "boss-title", slot, boss.title);
          this.button(
            slot,
            beaten ? "small-button" : "big-button",
            beaten ? "Fight again" : "FIGHT!",
            () => {
              this.hide();
              resolve(i);
            },
          );
          if (beaten) {
            el("span", "boss-beaten", slot, "✔");
          }
        } else {
          el("div", "boss-lock", slot, "🔒");
          el(
            "div",
            "boss-title",
            slot,
            i === BOSSES.length - 1 ? "???" : boss.title,
          );
        }
      });
    });
  }

  /**
   * One player choosing a beast from the cards on this iPad, for a
   * two-player fight. Resolves with its card number, or -1 to go back.
   */
  pickFighter(c: Collection, who: string, side: "p1" | "p2"): Promise<number> {
    return new Promise(resolve => {
      let page = 0;
      const numbers = Object.keys(c.owned)
        .map(Number)
        .sort((a, b) => a - b);
      const show = () => {
        const s = this.screen(`pick-fighter pick-${side}`);
        this.button(s, "close-button", "✕", () => {
          this.hide();
          resolve(-1);
        });
        el("h2", "screen-title", s, `${who}, pick your beast!`);
        const pages = Math.max(1, Math.ceil(numbers.length / PER_PAGE));
        const grid = el("div", "book-grid", s);
        for (const n of numbers.slice(page * PER_PAGE, (page + 1) * PER_PAGE)) {
          const critter = cardByNumber(n);
          const slot = el("button", "slot", grid);
          const img = el("img", "slot-card", slot);
          img.alt = critter.name;
          img.src = this.art.url(critter);
          slot.addEventListener("click", () => {
            this.sounds.unlock();
            this.sounds.cry(critter);
            this.hide();
            resolve(n);
          });
        }
        if (pages > 1) {
          const nav = el("div", "book-nav", s);
          const prev = this.button(nav, "nav-button", "◀", () => {
            page = Math.max(0, page - 1);
            show();
          });
          prev.disabled = page === 0;
          el("span", "book-page", nav, `Page ${page + 1} of ${pages}`);
          const next = this.button(nav, "nav-button", "▶", () => {
            page = Math.min(pages - 1, page + 1);
            show();
          });
          next.disabled = page >= pages - 1;
        }
      };
      show();
    });
  }

  /** The book of all the cards, a page at a time. */
  book(c: Collection): Promise<void> {
    return new Promise(resolve => {
      let page = 0;
      let onlyMine = false;
      const show = () => {
        const s = this.screen("book");
        this.button(s, "close-button", "✕", () => {
          this.hide();
          resolve();
        });
        const ids = Object.keys(c.owned).map(Number);
        const found = ids.filter(n => n <= CARD_COUNT).length;
        const robots = ids.filter(
          n => n > FUTURE.offset && n < FUTURE.offset + CARD_COUNT + 1,
        ).length;
        const promos = ids.filter(
          n => n > PROMO.offset && n < SHINY.offset,
        ).length;
        const shinies = ids.filter(
          n => n > SHINY.offset && n < HOLO.offset,
        ).length;
        const holos = ids.filter(n => n > HOLO.offset).length;
        el(
          "h2",
          "screen-title",
          s,
          `My Cards  ${found} / ${CARD_COUNT}${robots ? `  ·  🤖 ${robots}` : ""}${promos ? `  ·  ⭐ ${promos} promo` : ""}${shinies ? `  ·  ✨ ${shinies} shiny` : ""}${holos ? `  ·  🌈 ${holos} holo` : ""}`,
        );
        const numbers = onlyMine
          ? Object.keys(c.owned)
              .map(Number)
              .sort((a, b) => a - b)
          : Array.from({length: CARD_COUNT}, (_, i) => i + 1);
        const pages = Math.max(1, Math.ceil(numbers.length / PER_PAGE));
        page = Math.min(page, pages - 1);
        const bar = el("div", "book-bar", s);
        this.button(
          bar,
          "small-button",
          onlyMine ? "Show all 1000" : "Only mine",
          () => {
            onlyMine = !onlyMine;
            page = 0;
            show();
          },
        );
        const grid = el("div", "book-grid", s);
        const slots = numbers.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
        // Owned cards are drawn one a frame, so a page appears at once and
        // fills in, rather than freezing while twenty cards are drawn.
        const todo: Array<() => void> = [];
        for (const slotN of slots) {
          // A futuristic card you have shows in its plain card's place, if
          // you haven't got the plain one.
          // So does a shiny one, before even a futuristic one.
          const robot =
            slotN <= CARD_COUNT && (c.owned[slotN + FUTURE.offset] ?? 0) > 0;
          const shiny =
            slotN <= CARD_COUNT && (c.owned[slotN + SHINY.offset] ?? 0) > 0;
          const holo =
            slotN <= CARD_COUNT && (c.owned[slotN + HOLO.offset] ?? 0) > 0;
          const n =
            (c.owned[slotN] ?? 0) > 0
              ? slotN
              : holo
                ? slotN + HOLO.offset
                : shiny
                  ? slotN + SHINY.offset
                  : robot
                    ? slotN + FUTURE.offset
                    : slotN;
          const count = c.owned[n] ?? 0;
          if (count === 0) {
            const slot = el("div", "slot slot-empty", grid);
            el("span", "slot-number", slot, `#${n}`);
            el("span", "slot-mystery", slot, "?");
            continue;
          }
          const slot = el("button", "slot", grid);
          const img = el("img", "slot-card", slot);
          img.alt = "";
          if (n === c.active) {
            el("span", "slot-active", slot, "⭐");
          } else if (c.team.includes(n)) {
            el("span", "slot-active", slot, "👥");
          }
          if (count > 1) {
            el("span", "slot-count", slot, `×${count}`);
          }
          if (holo || n > HOLO.offset) {
            el("span", "slot-robot slot-holo", slot, "🌈");
          } else if (shiny || n > SHINY.offset) {
            el("span", "slot-robot slot-shiny", slot, "✨");
          } else if (robot || (n > FUTURE.offset && n < PROMO.offset)) {
            el("span", "slot-robot", slot, "🤖");
          }
          const critter = cardByNumber(n);
          todo.push(() => {
            img.src = this.art.url(critter);
          });
          slot.addEventListener("click", () => {
            this.sounds.unlock();
            this.sounds.play("tap");
            void this.details(critter, c).then(show);
          });
        }
        const drawNext = () => {
          const job = todo.shift();
          if (job && grid.isConnected) {
            job();
            requestAnimationFrame(drawNext);
          }
        };
        requestAnimationFrame(drawNext);
        const nav = el("div", "book-nav", s);
        const prev = this.button(nav, "nav-button", "◀", () => {
          page = Math.max(0, page - 1);
          show();
        });
        prev.disabled = page === 0;
        el("span", "book-page", nav, `Page ${page + 1} of ${pages}`);
        const next = this.button(nav, "nav-button", "▶", () => {
          page = Math.min(pages - 1, page + 1);
          show();
        });
        next.disabled = page >= pages - 1;
      };
      show();
    });
  }

  /** One card, big, with everything about it. */
  details(critter: Critter, c: Collection): Promise<void> {
    return new Promise(resolve => {
      const layer = el("div", "detail", this.root);
      const box = el("div", "detail-box", layer);
      const close = () => {
        layer.remove();
        resolve();
      };
      this.button(box, "close-button", "✕", close);
      new LiveCard(box, critter, this.art, "detail-card");
      const info = el("div", "detail-info", box);
      const n = cardId(critter);
      const rarity = rarityOf(critter);
      el("h2", "detail-name", info, critter.name);
      const stars = el(
        "div",
        "detail-rarity",
        info,
        `${critter.promo ? `#P${critter.promo}` : `#${cardNumber(critter)}`} · ${RARITY_STARS[rarity]} ${critter.promo ? "⭐ Promo card" : `${critter.holo ? "🌈 Holo " : ""}${critter.shiny ? "✨ Shiny " : ""}${critter.future ? "🤖 Futuristic" : RARITY[rarity]}`}`,
      );
      stars.style.color = RARITY_COLOUR[rarity];
      const stats = statsOf(critter);
      const rows: Array<[string, string]> = [
        ["Kind", `${KIND_ICON[critter.kind]} ${KIND_NAME[critter.kind]}`],
        ["Height", `${critter.height} m`],
        ["Weight", `${critter.weight} kg`],
        ["Lives in", critter.home],
        ["Health", `❤️ ${stats.puff} HP`],
        ["Attack", `⚔️ ${stats.power} ATK`],
        ["You have", `${c.owned[n] ?? 0}`],
      ];
      const table = el("div", "detail-table", info);
      for (const [k, v] of rows) {
        el("span", "detail-key", table, k);
        el("span", "detail-value", table, v);
      }
      el("p", "detail-blurb", info, critter.blurb);
      // The cards it goes with: a connecting set side by side, so its picture
      // joins up, or both sides of a perspective pair.
      const link =
        critter.future || critter.promo || critter.shiny
          ? undefined
          : linkOf(n);
      const pair =
        critter.future || critter.promo || critter.shiny
          ? undefined
          : pairOf(n);
      const set = link ? link.cards : pair ? PAIRS[pair.pair] : undefined;
      if (set) {
        el(
          "div",
          "detail-key",
          info,
          link
            ? "🔗 Connecting cards: put all 3 side by side!"
            : "👀 Perspective cards: the same place from both sides!",
        );
        const row = el("div", link ? "detail-set joined" : "detail-set", info);
        for (const m of set) {
          const im = el("img", "detail-set-card", row);
          im.src = this.art.url(cardByNumber(m));
          im.alt = "";
          if (!(c.owned[m] ?? 0)) {
            im.classList.add("missing");
          }
        }
      }
      const moves = el("div", "detail-moves", info);
      for (const m of critter.moves) {
        el("div", "detail-move", moves, `${m.icon} ${m.name}`);
      }
      // Your team: put this one on it, or make it the leader.
      const owned = (c.owned[n] ?? 0) > 0;
      const onTeam = c.team.includes(n);
      if (owned && !onTeam) {
        const full = c.team.length >= TEAM.size;
        const last = full ? cardByNumber(c.team[c.team.length - 1]) : null;
        this.button(
          info,
          "big-button",
          last
            ? `👥 Put on my team (swap for ${last.name})`
            : "👥 Put on my team",
          () => {
            join(c, n);
            this.sounds.cry(critter);
            close();
          },
        );
      }
      if (owned && c.active !== n) {
        this.button(info, "small-button", "⭐ Make team leader", () => {
          lead(c, n);
          this.sounds.cry(critter);
          close();
        });
      }
      if (critter.holo && owned) {
        this.button(info, "small-button", "🎬 Watch its film", () => {
          void this.holoFilm(this.root, n);
        });
      }
      if (c.active === n) {
        el("div", "detail-active", info, "⭐ Your team leader: goes out first");
      } else if (onTeam) {
        el("div", "detail-active", info, "👥 On your team");
      }
    });
  }
}
