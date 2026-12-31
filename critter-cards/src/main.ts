import "./style.css";
import {Clock} from "./anim";
import {Sounds} from "./audio";
import {Battle, isEpic, type BossFight, type Trainer} from "./battle";
import {CardArt} from "./cards";
import {
  BATTLE,
  BOSS,
  BOX,
  EVOLVE,
  FUTURE,
  GOD,
  HOLO,
  HUNT,
  ITEMS,
  PACKS,
  POINTS,
  SHINY,
  type ItemId,
} from "./config";
import {
  CRITTERS,
  SPECIES,
  atForm,
  cardNumber,
  critterById,
  type Critter,
} from "./critters";
import {
  BOSSES,
  CARD_COUNT,
  cardByNumber,
  cardId,
  futurize,
  holofy,
  shinify,
  randomCard,
  specialCard,
  randomPromo,
  statsOf,
} from "./dex";
import {Menu} from "./menu";
import {load, save, type SaveData} from "./save";
import {Explore} from "./explore";
import {codeKey, makeCode, readCode} from "./gift";
import {evolved as evolvedInTeam, tidyTeam} from "./team";
import {Stage} from "./stage";
import {UI} from "./ui";

// Critter Cards. Pick a starter, then: fight the trainers to win booster packs
// and Critter Balls, hunt wild beasts in the darkness city and catch them,
// open packs for new cards, and fill a book of a thousand. A beast evolves,
// and Mega Evolves, as it wins.

class Game {
  readonly stage: Stage;
  readonly clock = new Clock();
  readonly sounds = new Sounds();
  readonly ui: UI;
  readonly menu: Menu;
  readonly art = new CardArt();
  readonly data: SaveData;
  battle?: Battle;
  /** The land you walk in to hunt, made the first time. */
  explore: Explore | undefined;
  /** Player 2's beast, while two players are teamed up. */
  private partner: Critter | undefined;
  /** The real-time loop; tests stop it and call `step` themselves. */
  running = true;
  private last = performance.now();

  constructor(mount: HTMLElement) {
    this.data = load();
    this.sounds.setMuted(this.data.muted);
    this.stage = new Stage(mount);
    this.stage.onThunder = () => this.sounds.play("thunder");
    this.ui = new UI(mount, this.art, this.sounds, this.data.muted, muted => {
      this.sounds.setMuted(muted);
      this.data.muted = muted;
      save(this.data);
    });
    this.menu = new Menu(this.ui.root, this.art, this.sounds);
    // The first touch anywhere is the one that lets iPad Safari play sound.
    window.addEventListener("pointerdown", () => this.sounds.unlock(), {
      once: true,
    });
    requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.running) {
      this.step(dt);
    }
    requestAnimationFrame(this.tick);
  };

  step(dt: number): void {
    // Slow motion slows everything: the battle, the beasts, every spark.
    const scaled = dt * this.clock.speed(dt);
    this.clock.update(scaled);
    this.stage.update(scaled);
    this.stage.render();
  }

  /** Puts a card in the book, and says whether it is a new one. */
  own(n: number): boolean {
    const had = this.data.owned[n] ?? 0;
    this.data.owned[n] = had + 1;
    return had === 0;
  }

  async play(): Promise<void> {
    this.adoptOldSave();
    if (!this.data.active) {
      const starter = await this.ui.choose(undefined, 0, () => 0);
      const n = cardNumber(starter);
      this.own(n);
      this.data.active = n;
      this.data.packs += PACKS.start;
      this.data.balls += HUNT.startBalls;
      save(this.data);
    }
    await this.giftFromLink();
    for (;;) {
      // A save from before teams gets one; new cards fill empty places.
      tidyTeam(this.data);
      save(this.data);
      this.ui.hideAll();
      this.stage.setMood("dark");
      const choice = await this.menu.home(this.data);
      if (choice === "boss") {
        const i = await this.menu.bosses(this.data);
        if (i >= 0) {
          await this.bossFight(i);
        }
      } else if (choice === "versus") {
        await this.together();
      } else if (choice === "fight") {
        await this.ladder();
      } else if (choice === "hunt") {
        await this.hunt();
      } else if (choice === "shop") {
        await this.menu.shop(this.data, () => this.buyHolo());
      } else if (choice === "packs") {
        await this.menu.packs(
          this.data,
          set => this.openPack(set),
          set => this.openBox(set),
          {
            send: k => this.sendGift(k),
            receive: code => this.receiveGift(code),
          },
        );
      } else {
        await this.menu.book(this.data);
      }
      save(this.data);
    }
  }

  /**
   * A holographic card from the shop: any card, more often a rare one, made
   * holo. The points are already spent.
   */
  private buyHolo(): number {
    const n = randomCard(PACKS.luckyOdds) + HOLO.offset;
    this.own(n);
    save(this.data);
    return n;
  }

  /** Packs out of your game, into a code for a friend. */
  private sendGift(packs: number): string {
    const k = Math.min(packs, this.data.packs);
    this.data.packs -= k;
    const code = makeCode(k);
    // Your own code can't come back to you.
    this.data.redeemed.push(codeKey(code));
    save(this.data);
    return code;
  }

  /** A friend's code: its packs, once; 0 if not real, -1 if opened already. */
  private receiveGift(code: string): number {
    const packs = readCode(code);
    if (packs <= 0) {
      return 0;
    }
    const key = codeKey(code);
    if (this.data.redeemed.includes(key)) {
      return -1;
    }
    this.data.redeemed.push(key);
    this.data.packs += packs;
    save(this.data);
    return packs;
  }

  /** A gift link opened the game: open it, and take it off the address. */
  private async giftFromLink(): Promise<void> {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("gift");
    if (!code) {
      return;
    }
    url.searchParams.delete("gift");
    window.history.replaceState(null, "", url.toString());
    await this.menu.giftArrived(this.receiveGift(code));
  }

  /** A save from before the card book: give its starter back as a card. */
  private adoptOldSave(): void {
    if (this.data.active || !this.data.picked) {
      return;
    }
    const starter = critterById(this.data.picked);
    if (!starter) {
      return;
    }
    const n = cardNumber(atForm(starter, this.formFromWins(starter.id)));
    this.own(n);
    this.data.active = n;
    this.data.packs += PACKS.start;
    this.data.balls += HUNT.startBalls;
    save(this.data);
  }

  private openPack(set: number): {
    cards: Array<{n: number; isNew: boolean}>;
    god: boolean;
  } {
    this.data.packs--;
    // A God pack: one owed (a present, or from a box), or by sheer luck.
    let god = Math.random() < GOD.chance;
    if (this.data.godPacks > 0) {
      this.data.godPacks--;
      god = true;
    }
    if (god) {
      const cards = this.godPack(set).map(n => ({n, isNew: this.own(n)}));
      save(this.data);
      return {cards, god};
    }
    const cards = [];
    for (let i = 0; i < PACKS.cards; i++) {
      const lucky = i === PACKS.cards - 1;
      let n = randomCard(lucky ? PACKS.luckyOdds : PACKS.odds, set);
      // Sometimes the first card is a connecting or a perspective one.
      if (i === 0 && Math.random() < PACKS.specialChance) {
        n = specialCard(set) ?? n;
      }
      // Now and then, a futuristic one: a robot from the future.
      if (Math.random() < (lucky ? FUTURE.luckyChance : FUTURE.packChance)) {
        n += FUTURE.offset;
      }
      // And now and then a shiny one, in colours of its own.
      if (Math.random() < (lucky ? SHINY.luckyChance : SHINY.packChance)) {
        n += SHINY.offset;
      }
      cards.push({n, isNew: this.own(n)});
    }
    save(this.data);
    return {cards, god};
  }

  /**
   * What is in a God pack: nothing but Legendary Megas, the strongest a card
   * can be short of the one Mythic, so whichever you pick wins fights. The
   * last is futuristic as well — or, now and then, the Mythic itself.
   */
  private godPack(set: number): Array<number> {
    const cards: Array<number> = [];
    for (let i = 0; i < PACKS.cards; i++) {
      const last = i === PACKS.cards - 1;
      if (last && Math.random() < GOD.mythicChance) {
        cards.push(CARD_COUNT);
        continue;
      }
      // Any Legendary, grown to its Mega form, which is Legendary too.
      const mega = cardNumber(
        atForm(cardByNumber(randomCard([0, 0, 0, 1, 0], set)), 2),
      );
      // The first is shiny, the last futuristic.
      cards.push(
        last ? mega + FUTURE.offset : i === 0 ? mega + SHINY.offset : mega,
      );
    }
    return cards;
  }

  /**
   * A booster box: a pile of packs, and five bonus cards straight away — the
   * first Legendary or better, and one of them futuristic.
   */
  private openBox(set: number): {
    promo: number;
    cards: Array<{n: number; isNew: boolean}>;
  } {
    this.data.boxes--;
    this.data.packs += BOX.packs;
    // One of the box's packs is a God pack.
    this.data.godPacks += GOD.perBox;
    const robot = Math.floor(Math.random() * BOX.bonus.length);
    const cards = BOX.bonus.map((rarity, i) => {
      const odds = [0, 0, 0, 0, 0];
      odds[rarity] = 1;
      let n = randomCard(odds, set);
      if (i === robot) {
        n += FUTURE.offset;
      } else if (i === (robot + 1) % BOX.bonus.length) {
        // And another is shiny.
        n += SHINY.offset;
      }
      return {n, isNew: this.own(n)};
    });
    // And the promo card: never in a pack, only here.
    const promo = randomPromo(this.data.owned);
    this.own(promo);
    save(this.data);
    return {promo, cards};
  }

  /** The form a species has earned by winning, from 0 to 2. */
  private formFromWins(id: string): number {
    const wins = this.data.wins[id] ?? 0;
    if (wins >= EVOLVE.winsToMega) {
      return 2;
    }
    return wins >= EVOLVE.winsToEvolve ? 1 : 0;
  }

  /**
   * After a win: count it, and if that is enough, evolve your beast there and
   * then. Says what happened, for the result card.
   */
  private async afterWin(battle: Battle, mine: Critter): Promise<string> {
    this.data.wins[mine.id] = (this.data.wins[mine.id] ?? 0) + 1;
    const form = this.formFromWins(mine.id);
    if (form <= mine.form) {
      return "";
    }
    const before = mine.name;
    await battle.evolve(form);
    const plain = atForm(mine, form);
    const robot = mine.future ? futurize(plain) : plain;
    // A shiny beast stays shiny as it grows.
    const shone = mine.shiny ? shinify(robot) : robot;
    // And a holo one stays holo.
    const evolved = mine.holo ? holofy(shone) : shone;
    const n = cardId(evolved);
    this.own(n);
    // Its new card takes its old one's place on the team.
    evolvedInTeam(this.data, cardId(mine), n);
    save(this.data);
    return form === 2
      ? `${before} Mega Evolved into ${evolved.name}! `
      : `${before} evolved into ${evolved.name}! `;
  }

  private newBattle(
    foe: Critter,
    trainer: Trainer,
    wild: boolean,
    boss?: BossFight,
    mine = cardByNumber(this.data.active),
    versus = false,
  ): Battle {
    // The rest of your team waits its turn; two players bring one each.
    const partner = versus ? undefined : this.partner;
    const bench =
      versus || partner
        ? []
        : this.data.team
            .filter(n => n !== this.data.active)
            .map(n => cardByNumber(n));
    this.ui.showBattle(mine, foe, trainer.name, 0, 1);
    if (partner) {
      this.ui.showAlly(partner);
      this.ui.setOwner("player", "Player 1");
    }
    // A cute first-form beast is met in a sunny meadow; anything fierce, and
    // every boss, in the darkness city.
    // An Epic Battle's storm needs the city's roofs to strike, so a rare
    // beast on your team takes the fight there too.
    const epic =
      isEpic(foe) ||
      isEpic(mine) ||
      (!versus && this.data.team.some(n => isEpic(cardByNumber(n))));
    const cute = foe.form === 0 && !foe.future && !foe.promo && !boss && !epic;
    this.stage.setMood(cute ? "calm" : "dark");
    if (versus) {
      this.ui.setOwner("player", "Player 1");
    }
    this.ui.setBoss(boss !== undefined);
    return new Battle(
      this.stage,
      this.clock,
      this.ui,
      this.sounds,
      this.art,
      mine,
      foe,
      trainer,
      wild
        ? {
            balls: () => this.data.balls,
            useBall: () => {
              this.data.balls--;
              this.ui.setRound(`🔮 × ${this.data.balls}`);
              save(this.data);
            },
          }
        : undefined,
      boss,
      versus,
      bench,
      versus
        ? undefined
        : {
            items: this.data.items,
            use: id => {
              this.data.items[id] = Math.max(0, (this.data.items[id] ?? 0) - 1);
              save(this.data);
            },
          },
      partner,
    );
  }

  /**
   * The 2 Players menu: team up against the trainers or a boss — Player 1
   * with their team leader, Player 2 with any card they pick — fight each
   * other, or open packs taking turns.
   */
  private async together(): Promise<void> {
    for (;;) {
      const mode = await this.menu.together();
      if (mode === "back") {
        return;
      }
      if (mode === "versus") {
        await this.versus();
        continue;
      }
      if (mode === "packs") {
        await this.menu.packs(
          this.data,
          set => this.openPack(set),
          set => this.openBox(set),
          {
            send: k => this.sendGift(k),
            receive: code => this.receiveGift(code),
          },
          true,
        );
        save(this.data);
        continue;
      }
      const two = await this.menu.pickFighter(this.data, "Player 2", "p2");
      if (two < 0) {
        continue;
      }
      this.partner = cardByNumber(two);
      try {
        if (mode === "trainers") {
          await this.ladder();
        } else {
          const i = await this.menu.bosses(this.data);
          if (i >= 0) {
            await this.bossFight(i);
          }
        }
      } finally {
        this.partner = undefined;
      }
      save(this.data);
    }
  }

  /**
   * Two players on one iPad. Each picks a beast from the cards here, then
   * they take turns; rematches keep the same beasts.
   */
  private async versus(): Promise<void> {
    for (;;) {
      const one = await this.menu.pickFighter(this.data, "Player 1", "p1");
      if (one < 0) {
        return;
      }
      const two = await this.menu.pickFighter(this.data, "Player 2", "p2");
      if (two < 0) {
        return;
      }
      for (;;) {
        const p1 = cardByNumber(one);
        const p2 = cardByNumber(two);
        const trainer: Trainer = {
          name: "Player 2",
          form: p2.form,
          puff: statsOf(p2).puff,
          hitScale: 1,
        };
        const battle = this.newBattle(p2, trainer, false, undefined, p1, true);
        this.ui.setRound("👫 2 Players");
        this.battle = battle;
        const outcome = await battle.run();
        const winner = outcome === "won" ? "Player 1" : "Player 2";
        const [w, l] = outcome === "won" ? [p1, p2] : [p2, p1];
        const loser = outcome === "won" ? "Player 2" : "Player 1";
        this.sounds.play("win");
        await battle.celebrate(outcome === "won" ? "player" : "foe");
        const choice = await this.ui.showResult(
          `🏆 ${winner} wins! 🏆`,
          `${winner}'s ${w.name} beat ${loser}'s ${l.name}!`,
          w,
          [
            {id: "again", label: "Rematch!", main: true},
            {id: "new", label: "Pick new beasts"},
            {id: "home", label: "Home"},
          ],
        );
        battle.dispose();
        this.ui.setTurn(null);
        if (choice === "home") {
          return;
        }
        if (choice === "new") {
          break;
        }
      }
    }
  }

  /** One fight against each of the other four starters, getting harder. */
  private async ladder(): Promise<void> {
    const mine = () => cardByNumber(this.data.active);
    const others = shuffle(CRITTERS.filter(c => c.id !== mine().id));
    const rounds = BATTLE.trainers.length;
    let round = 0;
    while (round < rounds) {
      const trainer: Trainer = BATTLE.trainers[round];
      const foe = atForm(others[round % others.length], trainer.form);
      const battle = this.newBattle(foe, trainer, false);
      this.ui.setRound(`Fight ${round + 1} of ${rounds}`);
      this.battle = battle;
      const outcome = await battle.run();
      const me = battle.mine;
      if (outcome === "won") {
        this.sounds.play("win");
        await battle.celebrate();
        const evolved = await this.afterWin(battle, me);
        round++;
        this.data.packs += PACKS.perWin;
        this.data.balls += HUNT.ballsPerWin;
        this.data.points += POINTS.trainer;
        const prize = `You won a booster pack 🎁, ${HUNT.ballsPerWin} Critter Balls 🔮 and ${POINTS.trainer} points 🪙!`;
        if (round === rounds) {
          this.data.trophies++;
          this.data.packs += PACKS.forChampion;
          this.data.points += POINTS.champion;
          // Beating all four trainers earns a booster box too.
          this.data.boxes++;
          save(this.data);
          await this.ui.showResult(
            "🏆 Champion! 🏆",
            `${evolved}${battle.mine.name} crushed every trainer! You win ${PACKS.forChampion + PACKS.perWin} booster packs and ${POINTS.trainer + POINTS.champion} points 🪙!`,
            battle.mine,
            [{id: "next", label: "Yay!", main: true}],
          );
          await this.boxWon(battle.mine);
          battle.dispose();
          return;
        }
        save(this.data);
        const choice = await this.ui.showResult(
          evolved
            ? battle.mine.form === 2
              ? "MEGA EVOLVED! ⭐"
              : "Evolved! ✨"
            : "You won! 💥",
          `${evolved}${prize} Next up: ${BATTLE.trainers[round].name}.`,
          battle.mine,
          [
            {id: "next", label: "Next fight!", main: true},
            {id: "home", label: "Home"},
          ],
        );
        battle.dispose();
        if (choice === "home") {
          return;
        }
      } else {
        this.sounds.play("lose");
        const choice = await this.ui.showResult(
          "Knocked out!",
          `${this.data.team.length > 1 ? "Your whole team" : me.name} got knocked out! Shake it off and fight again!`,
          me,
          [
            {id: "retry", label: "Fight again!", main: true},
            {id: "home", label: "Home"},
          ],
        );
        battle.dispose();
        if (choice === "home") {
          return;
        }
      }
    }
  }

  /** The big moment a booster box is won, so nobody can miss it. */
  private async boxWon(card: Critter): Promise<void> {
    this.sounds.play("win");
    await this.ui.showResult(
      "📦 YOU WON A BOOSTER BOX! 📦",
      `It has ${BOX.packs} booster packs, 5 bonus cards and a PROMO card you can't get anywhere else! Tap Open Packs on the home screen to open it.`,
      card,
      [{id: "home", label: "Home", main: true}],
    );
  }

  /** A boss: huge, angry, and its card is the prize. */
  private async bossFight(index: number): Promise<void> {
    for (;;) {
      const def = BOSSES[index];
      const foe = cardByNumber(def.n);
      const trainer: Trainer = {
        name: "BOSS",
        form: foe.form,
        puff: BOSS.puff[index] ?? BOSS.puff[0],
        hitScale: BOSS.hitScale[index] ?? BOSS.hitScale[0],
      };
      const battle = this.newBattle(foe, trainer, false, {title: def.title});
      this.ui.setRound(`👹 Boss ${index + 1} of ${BOSSES.length}`);
      this.battle = battle;
      const outcome = await battle.run();
      const me = battle.mine;
      if (outcome === "won") {
        this.sounds.play("win");
        await battle.celebrate();
        const evolved = await this.afterWin(battle, me);
        const isNew = this.own(def.n);
        this.data.packs += BOSS.packs;
        this.data.balls += BOSS.balls;
        this.data.points += POINTS.boss;
        const first = index === this.data.bosses;
        if (first) {
          this.data.bosses++;
        }
        // Three boss wins in a row earn a booster box.
        this.data.bossStreak++;
        let box = "";
        if (this.data.bossStreak >= BOX.streak) {
          this.data.bossStreak = 0;
          this.data.boxes++;
          box = " 📦 3 boss wins in a row!";
        } else {
          box = ` 🔥 Boss win streak: ${this.data.bossStreak} of ${BOX.streak} for a booster box!`;
        }
        save(this.data);
        const last = index === BOSSES.length - 1;
        await this.ui.showResult(
          last ? "👑 YOU BEAT THE DARKNESS KING! 👑" : "BOSS DEFEATED! 👹",
          `${evolved}You won the ${foe.name} card${isNew ? " (NEW!)" : ""}, ${BOSS.packs} booster packs, ${BOSS.balls} Critter Balls and ${POINTS.boss} points 🪙!${first && !last ? ` Next boss: ${BOSSES[index + 1].title}.` : ""}${box}`,
          foe,
          [
            {
              id: "home",
              label: box.includes("📦") ? "Yay!" : "Home",
              main: true,
            },
          ],
        );
        if (box.includes("📦")) {
          await this.boxWon(foe);
        }
        battle.dispose();
        return;
      }
      this.sounds.play("lose");
      const lostStreak = this.data.bossStreak > 0;
      this.data.bossStreak = 0;
      save(this.data);
      const choice = await this.ui.showResult(
        "Knocked out!",
        `${foe.name} is too strong for now! Try again, or catch and evolve more beasts first.${lostStreak ? " Your boss win streak starts again." : ""}`,
        me,
        [
          {id: "retry", label: "Fight again!", main: true},
          {id: "home", label: "Home"},
        ],
      );
      battle.dispose();
      if (choice === "home") {
        return;
      }
    }
  }

  /** Out into the city after a wild beast, to catch it. */
  /** A wild beast for the land: now and then futuristic, or shiny. */
  private rollWild(): number {
    let n = randomCard(HUNT.odds);
    if (Math.random() < FUTURE.huntChance) {
      n += FUTURE.offset;
    }
    if (Math.random() < SHINY.huntChance) {
      n += SHINY.offset;
    }
    return n;
  }

  /**
   * Out walking in a field or a dark land: walk into a wild beast to fight it
   * and catch it, and into a village to fill your bag.
   */
  private async hunt(): Promise<void> {
    this.explore ??= new Explore(this.ui.root);
    const explore = this.explore;
    explore.start(Math.random() < 0.5, () => this.rollWild());
    for (;;) {
      this.ui.hideAll();
      const bag = Object.values(this.data.items).reduce((a, b) => a + b, 0);
      const found = await explore.walk(
        `🔮 × ${this.data.balls}   🪙 ${this.data.points}   🎒 ${bag}`,
        // Your team leader walks with you as your pet.
        this.data.active,
      );
      if (found.kind === "home") {
        break;
      }
      if (found.kind === "village") {
        const ids = Object.keys(ITEMS) as Array<ItemId>;
        const gift = found.first
          ? ids[Math.floor(Math.random() * ids.length)]
          : undefined;
        await this.menu.village(this.data, found.name, gift);
        save(this.data);
        continue;
      }
      const n = found.n;
      const wild = cardByNumber(n);
      const trainer: Trainer = {
        name: "Wild",
        form: wild.form,
        // Wild beasts are a bit weaker than a trainer's, so they can be won.
        puff: Math.round(statsOf(wild).puff * 0.6),
        hitScale: HUNT.hitScale,
      };
      const battle = this.newBattle(wild, trainer, true);
      this.ui.setRound(`🔮 × ${this.data.balls}`);
      this.battle = battle;
      const outcome = await battle.run();
      let title = "";
      let line = "";
      let card = wild;
      if (outcome === "caught") {
        const isNew = this.own(n);
        title = isNew ? "Gotcha! NEW card! 🎉" : "Gotcha! 🔮";
        line = `You caught ${wild.name}! It's in your card book now.`;
      } else if (outcome === "fled") {
        title = "It got away!";
        line = `${wild.name} ran off into the dark. Win fights to get more Critter Balls.`;
      } else {
        title = "Knocked out!";
        const me = battle.mine;
        card = me;
        line = `${this.data.team.length > 1 ? "Your whole team" : me.name} got knocked out, and ${wild.name} got away.`;
      }
      if (outcome === "caught") {
        // A catch counts as a win, for evolving.
        const me = battle.mine;
        const evolved = await this.afterWin(battle, me);
        line = `${evolved}${line}`;
      } else if (outcome === "lost") {
        this.sounds.play("lose");
      }
      save(this.data);
      const choice = await this.ui.showResult(title, line, card, [
        {id: "again", label: "Keep exploring! 🌲", main: true},
        {id: "home", label: "Home"},
      ]);
      battle.dispose();
      // That beast has gone from the land, caught or run off, and a new one
      // turns up somewhere else; so the next fight is never the same one.
      explore.replaceWild(n);
      if (choice === "home") {
        break;
      }
    }
    explore.end();
  }
}

function shuffle<T>(list: Array<T>): Array<T> {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const app = document.getElementById("app");
if (!app) {
  throw new Error("missing #app element");
}
const game = new Game(app);
if (import.meta.env.DEV) {
  const w = window as unknown as {game: Game; species: typeof SPECIES};
  w.game = game;
  w.species = SPECIES;
}
void game.play();
