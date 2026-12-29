import * as THREE from "three";
import {HOLO} from "./config";
import {SPECIES, STRONG_AGAINST, atForm, type Critter} from "./critters";
import {BOSSES, NEON, cardByNumber, cardId} from "./dex";
import {buildCritter} from "./models";
import {paintPlace} from "./places";
import {mulberry} from "./anim";

// A holographic card's film: you go inside the card, and find a moment of a
// fight frozen in time — the holo beast in mid-leap, its blast hanging in the
// air, the beast it is fighting knocked back, in a place of its own — and the
// camera drifts slowly round it all. Every holo card's film is its own: which
// beast it is fighting (sometimes a boss), where, how it leaps and which way
// the camera goes all come from the card's number.

/** What a holo card's film shows: worked out from the card, always the same. */
export interface Scene {
  foe: Critter;
  boss: boolean;
  /** Which way round the camera drifts, 1 or -1. */
  turn: number;
  /** The seed for the place and the frozen bits. */
  seed: number;
}

export function sceneOf(hero: Critter): Scene {
  const seed = cardId(hero);
  const rng = mulberry(seed);
  const boss = rng() < HOLO.bossChance;
  let foe: Critter;
  if (boss) {
    foe = cardByNumber(BOSSES[Math.floor(rng() * BOSSES.length)].n);
  } else {
    // A Mega of a kind the hero beats, so the film is of it winning.
    const weak = STRONG_AGAINST[hero.kind];
    const pool = SPECIES.filter(s => weak.includes(s.kind) && s.id !== hero.id);
    foe = atForm(pool[Math.floor(rng() * pool.length)] ?? SPECIES[0], 2);
  }
  return {foe, boss, turn: rng() < 0.5 ? 1 : -1, seed};
}

export class HoloFilm {
  readonly element: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  private readonly target = new THREE.Vector3(0.3, 1.1, 0);
  private readonly sparkles: THREE.Points;
  private readonly turn: number;
  private time = 0;
  private last = performance.now();

  constructor(parent: HTMLElement, hero: Critter, scene: Scene) {
    this.turn = scene.turn;
    this.renderer = new THREE.WebGLRenderer({antialias: true});
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.element = this.renderer.domElement;
    this.element.className = "holo-film-scene";
    parent.appendChild(this.element);
    const rng = mulberry(scene.seed * 31 + 7);

    // The place, painted the way a card's picture is, on a great curved wall
    // round the back, with the ground in its own colour coming forward.
    const wall = document.createElement("canvas");
    wall.width = 2048;
    wall.height = 768;
    const g = wall.getContext("2d");
    if (g) {
      paintPlace(g, hero.kind, true, scene.seed, 0, 0, 2048, 768, 3);
    }
    const ground = g ? g.getImageData(1024, 760, 1, 1).data : [60, 60, 60];
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 16, 64, 1, true),
      new THREE.MeshBasicMaterial({
        map: Object.assign(new THREE.CanvasTexture(wall), {
          wrapS: THREE.RepeatWrapping,
          repeat: new THREE.Vector2(2, 1),
        }),
        side: THREE.BackSide,
      }),
    );
    (back.material.map as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    // All the way round, so there's place whichever way the camera looks,
    // and tall enough to fill the sky; above it, the top of its sky.
    back.position.y = 6;
    const sky = g ? g.getImageData(1024, 2, 1, 1).data : [20, 20, 40];
    this.scene.background = new THREE.Color(
      `rgb(${sky[0]},${sky[1]},${sky[2]})`,
    );
    this.scene.add(back);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.MeshToonMaterial({
        color: new THREE.Color(
          `rgb(${ground[0]},${ground[1]},${ground[2]})`,
        ).multiplyScalar(0.8),
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(2, 6, 4);
    this.scene.add(sun);

    // The hero, frozen mid-leap at the foe; the foe, knocked back by it.
    const colour = NEON[hero.kind];
    const me = this.place(hero, 1.7, -1.3, 0.9 + rng() * 0.5, Math.PI / 2);
    me.rotation.z = -0.25 - rng() * 0.2;
    const foeSize = scene.boss ? 2.8 : 1.9;
    const them = this.place(scene.foe, foeSize, 2.0, 0, -Math.PI / 2);
    them.rotation.z = -0.22;
    them.position.x += 0.2;

    // The blast, hanging in the air between them: shards and glowing balls
    // in a cone from the hero to the foe, and a burst where it lands.
    const hit = new THREE.Vector3(1.4, 1.1 + foeSize * 0.25, 0);
    const from = new THREE.Vector3(-0.7, 1.4, 0);
    const shard = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 46; i++) {
      const t = rng();
      const spread = 0.1 + t * 0.6;
      const m = new THREE.Mesh(
        shard,
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xffffff : colour,
        }),
      );
      m.position
        .lerpVectors(from, hit, t)
        .add(
          new THREE.Vector3(0, (rng() - 0.5) * spread, (rng() - 0.5) * spread),
        );
      m.scale.setScalar(0.03 + rng() * 0.09);
      m.rotation.set(rng() * 6, rng() * 6, rng() * 6);
      this.scene.add(m);
    }
    const burst = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 16),
      new THREE.MeshBasicMaterial({
        color: colour,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    burst.position.copy(hit);
    this.scene.add(burst);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 12),
      new THREE.MeshBasicMaterial({color: 0xffffff}),
    );
    core.position.copy(hit);
    this.scene.add(core);
    const glow = new THREE.PointLight(colour, 18, 6);
    glow.position.copy(hit);
    this.scene.add(glow);

    // Rainbow sparkles floating all round, still as everything else.
    const dots = 240;
    const at = new Float32Array(dots * 3);
    const tint = new Float32Array(dots * 3);
    const rainbow = [
      0xff3b5c, 0xfff27a, 0x5aff7a, 0x3fd0ff, 0xff5ecf, 0xffffff,
    ];
    const c = new THREE.Color();
    for (let i = 0; i < dots; i++) {
      const a = rng() * Math.PI * 2;
      const r = 1 + rng() * 6;
      at.set([Math.cos(a) * r, rng() * 4, Math.sin(a) * r], i * 3);
      c.set(rainbow[i % rainbow.length]);
      tint.set([c.r, c.g, c.b], i * 3);
    }
    const dotGeometry = new THREE.BufferGeometry();
    dotGeometry.setAttribute("position", new THREE.BufferAttribute(at, 3));
    dotGeometry.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    this.sparkles = new THREE.Points(
      dotGeometry,
      new THREE.PointsMaterial({
        size: 0.07,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(this.sparkles);

    this.resize();
    requestAnimationFrame(this.frame);
  }

  /** A beast stood in the scene at a height, facing the way it should. */
  private place(
    c: Critter,
    height: number,
    x: number,
    y: number,
    yaw: number,
  ): THREE.Group {
    const model = buildCritter(c);
    const holder = new THREE.Group();
    holder.add(model.group);
    const box = new THREE.Box3().setFromObject(model.group);
    model.group.scale.setScalar(height / Math.max(0.5, box.max.y));
    holder.position.set(x, y, 0);
    holder.rotation.y = yaw;
    this.scene.add(holder);
    return holder;
  }

  private resize(): void {
    const w = this.element.clientWidth || window.innerWidth;
    const h = this.element.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private readonly frame = (now: number) => {
    if (!this.element.isConnected) {
      this.dispose();
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    // In close from far away, as if through the card, then a slow drift
    // round the frozen moment that never quite stops.
    const k = Math.min(1, this.time / HOLO.film);
    const ease = 1 - (1 - k) ** 3;
    const angle = this.turn * (0.9 - ease * 1.7) + this.time * 0.02;
    const r = 11 - ease * 5.5;
    this.camera.position.set(
      this.target.x + Math.sin(angle) * r,
      this.target.y + 2.4 - ease * 1.2,
      this.target.z + Math.cos(angle) * r,
    );
    this.camera.lookAt(this.target);
    // The sparkles twinkle, the one thing not quite still.
    (this.sparkles.material as THREE.PointsMaterial).opacity =
      0.7 + Math.sin(this.time * 5) * 0.3;
    this.resize();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.frame);
  };

  private dispose(): void {
    this.scene.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
      }
    });
    this.renderer.dispose();
  }
}
