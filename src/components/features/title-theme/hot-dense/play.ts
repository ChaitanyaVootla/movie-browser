/** Hold and let go: what the hand does to the universe, second by second. No DOM, so it can be tested. */
import { atRest, eventSeconds, FULL_S, FUSE_S, fuseFall, INVITE_POWER, outSeconds, powerOf, pullAfter, pulledAt, TAP_POWER, TAP_PULL_S, universeAt, type UniverseState } from "./timeline";
import { smoothstep } from "../kit";

type Phase =
  | { at: "rest" }
  /** In a hand. */
  | { at: "held"; s: number }
  /** Pulling by itself: after a click (all the way), or as an invitation. */
  | { at: "auto"; s: number; from: number; power: number }
  /** A small shiver that dies away. */
  | { at: "easing"; pull: number }
  | { at: "out"; since: number; power: number; card: boolean; from: number };

export interface Play {
  step: (dt: number) => UniverseState;
  press: () => boolean;
  /** `true` when it went off; a very short press waits for the click instead. */
  release: () => boolean;
  /** A plain click: the full bang by itself. */
  tap: () => boolean;
  /** The small one it does alone. */
  invite: () => void;
  shiver: () => void;
  readonly busy: boolean;
  readonly held: boolean;
}
/** Shorter than this is a click (or a finger that starts to scroll), not a hold. */
const SHORT_S = 0.22;
/** A press while the universe is out calls it back this much faster. */
const HURRY = 2.6;

export function createPlay(): Play {
  let phase: Phase = { at: "rest" };
  let plays = 0;
  let hurry = false;
  let shiverAt = 0;
  const letGo = (power: number, pull: number, card: boolean) => {
    phase = { at: "out", since: -FUSE_S, power, card, from: pull };
    hurry = false;
    plays++;
  };
  /** The title card comes with a full hold, and with every second bang. */
  const earnsCard = (full: boolean) => full || plays % 2 === 1;

  return {
    get busy() {
      return phase.at !== "rest";
    },
    get held() {
      return phase.at === "held";
    },
    step: (dt) => {
      switch (phase.at) {
        case "held":
          phase.s += dt;
          return pulledAt(pullAfter(phase.s));
        case "auto": {
          phase.s += dt;
          const k = phase.s / TAP_PULL_S;
          const goal = phase.power > 0.6 ? 1 : 0.5;
          const pull = phase.from + (goal - phase.from) * smoothstep(0, 1, k);
          if (k >= 1) letGo(phase.power, pull, phase.power > 0.6 && earnsCard(false));
          return pulledAt(pull);
        }
        case "easing": {
          if (shiverAt > 0) {
            shiverAt -= dt;
            phase.pull += (0.3 - phase.pull) * Math.min(1, dt * 5);
          } else phase.pull -= Math.max(phase.pull * 5, 0.05) * dt;
          if (phase.pull <= 0.004) {
            phase = { at: "rest" };
            return atRest();
          }
          return pulledAt(phase.pull);
        }
        case "out": {
          phase.since += dt * (hurry && phase.since < outSeconds(phase.power) + 1 ? HURRY : 1);
          if (phase.since < 0) return pulledAt(phase.from, fuseFall(phase.since), phase.power);
          if (phase.since >= eventSeconds(phase.power, phase.card)) {
            phase = { at: "rest" };
            return atRest();
          }
          return universeAt(phase.since, phase.power, phase.card);
        }
        default:
          return atRest();
      }
    },
    press: () => {
      if (phase.at === "out") {
        hurry = phase.since > 0.4;
        return false;
      }
      const pull = phase.at === "easing" ? phase.pull : 0;
      phase = { at: "held", s: -Math.log(1 - Math.min(0.9, pull)) / 1.55 };
      return true;
    },
    release: () => {
      if (phase.at !== "held") return false;
      const { s } = phase;
      if (s < SHORT_S) {
        shiverAt = 0;
        phase = { at: "easing", pull: pullAfter(s) };
        return false;
      }
      letGo(powerOf(s), pullAfter(s), earnsCard(s >= FULL_S * 0.95));
      return true;
    },
    tap: () => {
      if (phase.at !== "rest" && phase.at !== "easing") return phase.at === "out";
      phase = { at: "auto", s: 0, from: phase.at === "easing" ? phase.pull : 0, power: TAP_POWER };
      return true;
    },
    invite: () => {
      if (phase.at === "rest") phase = { at: "auto", s: 0, from: 0, power: INVITE_POWER };
    },
    shiver: () => {
      if (phase.at !== "rest") return;
      shiverAt = 0.7;
      phase = { at: "easing", pull: 0.01 };
    },
  };
}
