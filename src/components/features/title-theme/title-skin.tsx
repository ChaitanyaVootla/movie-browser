import type { CSSProperties } from "react";
import { getTitleSkin, type SkinId } from "@/lib/title-theme/skins";
import { getTitleLook } from "@/lib/title-looks/registry";
import { LazyBlackHoleCanvas } from "./black-hole/lazy-black-hole";
import { LazyCodeRain } from "./code-rain/lazy-code-rain";
import { LazyDuneSand } from "./dune/lazy-dune-sand";
import { LazyEywaWisps } from "./eywa-wisps/lazy-eywa-wisps";
import { LazyOneRing } from "./one-ring/lazy-one-ring";
import { LazySnapDust } from "./snap-dust/lazy-snap-dust";
import { LazyTotem } from "./totem/lazy-totem";
import { LazyDoodles } from "./doodles/lazy-doodles";
import { LazyHud } from "./hud/lazy-hud";
import { LazyJokerCard } from "./joker-card/lazy-joker-card";
import { LazyMixtape } from "./mixtape/lazy-mixtape";
import { LazyTesseract } from "./tesseract/lazy-tesseract";
import { LazyBalloons } from "./balloons/lazy-balloons";
import { LazyTimeTurner } from "./time-turner/lazy-time-turner";
import { LazySootSprites } from "./soot-sprites/lazy-soot-sprites";
import { LazyFlux } from "./flux/lazy-flux";
import { LazyCompass } from "./compass/lazy-compass";
import { LazyDiary } from "./diary/lazy-diary";
import { LazyFrost } from "./frost/lazy-frost";
import { LazyGobletFire } from "./goblet-fire/lazy-goblet-fire";
import { LazyMemoryOrbs } from "./memory-orbs/lazy-memory-orbs";
import { LazyMjolnir } from "./mjolnir/lazy-mjolnir";
import { LazyWeb } from "./web/lazy-web";
import { LazySlingRing } from "./sling-ring/lazy-sling-ring";
import { LazyWheat } from "./wheat/lazy-wheat";
import { LazyCowboyHat } from "./cowboy-hat/lazy-cowboy-hat";
import { LazyShield } from "./shield/lazy-shield";
import { LazyIdol } from "./idol/lazy-idol";
import { LazyMarbles } from "./marbles/lazy-marbles";
import { LazyBatSwarm } from "./bat-swarm/lazy-bat-swarm";
import { LazyAmber } from "./amber/lazy-amber";
import { LazyBriefcase } from "./briefcase/lazy-briefcase";
import { LazyDalgona } from "./dalgona/lazy-dalgona";
import { LazyPaintCan } from "./paint-can/lazy-paint-can";
import { LazyRaven } from "./raven/lazy-raven";
import { LazySeedling } from "./seedling/lazy-seedling";
import { LazyTumbleweed } from "./tumbleweed/lazy-tumbleweed";
import { LazyMark42 } from "./mark42/lazy-mark42";
import { LazyRepulsor } from "./repulsor/lazy-repulsor";
import { LazyMjolnirShards } from "./mjolnir-shards/lazy-mjolnir-shards";
import { LazySokovia } from "./sokovia/lazy-sokovia";
import { LazyKimoyo } from "./kimoyo/lazy-kimoyo";
import { LazyRunicBox } from "./runic-box/lazy-runic-box";
import { LazyZune } from "./zune/lazy-zune";
import { LazySpider } from "./spider/lazy-spider";
import { LazyAnts } from "./ants/lazy-ants";
import { LazyLasso } from "./lasso/lazy-lasso";
import { LazyHarleyBat } from "./harley-bat/lazy-harley-bat";
import { LazyGoSign } from "./go-sign/lazy-go-sign";
import { LazyCompoundV } from "./compound-v/lazy-compound-v";
import { LazyLastShot } from "./last-shot/lazy-last-shot";
import { LazyTheBox } from "./the-box/lazy-the-box";
import { LazyClueEnvelope } from "./clue-envelope/lazy-clue-envelope";
import { LazyLighthouse } from "./lighthouse/lazy-lighthouse";
import { LazyIronChain } from "./iron-chain/lazy-iron-chain";
import { LazyNapkinPen } from "./napkin-pen/lazy-napkin-pen";
import { LazyOranges } from "./oranges/lazy-oranges";
import { LazyGoldCoin } from "./gold-coin/lazy-gold-coin";
import { LazyScholarRock } from "./scholar-rock/lazy-scholar-rock";
import { LazyGraveX } from "./grave-x/lazy-grave-x";
import { LazyDoofGuitar } from "./doof-guitar/lazy-doof-guitar";
import { LazyPathfinder } from "./pathfinder/lazy-pathfinder";
import { LazyGyrosphere } from "./gyrosphere/lazy-gyrosphere";
import { LazyCrossguard } from "./crossguard/lazy-crossguard";
import { LazyStudioLight } from "./studio-light/lazy-studio-light";
import { LazyAnemone } from "./anemone/lazy-anemone";
import { LazyClosetDoor } from "./closet-door/lazy-closet-door";
import { LazyCocoGuitar } from "./coco-guitar/lazy-coco-guitar";
import { LazyOceanHeart } from "./ocean-heart/lazy-ocean-heart";
import { LazyArrow } from "./arrow/lazy-arrow";
import { LazyPaperBoat } from "./paper-boat/lazy-paper-boat";
import { LazyProphecyOrb } from "./prophecy-orb/lazy-prophecy-orb";
import { LazyPensieve } from "./pensieve/lazy-pensieve";
import { LazyLocket } from "./locket/lazy-locket";
import { LazyProtegoDome } from "./protego-dome/lazy-protego-dome";
import { LazyUmbrella } from "./umbrella/lazy-umbrella";
import { LazyDevilWings } from "./devil-wings/lazy-devil-wings";
import { MORE_SKINS } from "./more-skins";
import { LazySpeedForce } from "./speed-force/lazy-speed-force";
import { LazyPortal } from "./portal/lazy-portal";
import { LazyEraTv } from "./era-tv/lazy-era-tv";
import { LazyOrigami } from "./origami/lazy-origami";
import { LazyRazorCap } from "./razor-cap/lazy-razor-cap";
import { LazyChainedDoors } from "./chained-doors/lazy-chained-doors";
import { LazyTrophy } from "./trophy/lazy-trophy";
import { LazyChalkboard } from "./chalkboard/lazy-chalkboard";
import { LazyPeepholeFrame } from "./peephole-frame/lazy-peephole-frame";
import { LazyHotDense } from "./hot-dense/lazy-hot-dense";
import { LazyMilkshake } from "./milkshake/lazy-milkshake";
import { LazyPostIt } from "./post-it/lazy-post-it";
import { LazyToyScalpel } from "./toy-scalpel/lazy-toy-scalpel";
import { LazyGlitterTears } from "./glitter-tears/lazy-glitter-tears";
import { LazyWitchCandles } from "./witch-candles/lazy-witch-candles";
import { PlayGuard } from "./play-guard";
import { parseStringLightsParams, type SkinParams } from "./skin-params";
import styles from "./title-skin.module.css";

/**
 * The "behind-title" slot: put this as the first child of the hero's content
 * container. A static registry lookup (no data, no Suspense), so the art paints
 * with the hero itself.
 */
export function TitleSkinSlot({ mediaType, id }: { mediaType: "movie" | "series"; id: number }) {
  const auto = getTitleSkin(mediaType, id);
  const authored = getTitleLook(mediaType, id)?.layers?.skin;
  // An authored skin (or authored "none") comes first; the registry entry says where it sits.
  if (authored === null) return null;
  const skinId = authored?.id ?? auto?.id;
  if (!skinId) return null;
  // An authored slot (presets set one) wins; else the registry's for this title.
  const slot = authored?.id === skinId && authored.slot ? authored.slot : auto?.id === skinId ? auto.slot : "behind-title";
  if (slot !== "behind-title") return null;
  return <TitleSkin skin={skinId} params={authored?.id === skinId ? authored.params : undefined} />;
}

/** Hero art for a hand-made skin, positioned over the hero section. */
export function TitleSkin({ skin, params }: { skin: SkinId; params?: SkinParams }) {
  return (
    <>
      <SkinArt skin={skin} params={params} />
      <PlayGuard />
    </>
  );
}

function SkinArt({ skin, params }: { skin: SkinId; params?: SkinParams }) {
  switch (skin) {
    case "black-hole":
      return <BlackHole params={params} />;
    case "christmas-lights":
      return <StringLights params={params} />;
    case "code-rain":
      return <LazyCodeRain params={params} />;
    case "dune":
      return <DuneSand params={params} />;
    case "eywa-wisps":
      return <LazyEywaWisps params={params} />;
    case "one-ring":
      return <LazyOneRing params={params} />;
    case "snap-dust":
      return <LazySnapDust params={params} />;
    case "totem":
      return <LazyTotem params={params} />;
    case "doodles":
      return <LazyDoodles params={params} />;
    case "hud":
      return <LazyHud params={params} />;
    case "joker-card":
      return <LazyJokerCard params={params} />;
    case "mixtape":
      return <LazyMixtape params={params} />;
    case "tesseract":
      return <LazyTesseract params={params} />;
    case "balloons":
      return <LazyBalloons params={params} />;
    case "time-turner":
      return <LazyTimeTurner params={params} />;
    case "soot-sprites":
      return <LazySootSprites params={params} />;
    case "flux":
      return <LazyFlux params={params} />;
    case "compass":
      return <LazyCompass params={params} />;
    case "diary":
      return <LazyDiary params={params} />;
    case "frost":
      return <LazyFrost params={params} />;
    case "goblet-fire":
      return <LazyGobletFire params={params} />;
    case "memory-orbs":
      return <LazyMemoryOrbs params={params} />;
    case "mjolnir":
      return <LazyMjolnir params={params} />;
    case "web":
      return <LazyWeb params={params} />;
    case "sling-ring":
      return <LazySlingRing params={params} />;
    case "wheat":
      return <LazyWheat params={params} />;
    case "tumbleweed":
      return <LazyTumbleweed params={params} />;
    case "cowboy-hat":
      return <LazyCowboyHat params={params} />;
    case "shield":
      return <LazyShield params={params} />;
    case "idol":
      return <LazyIdol params={params} />;
    case "marbles":
      return <LazyMarbles params={params} />;
    case "bat-swarm":
      return <LazyBatSwarm params={params} />;
    case "amber":
      return <LazyAmber params={params} />;
    case "briefcase":
      return <LazyBriefcase params={params} />;
    case "dalgona":
      return <LazyDalgona params={params} />;
    case "paint-can":
      return <LazyPaintCan params={params} />;
    case "raven":
      return <LazyRaven params={params} />;
    case "seedling":
      return <LazySeedling params={params} />;
    case "mark42":
      return <LazyMark42 params={params} />;
    case "repulsor":
      return <LazyRepulsor params={params} />;
    case "mjolnir-shards":
      return <LazyMjolnirShards params={params} />;
    case "sokovia":
      return <LazySokovia params={params} />;
    case "kimoyo":
      return <LazyKimoyo params={params} />;
    case "runic-box":
      return <LazyRunicBox params={params} />;
    case "zune":
      return <LazyZune params={params} />;
    case "spider":
      return <LazySpider params={params} />;
    case "ants":
      return <LazyAnts params={params} />;
    case "lasso":
      return <LazyLasso params={params} />;
    case "harley-bat":
      return <LazyHarleyBat params={params} />;
    case "go-sign":
      return <LazyGoSign params={params} />;
    case "compound-v":
      return <LazyCompoundV params={params} />;
    case "last-shot":
      return <LazyLastShot params={params} />;
    case "the-box":
      return <LazyTheBox params={params} />;
    case "clue-envelope":
      return <LazyClueEnvelope params={params} />;
    case "lighthouse":
      return <LazyLighthouse params={params} />;
    case "iron-chain":
      return <LazyIronChain params={params} />;
    case "napkin-pen":
      return <LazyNapkinPen params={params} />;
    case "oranges":
      return <LazyOranges params={params} />;
    case "gold-coin":
      return <LazyGoldCoin params={params} />;
    case "scholar-rock":
      return <LazyScholarRock params={params} />;
    case "grave-x":
      return <LazyGraveX params={params} />;
    case "doof-guitar":
      return <LazyDoofGuitar params={params} />;
    case "pathfinder":
      return <LazyPathfinder params={params} />;
    case "gyrosphere":
      return <LazyGyrosphere params={params} />;
    case "crossguard":
      return <LazyCrossguard params={params} />;
    case "studio-light":
      return <LazyStudioLight params={params} />;
    case "anemone":
      return <LazyAnemone params={params} />;
    case "closet-door":
      return <LazyClosetDoor params={params} />;
    case "coco-guitar":
      return <LazyCocoGuitar params={params} />;
    case "ocean-heart":
      return <LazyOceanHeart params={params} />;
    case "arrow":
      return <LazyArrow params={params} />;
    case "paper-boat":
      return <LazyPaperBoat params={params} />;
    case "prophecy-orb":
      return <LazyProphecyOrb params={params} />;
    case "pensieve":
      return <LazyPensieve params={params} />;
    case "locket":
      return <LazyLocket params={params} />;
    case "protego-dome":
      return <LazyProtegoDome params={params} />;
    case "umbrella":
      return <LazyUmbrella params={params} />;
    case "devil-wings":
      return <LazyDevilWings params={params} />;
    case "speed-force":
      return <LazySpeedForce params={params} />;
    case "portal":
      return <LazyPortal params={params} />;
    case "era-tv":
      return <LazyEraTv params={params} />;
    case "origami":
      return <LazyOrigami params={params} />;
    case "razor-cap":
      return <LazyRazorCap params={params} />;
    case "chained-doors":
      return <LazyChainedDoors params={params} />;
    case "trophy":
      return <LazyTrophy params={params} />;
    case "chalkboard":
      return <LazyChalkboard params={params} />;
    case "peephole-frame":
      return <LazyPeepholeFrame params={params} />;
    case "hot-dense":
      return <LazyHotDense params={params} />;
    case "milkshake":
      return <LazyMilkshake params={params} />;
    case "post-it":
      return <LazyPostIt params={params} />;
    case "toy-scalpel":
      return <LazyToyScalpel params={params} />;
    case "glitter-tears":
      return <LazyGlitterTears params={params} />;
    case "witch-candles":
      return <LazyWitchCandles params={params} />;
    default: {
      const More = MORE_SKINS[skin];
      return More ? <More params={params} /> : null;
    }
  }
}

/**
 * Interstellar: a real-time ray-traced Schwarzschild black hole (WebGL,
 * `black-hole/`), lazily loaded on the client. The CSS drawing below is the
 * server-rendered first paint and the fallback when WebGL is unavailable; it
 * fades out once the canvas has drawn its first frame (`:has()` in the CSS).
 */
function BlackHole({ params }: { params?: SkinParams }) {
  return (
    <div aria-hidden="true" className={styles.blackHole}>
      <div className={styles.cssArt}>
        <div className={styles.halo} />
        <div className={styles.diskTilt}>
          <div className={styles.disk} />
        </div>
        <div className={styles.horizon} />
        <div className={styles.photonRing} />
      </div>
      <LazyBlackHoleCanvas params={params} />
    </div>
  );
}

/**
 * Dune: the logo becomes sand and a sandworm breaches beside it (`dune/`). The
 * server renders an empty layer; the canvas arrives with its lazy chunk and
 * only then takes over from the logo image.
 */
function DuneSand({ params }: { params?: SkinParams }) {
  return (
    <div aria-hidden="true" className={styles.dune}>
      <LazyDuneSand params={params} />
    </div>
  );
}

function StringLights({ params }: { params?: SkinParams }) {
  const { count, colors } = parseStringLightsParams(params);
  // A wire that sags between three hooks. Deterministic positions (cached HTML).
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const sag = Math.abs(Math.sin(t * Math.PI * 2)) * 34; // two sags
    return {
      left: `${2 + t * 96}%`,
      top: `${10 + sag}px`,
      color: colors[(i * 3) % colors.length],
      // Each bulb blinks on its own beat; a few stay dark longer, like a real string.
      delay: `${((i * 0.37) % 2.6).toFixed(2)}s`,
      duration: `${(1.6 + ((i * 7) % 5) * 0.35).toFixed(2)}s`,
      tilt: `${((i * 23) % 30) - 15}deg`,
    };
  });

  return (
    <div aria-hidden="true" className={styles.lights}>
      <svg className={styles.wire} viewBox="0 0 100 50" preserveAspectRatio="none">
        <path d="M0,8 Q25,62 50,8 Q75,62 100,8" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className={styles.bulb}
          style={
            {
              left: b.left,
              top: b.top,
              "--bulb": b.color,
              "--delay": b.delay,
              "--dur": b.duration,
              "--tilt": b.tilt,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
