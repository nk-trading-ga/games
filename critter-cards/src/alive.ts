import * as THREE from "three";
import {CARD, ALIVE} from "./config";
import type {Critter} from "./critters";
import {buildCritter} from "./models";
import type {CardArt} from "./cards";

// A card whose beast is alive: the card is drawn without it, and the beast
// stands in its picture window in 3D, breathing, looking about, and every few
// seconds doing something — a hop, a spin, a roar, a lunge. Tap it and it does
// one at once. Used for your own beast on the home screen and for a card
// looked at closely, where there is one at a time; the book's twenty stay
// still pictures.

/** Where the beast's picture sits on a card, matching drawFace in cards.ts. */
const WINDOW = {x: 22, y: 76, w: CARD.artWidth - 44, h: 180};
const PICTURE = WINDOW.h * 1.1;

export type Action = "hop" | "spin" | "roar" | "lunge" | "wiggle";
const CUTE: ReadonlyArray<Action> = ["hop", "spin", "wiggle", "hop"];
const FIERCE: ReadonlyArray<Action> = ["roar", "lunge", "roar", "spin"];

function pct(v: number, of: number): string {
  return `${(v / of) * 100}%`;
}

export class LiveCard {
  readonly element: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly model: ReturnType<typeof buildCritter>;
  private readonly size: number;
  private readonly actions: ReadonlyArray<Action>;
  private action: Action | undefined;
  private actionTime = 0;
  private nextAction: number;
  private time = 0;
  private last = performance.now();

  constructor(parent: HTMLElement, critter: Critter, art: CardArt, cls = "") {
    this.element = document.createElement("div");
    // A holo card's foil shimmers over the whole card, beast and all.
    this.element.className = `live-card ${cls}${critter.holo ? " holo" : ""}`;
    parent.appendChild(this.element);
    const img = document.createElement("img");
    img.className = "live-card-face";
    img.src = art.bareUrl(critter);
    img.alt = critter.name;
    this.element.appendChild(img);
    // The window clips the beast to the picture, as the drawn card does.
    const win = document.createElement("div");
    win.className = "live-card-window";
    Object.assign(win.style, {
      left: pct(WINDOW.x, CARD.artWidth),
      top: pct(WINDOW.y, CARD.artHeight),
      width: pct(WINDOW.w, CARD.artWidth),
      height: pct(WINDOW.h, CARD.artHeight),
    });
    this.element.appendChild(win);

    this.renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(ALIVE.pixels, ALIVE.pixels, false);
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    Object.assign(canvas.style, {
      position: "absolute",
      left: pct(CARD.artWidth / 2 - PICTURE / 2 - WINDOW.x, WINDOW.w),
      top: pct(-WINDOW.h * 0.06, WINDOW.h),
      width: pct(PICTURE, WINDOW.w),
      height: pct(PICTURE, WINDOW.h),
    });
    win.appendChild(canvas);

    // The same lights and camera as a card's still picture, so the live beast
    // stands exactly where the drawn one would.
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(2, 4, 3);
    this.scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    this.camera.position.set(1.9, 2.0, 4.4);
    this.camera.lookAt(0, 1.0, 0.1);

    this.model = buildCritter(critter);
    const box = new THREE.Box3().setFromObject(this.model.group);
    this.size = 1 / Math.max(box.max.y / 1.9, (box.max.x - box.min.x) / 2.2, 1);
    this.model.group.scale.setScalar(this.size);
    this.scene.add(this.model.group);
    this.actions = critter.form === 0 ? CUTE : FIERCE;
    this.nextAction = 0.8 + Math.random();

    this.element.addEventListener("click", () => this.start());
    requestAnimationFrame(this.frame);
  }

  private start(): void {
    this.act(this.actions[Math.floor(Math.random() * this.actions.length)]);
  }

  /** Do this now: for a scripted show, like a holo card's film. */
  act(action: Action): void {
    this.action = action;
    this.actionTime = 0;
    // And don't start another of its own straight after.
    this.nextAction = 99;
  }

  private readonly frame = (now: number) => {
    if (!this.element.isConnected) {
      this.dispose();
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.nextAction -= dt;
    if (!this.action && this.nextAction <= 0) {
      this.start();
    }
    this.pose(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.frame);
  };

  /** Idle breathing and looking about, with the current action on top. */
  private pose(dt: number): void {
    const t = this.time;
    const g = this.model.group;
    const s = this.size;
    let y = Math.abs(Math.sin(t * ALIVE.bounceRate)) * ALIVE.bounce;
    let yaw = Math.sin(t * 0.6) * ALIVE.look;
    let lean = 0;
    let roll = Math.sin(t * 1.3) * 0.04;
    let z = 0;
    let x = 0;
    let grow = 1;
    let squash = 1 + Math.sin(t * 2.4) * 0.02;
    if (this.action) {
      this.actionTime += dt;
      const k = Math.min(1, this.actionTime / ALIVE.actionTime);
      const arc = Math.sin(k * Math.PI);
      switch (this.action) {
        case "hop":
          y += arc * 0.45;
          squash *= k < 0.15 ? 0.85 : 1 + arc * 0.08;
          break;
        case "spin":
          yaw += k * Math.PI * 2;
          y += arc * 0.15;
          break;
        case "roar":
          grow = 1 + arc * 0.14;
          lean = -arc * 0.25;
          x = Math.sin(this.actionTime * 60) * 0.03 * arc;
          break;
        case "lunge":
          z = arc * 0.5;
          lean = arc * 0.3;
          break;
        case "wiggle":
          roll += Math.sin(k * Math.PI * 6) * 0.25;
          break;
      }
      if (k >= 1) {
        this.action = undefined;
        this.nextAction =
          ALIVE.gap[0] + Math.random() * (ALIVE.gap[1] - ALIVE.gap[0]);
      }
    }
    g.position.set(x, y * s, z * s);
    g.rotation.set(lean, yaw, roll);
    g.scale.set(s * grow, s * grow * squash, s * grow);
  }

  private dispose(): void {
    this.model.group.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
      }
    });
    this.model.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
