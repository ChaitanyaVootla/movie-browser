/** The waves as numbers (pure): how far they have rolled, and the rings on them. */
import { RINGS } from "./material";

const TURN = Math.PI * 2;

/** Rolls in whole waves, so that the sea always comes to rest in the same picture. */
export class Swell {
  at = 0;
  /** 0 = as always, 1 = a big one. */
  surge = 0;
  private goal = 0;
  private pace = 0;
  private wild = false;

  roll(waves: number, wild: boolean): void {
    if (wild) this.wild = true;
    this.goal = Math.min(this.goal + waves * TURN, this.at + 2.2 * TURN);
    // It stays a whole number of waves.
    this.goal = Math.ceil(this.goal / TURN - 1e-6) * TURN;
  }

  /** True while it rolls. */
  step(dt: number): boolean {
    const left = this.goal - this.at;
    if (left < 0.004 && this.pace < 0.03 && this.surge < 0.01) {
      this.goal = this.at = this.pace = this.surge = 0;
      this.wild = false;
      return false;
    }
    const most = this.wild ? 2.7 : 1.55;
    this.pace += (Math.min(most, left * 1.15) - this.pace) * (1 - Math.exp(-dt * 2.4));
    this.at += this.pace * dt;
    if (this.wild && left < 2.2) this.wild = false;
    this.surge += ((this.wild ? 1 : 0) - this.surge) * (1 - Math.exp(-dt * (this.wild ? 2.2 : 1.1)));
    return true;
  }
}

interface Ring {
  x: number;
  z: number;
  age: number;
  much: number;
}
const LASTS = 3.4;

export class Rings {
  private list: Ring[] = [];

  send(x: number, z: number, much: number): void {
    this.list.push({ x, z, age: 0, much });
    if (this.list.length > RINGS) this.list.shift();
  }
  step(dt: number): boolean {
    for (const r of this.list) r.age += dt;
    this.list = this.list.filter((r) => r.age < LASTS);
    return this.list.length > 0;
  }
  /** Middle, how far out, how bright; always `RINGS` of them. */
  values(): number[] {
    return Array.from({ length: RINGS }, (_, i) => {
      const r = this.list[i];
      if (!r) return [0, 0, 0, 0];
      const k = r.age / LASTS;
      return [r.x, r.z, 0.05 + 2.4 * (1 - (1 - k) ** 1.6), r.much * (1 - k) ** 1.4 * Math.min(1, r.age * 9)];
    }).flat();
  }
}
