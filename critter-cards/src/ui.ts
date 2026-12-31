import {ITEMS, type ItemId} from "./config";
import {ProgressBar} from "../../shared/progressBar";
import {SoundButton} from "../../shared/soundButton";
import type {Sounds} from "./audio";
import type {CardArt} from "./cards";
import {CRITTERS, KIND_ICON, atForm, type Critter, type Move} from "./critters";

// Everything on screen that isn't the 3D world: the pick screen, the puff
// panels, the moves, the message banner, the numbers that pop off a hit, and
// the "you won" card.

export type Side = "player" | "foe" | "ally";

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

function css(colour: number): string {
  return `#${colour.toString(16).padStart(6, "0")}`;
}

interface Panel {
  root: HTMLDivElement;
  name: HTMLDivElement;
  owner: HTMLDivElement;
  fill: HTMLDivElement;
  num: HTMLDivElement;
}

export interface ResultChoice {
  id: string;
  label: string;
  /** The big, obvious one. */
  main?: boolean;
}

export class UI {
  readonly root: HTMLDivElement;
  private readonly pick: HTMLDivElement;
  private readonly pickCards: HTMLDivElement;
  private readonly pickGo: HTMLButtonElement;
  private readonly pickNote: HTMLDivElement;
  private readonly hud: HTMLDivElement;
  private readonly panels: Record<Side, Panel>;
  private readonly round: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly moves: HTMLDivElement;
  private readonly turn: HTMLDivElement;
  private readonly moveButtons: Array<HTMLButtonElement> = [];
  private readonly charge: ProgressBar;
  private readonly result: HTMLDivElement;
  private readonly popups: HTMLDivElement;

  constructor(
    mount: HTMLElement,
    private readonly art: CardArt,
    private readonly sounds: Sounds,
    muted: boolean,
    onMute: (muted: boolean) => void,
  ) {
    this.root = el("div", "ui", mount);

    // ---- pick screen
    this.pick = el("div", "pick hidden", this.root);
    el("h1", "pick-title", this.pick, "Pick your beast!");
    this.pickCards = el("div", "pick-cards", this.pick);
    this.pickGo = el("button", "big-button pick-go hidden", this.pick);
    this.pickNote = el("div", "pick-note", this.pick);

    // ---- battle HUD
    this.hud = el("div", "hud hidden", this.root);
    const makePanel = (side: Side): Panel => {
      const root = el("div", `panel panel-${side}`, this.hud);
      const top = el("div", "panel-top", root);
      const name = el("div", "panel-name", top);
      const owner = el("div", "panel-owner", top);
      const track = el("div", "puff-track", root);
      const fill = el("div", "puff-fill", track);
      const num = el("div", "puff-num", root);
      return {root, name, owner, fill, num};
    };
    this.panels = {
      player: makePanel("player"),
      foe: makePanel("foe"),
      ally: makePanel("ally"),
    };
    this.panels.ally.root.classList.add("hidden");
    this.round = el("div", "round", this.hud);
    this.banner = el("div", "banner hidden", this.hud);
    this.moves = el("div", "moves hidden", this.hud);
    this.turn = el("div", "turn hidden", this.hud);
    for (let i = 0; i < 4; i++) {
      const b = el("button", "move", this.moves);
      this.moveButtons.push(b);
    }
    this.charge = new ProgressBar({
      label: "",
      width: 110,
      fillColour: "#ffd257",
      doneColour: "#ffe14a",
    });
    this.charge.root.classList.add("move-charge");

    // ---- end of a battle
    this.result = el("div", "result hidden", this.root);

    this.popups = el("div", "popups", this.root);

    const sound = new SoundButton({
      muted,
      className: "sound",
      onToggle: m => {
        this.sounds.unlock();
        onMute(m);
      },
    });
    this.root.appendChild(sound.root);
  }

  /** Shows the five cards and waits for one to be picked. */
  choose(
    savedId: string | undefined,
    trophies: number,
    formOf: (id: string) => number,
  ): Promise<Critter> {
    this.hud.classList.add("hidden");
    this.result.classList.add("hidden");
    this.pick.classList.remove("hidden");
    this.pickCards.replaceChildren();
    this.pickGo.classList.add("hidden");
    this.pickNote.textContent =
      trophies > 0
        ? `🏆 × ${trophies}  You've beaten every trainer ${trophies === 1 ? "once" : `${trophies} times`}!`
        : "Tap a card to look at it.";

    return new Promise(resolve => {
      let chosen: Critter | undefined;
      const buttons: Array<HTMLButtonElement> = [];
      const select = (critter: Critter, button: HTMLButtonElement) => {
        chosen = critter;
        for (const b of buttons) {
          b.classList.toggle("chosen", b === button);
          b.classList.toggle("dim", b !== button);
        }
        this.pickGo.textContent = `I pick ${critter.name}!`;
        this.pickGo.style.background = css(critter.colour);
        this.pickGo.classList.remove("hidden");
      };
      // Each card shows its beast in the form it has reached so far.
      for (const base of CRITTERS) {
        const critter = atForm(base, formOf(base.id));
        const b = el("button", "pick-card", this.pickCards);
        b.setAttribute("aria-label", critter.name);
        const img = el("img", "", b);
        img.src = this.art.url(critter);
        img.alt = critter.name;
        img.draggable = false;
        if (critter.id === savedId) {
          el("div", "pick-badge", b, "Your beast");
        }
        b.addEventListener("click", () => {
          this.sounds.unlock();
          this.sounds.cry(critter);
          select(critter, b);
        });
        buttons.push(b);
        if (critter.id === savedId) {
          select(critter, b);
        }
      }
      this.pickGo.onclick = () => {
        if (!chosen) {
          return;
        }
        this.sounds.unlock();
        this.sounds.play("pick");
        this.pick.classList.add("hidden");
        resolve(chosen);
      };
    });
  }

  showBattle(
    player: Critter,
    foe: Critter,
    trainer: string,
    round: number,
    rounds: number,
  ): void {
    this.hud.classList.remove("hidden");
    this.result.classList.add("hidden");
    const fill = (side: Side, critter: Critter, owner: string) => {
      const p = this.panels[side];
      p.name.textContent = `${KIND_ICON[critter.kind]} ${critter.name}`;
      p.owner.textContent = owner;
      p.root.style.setProperty("--critter", css(critter.colour));
      p.root.classList.add("hidden");
    };
    fill("player", player, "You");
    this.panels.ally.root.classList.add("hidden");
    fill("foe", foe, trainer);
    this.round.textContent = `Fight ${round + 1} of ${rounds}`;
    this.moves.classList.add("hidden");
  }

  /** Player 2's panel, under Player 1's, when two players team up. */
  showAlly(critter: Critter): void {
    const p = this.panels.ally;
    p.name.textContent = `${KIND_ICON[critter.kind]} ${critter.name}`;
    p.owner.textContent = "Player 2";
    p.root.style.setProperty("--critter", css(critter.colour));
    p.root.classList.add("hidden");
  }

  /** A new name on a panel, when the beast in it evolves. */
  renamePanel(side: Side, critter: Critter): void {
    const p = this.panels[side];
    p.name.textContent = `${KIND_ICON[critter.kind]} ${critter.name}`;
    p.root.style.setProperty("--critter", css(critter.colour));
  }

  /** The great warning that a boss is coming. */
  bossWarning(name: string, title: string): void {
    const w = el("div", "boss-warning", this.root);
    el("div", "boss-warning-top", w, "⚠️ BOSS BATTLE ⚠️");
    el("div", "boss-warning-name", w, name);
    el("div", "boss-warning-title", w, title);
    window.setTimeout(() => w.remove(), 2600);
  }

  /** The great gold sign that a rare beast has made this an Epic Battle. */
  epicBanner(name: string): void {
    const w = el("div", "boss-warning epic-warning", this.root);
    el("div", "boss-warning-top", w, "⚡ EPIC BATTLE ⚡");
    el("div", "boss-warning-name", w, name);
    el("div", "boss-warning-title", w, "A super rare beast is here!");
    window.setTimeout(() => w.remove(), 2600);
  }

  /** The foe's panel as a boss's: wide, across the top, in red. */
  setBoss(on: boolean): void {
    this.panels.foe.root.classList.toggle("panel-boss", on);
  }

  /** The little label at the top: which fight, or how many balls. */
  setRound(text: string): void {
    this.round.textContent = text;
  }

  /** Clears the battle screens away, for the menus. */
  hideAll(): void {
    this.hud.classList.add("hidden");
    this.result.classList.add("hidden");
    this.pick.classList.add("hidden");
  }

  showPanel(side: Side): void {
    this.panels[side].root.classList.remove("hidden");
  }

  setPuff(side: Side, puff: number, max: number): void {
    const p = this.panels[side];
    const f = Math.max(0, puff / max);
    p.fill.style.width = `${f * 100}%`;
    p.fill.style.background =
      f > 0.5 ? "#5fd35a" : f > 0.25 ? "#ffc53d" : "#ff5a4a";
    p.num.textContent = `${Math.max(0, Math.ceil(puff))} / ${max}`;
    if (f < 1) {
      p.root.classList.remove("bump");
      // Read layout so the animation restarts on every hit, not just the first.
      void p.root.offsetWidth;
      p.root.classList.add("bump");
    }
  }

  say(text: string): void {
    this.banner.textContent = text;
    this.banner.classList.remove("hidden");
  }

  /** Who a panel's beast belongs to: "You", a trainer, a player. */
  setOwner(side: Side, owner: string): void {
    this.panels[side].owner.textContent = owner;
  }

  /** Whose turn it is, over the moves, in a two-player fight. */
  setTurn(who: string | null, side: "p1" | "p2" = "p1"): void {
    this.turn.classList.toggle("hidden", who === null);
    this.turn.className = who === null ? "turn hidden" : `turn turn-${side}`;
    this.turn.textContent = who === null ? "" : `${who}'s turn!`;
  }

  hush(): void {
    this.banner.classList.add("hidden");
  }

  /**
   * Shows the three moves and waits for one to be tapped. The super move is
   * greyed out until it has charged up, with a bar showing how far it has got.
   */
  chooseMove(
    critter: Critter,
    charge: number,
    needed: number,
    balls?: number,
    bag?: Record<string, number>,
  ): Promise<Move | "ball" | {item: ItemId}> {
    this.hush();
    this.moves.classList.remove("hidden");
    const ready = charge >= needed;
    return new Promise(resolve => {
      this.bagButton(bag, item => {
        this.moves.classList.add("hidden");
        resolve({item});
      });
      critter.moves.forEach((move, i) => {
        const b = this.moveButtons[i];
        b.replaceChildren();
        b.className = `move move-${move.power}`;
        el("span", "move-icon", b, move.icon);
        el("span", "move-name", b, move.name);
        b.style.setProperty("--critter", css(critter.colour));
        b.disabled = false;
        if (move.power === "superMove") {
          this.charge.set(charge / needed);
          b.appendChild(this.charge.root);
          b.classList.toggle("ready", ready);
          b.disabled = !ready;
        }
        b.onclick = () => {
          if (b.disabled) {
            return;
          }
          this.sounds.unlock();
          this.sounds.play("tap");
          this.moves.classList.add("hidden");
          resolve(move);
        };
      });
      this.ballButton(balls, () => resolve("ball"));
    });
  }

  /**
   * The bag, beside the moves when there is anything in it: tap it to see
   * the items, and tap one to use it instead of a move.
   */
  private bagButton(
    bag: Record<string, number> | undefined,
    onUse: (item: ItemId) => void,
  ): void {
    this.hud.querySelector(".bag-button")?.remove();
    this.hud.querySelector(".bag-panel")?.remove();
    const have = (Object.keys(ITEMS) as Array<ItemId>).filter(
      id => (bag?.[id] ?? 0) > 0,
    );
    if (!bag || have.length === 0) {
      return;
    }
    const b = el("button", "bag-button", this.moves, "🎒");
    b.onclick = () => {
      this.sounds.unlock();
      this.sounds.play("tap");
      const panel = el("div", "bag-panel", this.hud);
      el("div", "bag-title", panel, "🎒 Your bag");
      for (const id of have) {
        const item = ITEMS[id];
        const use = el("button", "bag-item", panel);
        el("span", "bag-icon", use, item.icon);
        el("span", "bag-name", use, `${item.name} × ${bag[id]}`);
        el("span", "bag-about", use, item.about);
        use.onclick = () => {
          this.sounds.play("tap");
          panel.remove();
          b.remove();
          onUse(id);
        };
      }
      const back = el("button", "bag-back", panel, "Back");
      back.onclick = () => panel.remove();
    };
  }

  /** Only the Critter Ball button, for a wild beast too worn out to fight. */
  chooseBall(balls: number): Promise<void> {
    this.moves.classList.remove("hidden");
    for (const b of this.moveButtons) {
      b.className = "move hidden";
    }
    return new Promise(resolve => {
      this.ballButton(balls, () => resolve());
    });
  }

  /** The fourth button, in a fight with a wild beast. */
  private ballButton(balls: number | undefined, onThrow: () => void): void {
    const b = this.moveButtons[3];
    if (balls === undefined) {
      b.className = "move hidden";
      return;
    }
    b.replaceChildren();
    b.className = "move move-ball";
    el("span", "move-icon", b, "🔮");
    el("span", "move-name", b, "Critter Ball");
    el("span", "move-count", b, `× ${balls}`);
    b.disabled = balls <= 0;
    b.onclick = () => {
      if (b.disabled) {
        return;
      }
      this.sounds.unlock();
      this.sounds.play("tap");
      this.moves.classList.add("hidden");
      onThrow();
    };
  }

  /** A number or a word that jumps off a critter and floats away. */
  popup(text: string, x: number, y: number, kind: "hit" | "super"): void {
    const p = el("div", `popup popup-${kind}`, this.popups, text);
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    window.setTimeout(() => p.remove(), 1400);
  }

  /** The card at the end of a battle. Resolves with the id of the button. */
  showResult(
    title: string,
    line: string,
    critter: Critter,
    choices: ReadonlyArray<ResultChoice>,
  ): Promise<string> {
    this.moves.classList.add("hidden");
    this.hush();
    this.result.replaceChildren();
    this.result.classList.remove("hidden");
    const box = el("div", "result-box", this.result);
    el("h2", "result-title", box, title);
    const img = el("img", "result-card", box);
    img.src = this.art.url(critter);
    img.alt = "";
    el("p", "result-line", box, line);
    const row = el("div", "result-buttons", box);
    return new Promise(resolve => {
      for (const choice of choices) {
        const b = el(
          "button",
          choice.main ? "big-button" : "small-button",
          row,
          choice.label,
        );
        b.addEventListener("click", () => {
          this.sounds.unlock();
          this.sounds.play("tap");
          this.result.classList.add("hidden");
          resolve(choice.id);
        });
      }
    });
  }
}
