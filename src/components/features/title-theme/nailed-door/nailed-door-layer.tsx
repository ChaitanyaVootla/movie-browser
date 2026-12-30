"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { pageEnd } from "../climbing-grains/page-end";
import { SurfaceLayer, type SurfaceSpec } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { moveStill } from "./aside";
import { DOOR, doorOf, manBeside, play as playDoor } from "./door";
import { Outside } from "./outside";

function withForest(): { view: Outside; spec: SurfaceSpec } {
  const view = new Outside();
  const spec: SurfaceSpec = {
    ...DOOR,
    play: (stage) => {
      const d = doorOf(stage.scene);
      view.show(stage.scene, d.x0, d.top, d.x1, stage.scene.phone ? d.edge[3] : 0);
      return playDoor(stage, pageEnd(view.section, stage.scene.phone, stage.scene.height));
    },
  };
  return { view, spec };
}

/** The Hateful Eight: the cabin door that does not stay shut. The title is painted on it, a blizzard blows through the winter forest outside, the hand nails boards. */
export default function NailedDoorLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  const [{ view, spec }] = useState(withForest);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return;
    const back = moveStill(section, DOOR.picture, manBeside);
    const close = view.mount(section);
    return () => {
      close();
      back();
    };
  }, [view]);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={spec} />
    </>
  );
}
