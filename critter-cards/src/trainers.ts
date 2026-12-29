import * as THREE from "three";
import {TRAINER} from "./config";
import {outlined} from "./models";
import {PUPIL, Parts} from "./parts";

// The trainers, standing at the edge of the fight behind their beasts: you,
// and whoever you are fighting. Made like the beasts are, from painted parts,
// but in three pieces — a body and two arms — so the arms can swing: a card
// thrown, a finger pointed at the other beast, both fists up in a cheer, hands
// on the head when their beast is hit, a slump when it is knocked out.

export type TrainerAction =
  "throw" | "point" | "pump" | "cheer" | "shock" | "sad";

type Hair = "short" | "spiky" | "pigtails" | "ponytail" | "bun";

interface TrainerLook {
  skin: number;
  hair: number;
  style: Hair;
  top: number;
  trim: number;
  legs: number;
  /** A cap, a headband, or nothing on the head. */
  hat?: "cap" | "band";
  hatColour?: number;
}

/** Everybody you can meet, by the name the battle gives them. */
const LOOKS: Record<string, TrainerLook> = {
  You: {
    skin: 0xf2c49a,
    hair: 0x3a2214,
    style: "short",
    top: 0x2f6fd6,
    trim: 0xffffff,
    legs: 0x2a2a3a,
    hat: "cap",
    hatColour: 0xe8322a,
  },
  "Player 2": {
    skin: 0xc8875a,
    hair: 0x1a1210,
    style: "bun",
    top: 0x2fb36a,
    trim: 0xffe14a,
    legs: 0x3a2a4a,
    hat: "band",
    hatColour: 0xffe14a,
  },
  Pip: {
    skin: 0xffd8b8,
    hair: 0xff9a3a,
    style: "pigtails",
    top: 0x5ac85a,
    trim: 0xffffff,
    legs: 0x3a5a9a,
  },
  Juno: {
    skin: 0x8a5a3a,
    hair: 0x1a1018,
    style: "ponytail",
    top: 0x9a5bd6,
    trim: 0xffb8e0,
    legs: 0x2a2440,
  },
  Bo: {
    skin: 0xe8b48a,
    hair: 0x6a4a2a,
    style: "short",
    top: 0xf08a24,
    trim: 0x2a2a2a,
    legs: 0x4a3a2a,
    hat: "band",
    hatColour: 0xe8322a,
  },
  Rex: {
    skin: 0xf0c8a0,
    hair: 0xf0f0f8,
    style: "spiky",
    top: 0x1a1a24,
    trim: 0xe8322a,
    legs: 0x14141a,
  },
};

export class TrainerFigure {
  readonly root = new THREE.Group();
  /** Everything above the feet, which bobs, jumps and slumps. */
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: [THREE.Group, THREE.Group];
  private action: {type: TrainerAction; t: number; time: number} | null = null;
  private time = Math.random() * 10;
  /** How fast it is walking, 0 to 1: arms swing and it bobs along. */
  walking = 0;

  constructor(name: string) {
    const look = LOOKS[name] ?? LOOKS.You;
    this.root.add(this.body);
    this.body.add(outlined(torso(look)));
    this.head.position.set(0, 1.18, 0);
    this.head.add(outlined(headParts(look)));
    this.body.add(this.head);
    this.arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.23, 1.0, 0);
      shoulder.add(outlined(arm(look, side)));
      this.body.add(shoulder);
      return shoulder;
    }) as [THREE.Group, THREE.Group];
    this.root.scale.setScalar(TRAINER.scale);
  }

  /** Start doing something; it plays out over `time` seconds. */
  act(type: TrainerAction, time = TRAINER.actionTime): void {
    this.action = {type, t: 0, time};
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    const [left, right] = this.arms;
    // Standing about: breathing, arms hanging, a little rock side to side.
    let y = 0;
    let lean = 0;
    let nod = Math.sin(t * 0.8) * 0.05;
    let turn = Math.sin(t * 0.5) * 0.15;
    // An arm's swing is about x (forward and up), its spread about z.
    let lx = Math.sin(t * 2) * 0.05;
    let rx = -lx;
    let lz = -0.12;
    let rz = 0.12;
    const breathe = 1 + Math.sin(t * 2.4) * 0.012;
    if (this.walking > 0) {
      const step = Math.sin(t * 11);
      lx += step * 0.7 * this.walking;
      rx -= step * 0.7 * this.walking;
      y += Math.abs(step) * 0.06 * this.walking;
      turn *= 1 - this.walking;
    }
    const a = this.action;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / a.time);
      // Up quickly, held, then back down: how far into a gesture it is.
      const hold = Math.min(1, k * 5, (1 - k) * 4);
      switch (a.type) {
        case "throw": {
          // Wind up behind, then fling forward and over, and let it fall.
          const back = k < 0.3 ? k / 0.3 : 0;
          const fling = k < 0.3 ? 0 : Math.min(1, (k - 0.3) / 0.2);
          const settle = k < 0.3 ? 1 : Math.min(1, (1 - k) * 2.5);
          rx = (0.9 * back - 2.2 * fling) * settle;
          lean = (0.15 * fling - 0.08 * back) * settle;
          break;
        }
        case "point":
          // Right arm straight out at the other beast: "Go!"
          rx = -1.5 * hold;
          rz = 0.05;
          lean = 0.12 * hold;
          turn *= 1 - hold;
          break;
        case "pump":
          // A fist pumped up, again and again: here comes the super move.
          rx = -2.6 * hold + Math.sin(a.t * 18) * 0.25 * hold;
          y = Math.abs(Math.sin(a.t * 9)) * 0.08 * hold;
          break;
        case "cheer":
          // Both fists up, jumping.
          lx = -2.8 * hold;
          rx = -2.8 * hold;
          lz = -0.35 * hold;
          rz = 0.35 * hold;
          y = Math.abs(Math.sin(a.t * 10)) * 0.18 * hold;
          nod = -0.15 * hold;
          break;
        case "shock":
          // Hands on the head: oh no!
          lx = -2.4 * hold;
          rx = -2.4 * hold;
          lz = 0.6 * hold;
          rz = -0.6 * hold;
          lean = -0.12 * hold;
          turn += Math.sin(a.t * 20) * 0.08 * hold;
          break;
        case "sad":
          // Shoulders down, head down, still.
          nod = 0.45 * hold;
          lean = 0.15 * hold;
          y = -0.04 * hold;
          lx = 0.1;
          rx = 0.1;
          lz = 0;
          rz = 0;
          break;
      }
      if (k >= 1) {
        this.action = null;
      }
    }
    this.body.position.y = y;
    this.body.rotation.x = lean;
    this.body.scale.set(1, breathe, 1);
    this.head.rotation.set(nod, turn, 0);
    left.rotation.set(lx, 0, lz);
    right.rotation.set(rx, 0, rz);
  }

  dispose(): void {
    this.root.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.material instanceof THREE.MeshToonMaterial) {
          o.material.dispose();
        }
      }
    });
  }
}

/** Legs, shoes and the jacket, up to the neck. About 1.25 tall. */
function torso(look: TrainerLook): THREE.BufferGeometry {
  const p = new Parts();
  for (const side of [-1, 1]) {
    p.rod(look.legs, [side * 0.1, 0.3, 0], 0.075, 0.6);
    p.ball(0x2a2a2a, [side * 0.1, 0.04, 0.05], [0.09, 0.06, 0.14]);
    p.ball(0xffffff, [side * 0.1, 0.02, 0.1], [0.07, 0.03, 0.06]);
  }
  p.add(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 14), look.top, [0, 0.82, 0]);
  p.ball(look.top, [0, 1.06, 0], [0.24, 0.1, 0.18]);
  // A stripe down the front of the jacket.
  p.add(new THREE.BoxGeometry(0.05, 0.46, 0.02), look.trim, [0, 0.84, 0.205]);
  p.add(new THREE.BoxGeometry(0.42, 0.06, 0.4), look.trim, [0, 0.6, 0]);
  p.rod(look.skin, [0, 1.12, 0], 0.06, 0.1);
  return p.build();
}

/** The head, its face, and its hair, centred on the neck. */
function headParts(look: TrainerLook): THREE.BufferGeometry {
  const p = new Parts();
  p.ball(look.skin, [0, 0.16, 0], [0.17, 0.19, 0.17]);
  for (const side of [-1, 1]) {
    // Big friendly eyes: white, then a dark iris with a highlight.
    p.ball(0xffffff, [side * 0.065, 0.17, 0.145], [0.04, 0.05, 0.02]);
    p.ball(PUPIL, [side * 0.065, 0.165, 0.158], [0.025, 0.035, 0.012]);
    p.ball(0xffffff, [side * 0.058, 0.18, 0.168], 0.008);
    p.ball(0xff9a9a, [side * 0.11, 0.1, 0.13], [0.03, 0.015, 0.01]);
  }
  p.ball(0xc84a4a, [0, 0.08, 0.16], [0.035, 0.012, 0.01]);
  // Hair over the top and back.
  p.ball(look.hair, [0, 0.24, -0.02], [0.185, 0.14, 0.185]);
  p.ball(look.hair, [0, 0.16, -0.07], [0.175, 0.17, 0.13]);
  switch (look.style) {
    case "spiky":
      for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * 2.2;
        p.cone(
          look.hair,
          [Math.sin(a) * 0.12, 0.34, Math.cos(a) * 0.04 - 0.04],
          0.05,
          0.2,
          [-0.3, 0, -a * 0.6],
        );
      }
      break;
    case "pigtails":
      for (const side of [-1, 1]) {
        p.ball(look.hair, [side * 0.2, 0.12, -0.04], [0.07, 0.13, 0.07]);
        p.ball(0xff5a8a, [side * 0.18, 0.22, -0.04], 0.035);
      }
      break;
    case "ponytail":
      p.ball(look.hair, [0, 0.12, -0.2], [0.07, 0.18, 0.07], [0.4, 0, 0]);
      break;
    case "bun":
      p.ball(look.hair, [0, 0.36, -0.06], 0.08);
      break;
    case "short":
      p.ball(look.hair, [0, 0.27, 0.08], [0.15, 0.06, 0.1]);
      break;
  }
  if (look.hat === "cap") {
    const c = look.hatColour ?? 0xe8322a;
    p.ball(c, [0, 0.27, -0.01], [0.19, 0.11, 0.19]);
    p.add(
      new THREE.CylinderGeometry(0.15, 0.15, 0.02, 20),
      c,
      [0, 0.27, 0.16],
      [1, 1, 0.9],
    );
    p.ball(0xffffff, [0, 0.33, 0.12], 0.035);
  } else if (look.hat === "band") {
    p.add(
      new THREE.TorusGeometry(0.175, 0.025, 8, 24),
      look.hatColour ?? 0xe8322a,
      [0, 0.25, 0],
      [1, 1, 1],
      [Math.PI / 2, 0, 0],
    );
  }
  return p.build();
}

/** One arm hanging from the shoulder at the origin: sleeve, then hand. */
function arm(look: TrainerLook, side: number): THREE.BufferGeometry {
  const p = new Parts();
  p.ball(look.top, [side * 0.02, -0.02, 0], 0.08);
  p.rod(look.top, [side * 0.03, -0.2, 0], 0.065, 0.36);
  p.rod(look.trim, [side * 0.035, -0.38, 0], 0.06, 0.04);
  p.ball(look.skin, [side * 0.035, -0.45, 0], 0.065);
  return p.build();
}
