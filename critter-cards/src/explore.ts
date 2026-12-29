import * as THREE from "three";
import {Joystick} from "../../shared/touchControls";
import {EXPLORE, PET} from "./config";
import {cardByNumber} from "./dex";
import {buildCritter} from "./models";
import {outlined} from "./models";
import {Parts} from "./parts";
import {TrainerFigure} from "./trainers";

// Hunting is a walk: out in a sunny field or a dark land, with the stick, to
// find wild beasts wandering about — walk into one and the fight starts — and
// villages, where the people give you things for your bag and sell more. A map
// in the corner shows where everything is, so nobody wanders lost.
//
// It has its own renderer and scene, over the top of the battle's, and is
// only drawn while you are walking: during a fight it is hidden and still.

export type Found =
  | {kind: "wild"; n: number}
  | {kind: "village"; name: string; first: boolean}
  | {kind: "home"};

interface Wild {
  n: number;
  root: THREE.Group;
  heading: number;
  turnIn: number;
  model: ReturnType<typeof buildCritter>;
}

interface Village {
  name: string;
  at: THREE.Vector3;
  visited: boolean;
}

const VILLAGE_NAMES = [
  "Mossy Hollow",
  "Pebble Nook",
  "Lantern Hill",
  "Willowbend",
  "Puddle Patch",
  "Sunny Acre",
  "Owl's Rest",
  "Fernbrook",
];

export class Explore {
  private readonly layer: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  private readonly stick: Joystick;
  private readonly map: HTMLCanvasElement;
  private readonly status: HTMLDivElement;
  private scene = new THREE.Scene();
  private me = new TrainerFigure("You");
  /** Your team leader, out of its card, trotting along behind you. */
  private pet: {
    n: number;
    root: THREE.Group;
    model: ReturnType<typeof buildCritter>;
    hop: number;
  } | null = null;
  private wilds: Array<Wild> = [];
  private villages: Array<Village> = [];
  /** A village you are standing in doesn't ask again until you've left it. */
  private inside: Village | null = null;
  private dark = false;
  private found: ((f: Found) => void) | null = null;
  private last = 0;
  private makeWild: () => number = () => 1;

  constructor(mount: HTMLElement) {
    this.layer = document.createElement("div");
    this.layer.className = "explore hidden";
    mount.appendChild(this.layer);
    this.renderer = new THREE.WebGLRenderer({antialias: true});
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.domElement.className = "explore-scene";
    this.layer.appendChild(this.renderer.domElement);
    const home = document.createElement("button");
    home.className = "explore-home ui-interactive";
    home.textContent = "🏠 Home";
    home.addEventListener("click", () => this.finish({kind: "home"}));
    this.layer.appendChild(home);
    this.status = document.createElement("div");
    this.status.className = "explore-status";
    this.layer.appendChild(this.status);
    this.map = document.createElement("canvas");
    this.map.className = "explore-map";
    this.map.width = 280;
    this.map.height = 280;
    this.layer.appendChild(this.map);
    const hint = document.createElement("div");
    hint.className = "explore-hint";
    hint.textContent =
      "Drag to walk! Find wild critters 🐾 and villages 🏘️ on the map.";
    this.layer.appendChild(hint);
    this.stick = new Joystick(this.layer, {shows: "always"});
    this.stick.anywhere = true;
    this.stick.enabled = false;
  }

  /** A new land to walk in, field or dark, with its beasts and villages. */
  start(dark: boolean, makeWild: () => number): void {
    this.clear();
    this.dark = dark;
    this.makeWild = makeWild;
    this.scene = new THREE.Scene();
    const sky = dark ? 0x241433 : 0x9fd8ff;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, dark ? 14 : 30, dark ? 42 : 80);
    this.scene.add(
      new THREE.HemisphereLight(
        dark ? 0x9a7bd8 : 0xffffff,
        dark ? 0x221133 : 0x88aa66,
        dark ? 1.6 : 1.6,
      ),
    );
    const sun = new THREE.DirectionalLight(dark ? 0xb9a0ff : 0xfff2d0, 1.6);
    sun.position.set(10, 20, 8);
    this.scene.add(sun);
    // The villages first, so the land leaves room for them.
    const names = [...VILLAGE_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < EXPLORE.villages; i++) {
      const a = (i / EXPLORE.villages) * Math.PI * 2 + Math.random() * 1.5;
      const r = 16 + Math.random() * (EXPLORE.radius - 24);
      const at = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.villages.push({name: names[i], at, visited: false});
      this.scene.add(this.village(at));
    }
    this.scene.add(this.land());
    for (let i = 0; i < EXPLORE.wilds; i++) {
      this.addWild();
    }
    this.me = new TrainerFigure("You");
    this.me.root.position.set(0, 0, 0);
    this.scene.add(this.me.root);
  }

  /**
   * Walk until something happens: a wild beast met, a village walked into,
   * or the Home button. Draws only while walking.
   */
  walk(status: string, pet: number): Promise<Found> {
    this.setPet(pet);
    this.status.textContent = status;
    this.layer.classList.remove("hidden");
    this.stick.enabled = true;
    this.stick.setVisible(true);
    this.last = performance.now();
    return new Promise(resolve => {
      this.found = resolve;
      requestAnimationFrame(this.frame);
    });
  }

  /** The wild beast just fought has gone; another turns up somewhere else. */
  replaceWild(n: number): void {
    const i = this.wilds.findIndex(w => w.n === n);
    if (i >= 0) {
      this.removeWild(this.wilds[i]);
      this.wilds.splice(i, 1);
    }
    this.addWild();
  }

  /** Back to the menus: hidden, and its land cleared away. */
  end(): void {
    this.layer.classList.add("hidden");
    this.stick.enabled = false;
    this.clear();
  }

  private finish(f: Found): void {
    const done = this.found;
    if (!done) {
      return;
    }
    this.found = null;
    this.stick.enabled = false;
    this.layer.classList.add("hidden");
    done(f);
  }

  private readonly frame = (now: number) => {
    if (!this.found) {
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.tick(dt);
    // Still walking, unless the step found something.
    if (this.walking()) {
      requestAnimationFrame(this.frame);
    }
  };

  private walking(): boolean {
    return this.found !== null;
  }

  /** One step of walking: move, wander, meet, and draw. */
  tick(dt: number): void {
    const me = this.me.root.position;
    const push = this.stick.magnitude;
    if (push > 0) {
      const dx = this.stick.x;
      const dz = this.stick.y;
      const len = Math.hypot(dx, dz) || 1;
      me.x += (dx / len) * push * EXPLORE.speed * dt;
      me.z += (dz / len) * push * EXPLORE.speed * dt;
      const r = Math.hypot(me.x, me.z);
      if (r > EXPLORE.radius - 2) {
        me.multiplyScalar((EXPLORE.radius - 2) / r);
      }
      this.me.root.rotation.y = Math.atan2(dx, dz);
    }
    this.me.walking = push;
    this.me.update(dt);
    this.follow(dt, push);

    for (const w of this.wilds) {
      w.turnIn -= dt;
      if (w.turnIn <= 0) {
        w.heading += (Math.random() - 0.5) * 2.5;
        w.turnIn = 1 + Math.random() * 3;
      }
      const p = w.root.position;
      p.x += Math.sin(w.heading) * EXPLORE.wander * dt;
      p.z += Math.cos(w.heading) * EXPLORE.wander * dt;
      // Back from the edge and out of the villages.
      if (Math.hypot(p.x, p.z) > EXPLORE.radius - 4 || this.nearVillage(p)) {
        w.heading += Math.PI;
        p.x -= Math.sin(w.heading - Math.PI) * EXPLORE.wander * dt * 2;
        p.z -= Math.cos(w.heading - Math.PI) * EXPLORE.wander * dt * 2;
      }
      w.root.rotation.y = w.heading;
      w.model.group.position.y = Math.abs(Math.sin(now() * 4 + p.x)) * 0.08;
      if (p.distanceTo(me) < EXPLORE.meet) {
        this.finish({kind: "wild", n: w.n});
        return;
      }
    }

    if (this.inside && this.inside.at.distanceTo(me) > EXPLORE.enter + 2) {
      this.inside = null;
    }
    for (const v of this.villages) {
      if (v !== this.inside && v.at.distanceTo(me) < EXPLORE.enter) {
        this.inside = v;
        const first = !v.visited;
        v.visited = true;
        this.finish({kind: "village", name: v.name, first});
        return;
      }
    }

    // The camera follows from high behind: steep enough that the trees
    // between it and you rarely hide you.
    this.camera.position.set(me.x, me.y + 13, me.z + 7);
    this.camera.lookAt(me.x, me.y + 1, me.z);
    const canvas = this.renderer.domElement;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    this.drawMap();
  }

  private nearVillage(p: THREE.Vector3): boolean {
    return this.villages.some(
      v => v.at.distanceTo(p) < EXPLORE.villageSize + 1,
    );
  }

  /** The map in the corner: you, the beasts and the villages. */
  private drawMap(): void {
    const g = this.map.getContext("2d");
    if (!g) {
      return;
    }
    const size = this.map.width;
    const half = size / 2;
    const k = (half - 10) / EXPLORE.radius;
    g.clearRect(0, 0, size, size);
    g.fillStyle = this.dark ? "rgba(40,20,60,0.85)" : "rgba(60,120,50,0.85)";
    g.beginPath();
    g.arc(half, half, half - 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = 4;
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "30px sans-serif";
    for (const v of this.villages) {
      g.fillText("🏘️", half + v.at.x * k, half + v.at.z * k);
    }
    g.fillStyle = "#ff3b5c";
    for (const w of this.wilds) {
      g.beginPath();
      g.arc(
        half + w.root.position.x * k,
        half + w.root.position.z * k,
        7,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    const me = this.me.root.position;
    g.fillStyle = "#3fa0ff";
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(half + me.x * k, half + me.z * k, 10, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  private addWild(): void {
    const n = this.makeWild();
    const critter = cardByNumber(n);
    const model = buildCritter(critter);
    const box = new THREE.Box3().setFromObject(model.group);
    model.group.scale.setScalar(
      (critter.form === 2 ? 2 : critter.form === 1 ? 1.6 : 1.2) /
        Math.max(0.5, box.max.y),
    );
    const root = new THREE.Group();
    root.add(model.group);
    // Somewhere out of sight of you, and out of the villages.
    const me = this.me.root.position;
    for (let tries = 0; tries < 30; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * (EXPLORE.radius - 10);
      root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (
        root.position.distanceTo(me) > 8 &&
        !this.nearVillage(root.position)
      ) {
        break;
      }
    }
    this.scene.add(root);
    this.wilds.push({
      n,
      root,
      model,
      heading: Math.random() * Math.PI * 2,
      turnIn: Math.random() * 2,
    });
  }

  private removeWild(w: Wild): void {
    this.scene.remove(w.root);
    w.root.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
      }
    });
    w.model.material.dispose();
  }

  /**
   * The land itself, one assembly: the ground, and scattered over it trees,
   * rocks and flowers in the field, or dead trees, crystals and glowing
   * mushrooms in the dark.
   */
  private land(): THREE.Group {
    const group = new THREE.Group();
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(EXPLORE.radius + 30, 64),
      new THREE.MeshToonMaterial({color: this.dark ? 0x3a2e52 : 0x6fbf4a}),
    );
    ground.rotation.x = -Math.PI / 2;
    group.add(ground);
    const p = new Parts();
    const spot = (clear: number): [number, number] | null => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (EXPLORE.radius + 12);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x, z) < clear) {
        return null;
      }
      const at = new THREE.Vector3(x, 0, z);
      if (this.villages.some(v => v.at.distanceTo(at) < EXPLORE.villageSize)) {
        return null;
      }
      return [x, z];
    };
    // A ring of trees round the edge, so the land has an end you can see.
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2;
      const r = EXPLORE.radius + 1 + Math.random() * 4;
      this.tree(p, Math.cos(a) * r, Math.sin(a) * r, 1.3);
    }
    for (let i = 0; i < 150; i++) {
      const at = spot(4);
      if (at) {
        this.tree(p, at[0], at[1], 0.8 + Math.random() * 0.6);
      }
    }
    // Tufts of grass, or in the dark, little glowing stones.
    for (let i = 0; i < 260; i++) {
      const at = spot(1);
      if (at) {
        p.cone(
          this.dark ? 0x6a4a9a : 0x4aa83a,
          [at[0], 0.2, at[1]],
          0.18,
          0.4,
          [Math.random() * 0.4 - 0.2, 0, Math.random() * 0.4 - 0.2],
        );
      }
    }
    for (let i = 0; i < 110; i++) {
      const at = spot(2);
      if (!at) {
        continue;
      }
      const [x, z] = at;
      if (this.dark) {
        // A crystal or a glowing mushroom.
        if (i % 2) {
          p.cone(0x9a5bff, [x, 0.5, z], 0.25, 1.2, [0, 0, Math.random() - 0.5]);
        } else {
          p.rod(0xe8dcc8, [x, 0.2, z], 0.07, 0.4);
          p.ball(0x5affd0, [x, 0.45, z], [0.3, 0.14, 0.3]);
        }
      } else {
        p.lump(0x9a9a9a, [x, 0.2, z], [0.6, 0.4, 0.5]);
      }
    }
    if (!this.dark) {
      const petals = [0xff5ecf, 0xffe14a, 0xffffff, 0xff8a3a, 0x9a7bff];
      for (let i = 0; i < 320; i++) {
        const at = spot(1);
        if (at) {
          p.ball(petals[i % petals.length], [at[0], 0.08, at[1]], 0.12);
        }
      }
    }
    group.add(outlined(p.build()));
    return group;
  }

  private tree(p: Parts, x: number, z: number, s: number): void {
    if (this.dark) {
      // Bare and crooked, with two branches.
      p.rod(0x3a2a40, [x, 1.2 * s, z], 0.16 * s, 2.4 * s);
      p.rod(0x3a2a40, [x + 0.4 * s, 2 * s, z], 0.07 * s, 1 * s, [0, 0, -0.9]);
      p.rod(0x3a2a40, [x - 0.3 * s, 1.7 * s, z], 0.06 * s, 0.8 * s, [0, 0, 1]);
    } else {
      p.rod(0x7a4a2a, [x, 0.8 * s, z], 0.18 * s, 1.6 * s);
      p.ball(0x3f9a3a, [x, 2 * s, z], 1.1 * s);
      p.ball(0x52b048, [x + 0.4 * s, 2.4 * s, z + 0.2 * s], 0.7 * s);
    }
  }

  /** A village: a few cottages round a well, with lanterns. */
  private village(at: THREE.Vector3): THREE.Group {
    const p = new Parts();
    const walls = [0xfff2d8, 0xffd8c8, 0xd8ecff, 0xfff8b8];
    const roofs = [0xd8483a, 0x3a7ad8, 0x8a4ad8, 0x2a9a5a];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const x = at.x + Math.cos(a) * 3.2;
      const z = at.z + Math.sin(a) * 3.2;
      p.lump(walls[i], [x, 0.7, z], [1.6, 1.4, 1.6]);
      p.cone(roofs[i], [x, 1.9, z], 1.4, 1.1);
      p.lump(0x6a3a1a, [x, 0.45, z + 0.81], [0.4, 0.8, 0.05]);
      // A lantern by the door, lit in the dark.
      p.ball(this.dark ? 0xffe14a : 0xffc878, [x + 0.6, 1.1, z + 0.85], 0.12);
    }
    // The well in the middle.
    p.rod(0x9a9a9a, [at.x, 0.3, at.z], 0.6, 0.6);
    p.rod(0x2a5aa8, [at.x, 0.61, at.z], 0.5, 0.02);
    p.cone(0xd8483a, [at.x, 1.7, at.z], 0.8, 0.5);
    p.rod(0x7a4a2a, [at.x - 0.5, 1.1, at.z], 0.05, 1.2);
    p.rod(0x7a4a2a, [at.x + 0.5, 1.1, at.z], 0.05, 1.2);
    const group = outlined(p.build());
    if (this.dark) {
      const glow = new THREE.PointLight(0xffd070, 20, 12);
      glow.position.set(at.x, 2, at.z);
      group.add(glow);
    }
    return group;
  }

  /**
   * Your leader as your pet: made again only when it has changed, as after
   * evolving in a fight, and put down just behind you.
   */
  private setPet(n: number): void {
    if (this.pet?.n === n) {
      return;
    }
    this.removePet();
    const critter = cardByNumber(n);
    const model = buildCritter(critter);
    const box = new THREE.Box3().setFromObject(model.group);
    model.group.scale.setScalar(
      (critter.form === 2 ? 1.5 : critter.form === 1 ? 1.2 : 0.9) /
        Math.max(0.5, box.max.y),
    );
    const root = new THREE.Group();
    root.add(model.group);
    const me = this.me.root.position;
    root.position.set(me.x - 1.5, 0, me.z + 1.5);
    this.scene.add(root);
    this.pet = {n, root, model, hop: 0};
  }

  /**
   * The pet keeps up: it heads for a spot a little behind you, hopping as it
   * goes, and when you stop it sits and looks about.
   */
  private follow(dt: number, push: number): void {
    const pet = this.pet;
    if (!pet) {
      return;
    }
    const me = this.me.root.position;
    const p = pet.root.position;
    const gap = PET.gap;
    const dx = me.x - p.x;
    const dz = me.z - p.z;
    const far = Math.hypot(dx, dz);
    let moving = false;
    if (far > gap) {
      // Faster the further behind, so it never gets lost.
      const speed = EXPLORE.speed * Math.min(1.6, 0.6 + (far - gap) * 0.5);
      const step = Math.min(far - gap, speed * dt);
      p.x += (dx / far) * step;
      p.z += (dz / far) * step;
      pet.root.rotation.y = Math.atan2(dx, dz);
      moving = true;
    }
    if (far > PET.lost) {
      // Too far to catch up: it pops up right beside you.
      p.set(me.x - 1, 0, me.z + 1);
    }
    pet.hop += dt * (moving ? 9 : 2.5);
    pet.model.group.position.y = moving
      ? Math.abs(Math.sin(pet.hop)) * 0.25
      : Math.abs(Math.sin(pet.hop)) * 0.03;
    if (!moving && push === 0) {
      // Waiting: looking from side to side.
      pet.model.group.rotation.y = Math.sin(pet.hop * 0.6) * 0.5;
    } else {
      pet.model.group.rotation.y = 0;
    }
  }

  private removePet(): void {
    if (!this.pet) {
      return;
    }
    this.scene.remove(this.pet.root);
    this.pet.root.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
      }
    });
    this.pet.model.material.dispose();
    this.pet = null;
  }

  private clear(): void {
    this.removePet();
    for (const w of this.wilds) {
      this.removeWild(w);
    }
    this.wilds = [];
    this.villages = [];
    this.inside = null;
    this.scene.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
      }
    });
    this.me.dispose();
  }
}

function now(): number {
  return performance.now() / 1000;
}
