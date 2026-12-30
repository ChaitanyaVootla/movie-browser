/** All that the game is made of, and where it is just now. Pure: no DOM, no GL. */
import { createCaseBody } from "./case-body";
import { createCasePose, solveCase, type CaseFrame } from "./case-pose";
import { createCues } from "./cues";
import type { Air, Scrap } from "./debris";
import { roadGround, type Ground } from "./ground";
import type { HeroScene } from "./layout";
import { createLoot } from "./loot";
import { createNiffler } from "./niffler";
import { createSkeleton } from "./niffler-pose";
import type { V3 } from "./vec";
import { CASE_TILT, onLayer, TITLE_TILT } from "./view";
import { foldedWings } from "./wings";

export type Act = "claws" | "bill" | "thief" | "wings";

export function createWorld(rng: () => number) {
  const pose = createCasePose();
  const w = {
    rng, pose,
    body: createCaseBody(),
    beast: createNiffler(),
    bones: createSkeleton(),
    wings: foldedWings(),
    loot: createLoot(),
    scraps: [] as Scrap[],
    cues: createCues(),
    scene: null as HeroScene | null,
    box: solveCase(pose, [0, 0, 0], 1) as CaseFrame,
    time: 0,
    /** Times it was pressed shut. */
    goes: 0,
    act: null as Act | null,
    /** Something is over: only the small invitations go on. */
    resting: true,
    /** He is out of the case (and from where he is seen: 0 = over the street, 1 = over the title). */
    out: false,
    over: 0,
    wantOver: 0,
    storm: 0,
    wantStorm: 0,
    flash: 0,
    gust: 0,
    blast: 0,
    /** Shudder of the title, px. */
    shudder: 0,
    held: false,
    beatFrom: 0,
    nextRest: 0,
    scale: () => (w.scene ? w.scene.unit / 19.5 : 1),
    air: (): Air => {
      const s = w.scene;
      return { x: s ? s.body.left + s.body.width * 0.5 : 0, y: s ? s.body.top + s.body.height * 0.4 : 0, gust: w.gust * 620 * w.scale(), floor: s ? s.body.top + s.body.height * 0.97 : 0, reach: (s?.width ?? 1000) * 0.36 };
    },
    ground: (): Ground => (w.scene?.title && w.over > 0.5 ? w.scene.title.ground : roadGround(w.scene?.foot[1] ?? 0)),
    lootHome: () => {
      const l = w.scene?.title?.letter;
      return l ? { x: l.left + l.width / 2, y: l.top + l.height / 2 } : { x: 0, y: 0 };
    },
    beastTilt: () => CASE_TILT + (TITLE_TILT - CASE_TILT) * w.over,
    beastFoot: (): V3 => {
      const s = w.scene;
      if (!s) return [0, 0, 0];
      const own: V3 = [w.beast.at[0], s.title ? s.title.ground.body(w.beast.at[0]) : s.foot[1], 0];
      const k = w.over;
      return [s.foot[0] + (own[0] - s.foot[0]) * k, s.foot[1] + (own[1] - s.foot[1]) * k, s.foot[2] * (1 - k)];
    },
    layerOf: (v: V3) => (w.scene ? onLayer(v, w.beastFoot(), w.beastTilt(), w.scene.lens) : { x: 0, y: 0, scale: 1 }),
  };
  return w;
}
export type World = ReturnType<typeof createWorld>;
