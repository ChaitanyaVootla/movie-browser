/**
 * The black hole: public, supported surface of this folder.
 *
 * Owner: the title-theme black-hole skin (Interstellar). Other features (the
 * Interstellar Spotlight explainer) import ONLY from here; everything else in
 * the folder is internal and may change.
 *
 * Deliberately no React components and no CSS in this file: it is safe to import
 * from a "use client" module without pulling the title hero into its bundle
 * (`performance.md` item 15, barrel imports). The title page's own components
 * are `./lazy-black-hole` (LazyBlackHoleCanvas) and `./black-hole-canvas`.
 *
 * RENDERER (WebGL2, real-time Schwarzschild ray tracing through pre-integrated geodesics)
 *   createBlackHoleRenderer(canvas, params?) -> BlackHoleRenderer; throws without WebGL2.
 *     .ready()          true once shaders are linked (polls, never blocks); throws if they failed
 *     .draw(frame)      one frame; FrameInput below
 *     .setParams(p)     live change, uniforms only: no rebuild, no blank frame (LiveParams)
 *     .params()         params in effect, defaults filled in
 *     .dispose()        frees GL objects and the context
 *   BlackHoleParams: elevationDeg, rollDeg (default camera); rIn, rOut (rs); spin (+1/-1);
 *     exposure; stars; beam (Doppler beaming power); bloom; and the optional explainer
 *     switches disk (default true), shift (colour-shift exponent, default 0.15; 1 = physical),
 *     gravRedshift (default true), loopedOnly (only light that looped round the hole: the
 *     photon ring, k >= 1 disk images and far-side star twins; default false).
 *     DEFAULT_PARAMS is the title page's look; resolveParams() fills and clamps.
 *   FrameInput (per frame): time, width/height (device px), rsPerPx, brand (sRGB),
 *     band (title box to dim; [0,0,0,0] = none), and optional camera (CameraAngles),
 *     samples (1|2), fade (0..1), center ([x, y] device px, GL y-up: where the hole sits,
 *     default the canvas centre), sky (where black space + stars show; default all),
 *     skyAngle (the sky's slow turn, rad), starDensity (1 = desktop).
 *   cameraBasis(angles), SHADOW_RADIUS_RS (apparent shadow radius on the screen plane, rs).
 *
 * CAMERA RIG (pure: springs from the visitor's input to a camera pose)
 *   targetPose(input) -> CameraPose; restingRig(pose); stepRig(state, target, dt);
 *   rigAtRest; rigSpeed; tiltOffsets; dragAzimuth; ELEVATION_MIN/MAX.
 *
 * INPUTS (DOM, all listeners passive on window)
 *   attachRigInputs({ hero, holeCenter, orbit }) -> RigInputs (pointer, falling,
 *   extraAzimuth/Elevation, update(dt), dispose()).
 *
 * PLACEMENT (pure; the title hero's rule: the hole clear of the title)
 *   placeHole(input) -> Placement.
 */

export {
  createBlackHoleRenderer,
  cameraBasis,
  resolveParams,
  DEFAULT_PARAMS,
  DEFAULT_SHIFT,
  SHADOW_RADIUS_RS,
  type BlackHoleParams,
  type BlackHoleRenderer,
  type CameraAngles,
  type FrameInput,
  type LiveParams,
  type ResolvedParams,
} from "./renderer";

export {
  targetPose,
  restingRig,
  stepRig,
  rigAtRest,
  rigSpeed,
  tiltOffsets,
  dragAzimuth,
  ELEVATION_MIN,
  ELEVATION_MAX,
  type CameraPose,
  type RigInput,
  type RigState,
  type TiltState,
} from "./camera-rig";

export { attachRigInputs, type RigInputs } from "./rig-inputs";

export { placeHole, type Placement, type PlaceInput, type Rect } from "./placement";
