"use client";

import { useLayoutEffect, useRef } from "react";
import { MeshLayer } from "../kit/mesh/mesh-layer";
import { moveStill } from "../nailed-door/aside";
import type { SkinParams } from "../skin-params";
import { BLACK_NOTEBOOK } from "./black-notebook";
import { besideTheBook } from "./seat";

/** Death Note: the title in chalk on an old black notebook that opens by itself. */
export default function BlackNotebookLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the stage measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, BLACK_NOTEBOOK.picture, besideTheBook) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <MeshLayer spec={BLACK_NOTEBOOK} />
    </>
  );
}
