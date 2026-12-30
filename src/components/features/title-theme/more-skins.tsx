import type { ComponentType } from "react";
import type { SkinParams } from "./skin-params";
import type { SkinId } from "@/lib/title-theme/skins";
import { LazyRingMail } from "./ring-mail/lazy-ring-mail";
import { LazyShieldWall } from "./shield-wall/lazy-shield-wall";
import { LazyGoldHoard } from "./gold-hoard/lazy-gold-hoard";
import { LazyLiquidSteel } from "./liquid-steel/lazy-liquid-steel";
import { LazySteelPress } from "./steel-press/lazy-steel-press";
import { LazyLavaRiver } from "./lava-river/lazy-lava-river";
import { LazyGraveEarth } from "./grave-earth/lazy-grave-earth";
import { LazyLivingSand } from "./living-sand/lazy-living-sand";
import { LazyStickLines } from "./stick-lines/lazy-stick-lines";
import { LazySleepPod } from "./sleep-pod/lazy-sleep-pod";
import { LazyGlowTide } from "./glow-tide/lazy-glow-tide";
import { LazyGoldTrident } from "./gold-trident/lazy-gold-trident";
import { LazySeaTail } from "./sea-tail/lazy-sea-tail";
import { LazyGalaxyMarble } from "./galaxy-marble/lazy-galaxy-marble";
import { LazyTrappedLightning } from "./trapped-lightning/lazy-trapped-lightning";
import { LazyBlindSlats } from "./blind-slats/lazy-blind-slats";
import { LazyMirrorHall } from "./mirror-hall/lazy-mirror-hall";
import { LazyEchoRain } from "./echo-rain/lazy-echo-rain";
import { LazyTornPosters } from "./torn-posters/lazy-torn-posters";
import { LazyPaperPunch } from "./paper-punch/lazy-paper-punch";
import { LazyCutPaper } from "./cut-paper/lazy-cut-paper";
import { LazyWindsorKnot } from "./windsor-knot/lazy-windsor-knot";
import { LazyPuppetStrings } from "./puppet-strings/lazy-puppet-strings";
import { LazyBigSail } from "./big-sail/lazy-big-sail";
import { LazyCornRows } from "./corn-rows/lazy-corn-rows";
import { LazyWetMoss } from "./wet-moss/lazy-wet-moss";
import { LazyHatchLight } from "./hatch-light/lazy-hatch-light";
import { LazyNailedDoor } from "./nailed-door/lazy-nailed-door";
import { LazyViolinWood } from "./violin-wood/lazy-violin-wood";
import { LazyJungleDrums } from "./jungle-drums/lazy-jungle-drums";
import { LazyCandyPaint } from "./candy-paint/lazy-candy-paint";
import { LazyStairSpring } from "./stair-spring/lazy-stair-spring";
import { LazyStaplerJelly } from "./stapler-jelly/lazy-stapler-jelly";
import { LazyThinGarlic } from "./thin-garlic/lazy-thin-garlic";
import { LazyBlackNotebook } from "./black-notebook/lazy-black-notebook";
import { LazyPlasticWrap } from "./plastic-wrap/lazy-plastic-wrap";
import { LazyMeshSkin } from "./mesh-skin/lazy-mesh-skin";
import { LazyVoiceThread } from "./voice-thread/lazy-voice-thread";
import { LazyRabbitHole } from "./rabbit-hole/lazy-rabbit-hole";
import { LazySilentRing } from "./silent-ring/lazy-silent-ring";
import { LazyCeilingChess } from "./ceiling-chess/lazy-ceiling-chess";
import { LazyPointingKnives } from "./pointing-knives/lazy-pointing-knives";
import { LazyGlacierNut } from "./glacier-nut/lazy-glacier-nut";
import { LazyPowerAura } from "./power-aura/lazy-power-aura";
import { LazyRewindBlast } from "./rewind-blast/lazy-rewind-blast";
import { LazyDataRot } from "./data-rot/lazy-data-rot";
import { LazyCliffNet } from "./cliff-net/lazy-cliff-net";
import { LazyStolenPlans } from "./stolen-plans/lazy-stolen-plans";
import { LazyPhotonFire } from "./photon-fire/lazy-photon-fire";
import { LazySeaChest } from "./sea-chest/lazy-sea-chest";
import { LazyBeardedAxe } from "./bearded-axe/lazy-bearded-axe";
import { LazyTreeProof } from "./tree-proof/lazy-tree-proof";
import { LazyRingChart } from "./ring-chart/lazy-ring-chart";
import { LazyRedCape } from "./red-cape/lazy-red-cape";
import { LazyYellowUmbrella } from "./yellow-umbrella/lazy-yellow-umbrella";
import { LazyPayPhone } from "./pay-phone/lazy-pay-phone";
import { LazyPocketBuilding } from "./pocket-building/lazy-pocket-building";
import { LazySteelWing } from "./steel-wing/lazy-steel-wing";
import { LazyPrideSunrise } from "./pride-sunrise/lazy-pride-sunrise";
import { LazyRoundDoor } from "./round-door/lazy-round-door";
import { LazyMouseSpool } from "./mouse-spool/lazy-mouse-spool";
import { LazyBeastCase } from "./beast-case/lazy-beast-case";
import { LazyRadioDial } from "./radio-dial/lazy-radio-dial";
import { LazyWetOil } from "./wet-oil/lazy-wet-oil";
import { LazyCaveDrip } from "./cave-drip/lazy-cave-drip";
import { LazyGlowForest } from "./glow-forest/lazy-glow-forest";
import { LazyXrayPlate } from "./xray-plate/lazy-xray-plate";
import { LazyGreenSill } from "./green-sill/lazy-green-sill";
import { LazyWeightless } from "./weightless/lazy-weightless";
import { LazyStillWater } from "./still-water/lazy-still-water";
import { LazyOneWayGlass } from "./one-way-glass/lazy-one-way-glass";
import { LazyInkScroll } from "./ink-scroll/lazy-ink-scroll";
import { LazyLeafSpiral } from "./leaf-spiral/lazy-leaf-spiral";
import { LazyBrushWater } from "./brush-water/lazy-brush-water";
import { LazyMagnifier } from "./magnifier/lazy-magnifier";
import { LazyBareBulb } from "./bare-bulb/lazy-bare-bulb";
import { LazyRoadLights } from "./road-lights/lazy-road-lights";
import { LazyPineBoards } from "./pine-boards/lazy-pine-boards";
import { LazyBowString } from "./bow-string/lazy-bow-string";
import { LazyLightNerves } from "./light-nerves/lazy-light-nerves";
import { LazyBlackGlass } from "./black-glass/lazy-black-glass";
import { LazyOrangeHaze } from "./orange-haze/lazy-orange-haze";
import { LazyBubbleGum } from "./bubble-gum/lazy-bubble-gum";
import { LazyTracingPaper } from "./tracing-paper/lazy-tracing-paper";
import { LazyPianoRoll } from "./piano-roll/lazy-piano-roll";
import { LazyVoxelWall } from "./voxel-wall/lazy-voxel-wall";
import { LazySoftVinyl } from "./soft-vinyl/lazy-soft-vinyl";
import { LazyWoodenBlocks } from "./wooden-blocks/lazy-wooden-blocks";
import { LazyYellowJelly } from "./yellow-jelly/lazy-yellow-jelly";
import { LazyChocolateRiver } from "./chocolate-river/lazy-chocolate-river";
import { LazySugarIcing } from "./sugar-icing/lazy-sugar-icing";
import { LazyNeonGlass } from "./neon-glass/lazy-neon-glass";
import { LazySaltCrust } from "./salt-crust/lazy-salt-crust";
import { LazyLakeIce } from "./lake-ice/lazy-lake-ice";
import { LazyRedBlade } from "./red-blade/lazy-red-blade";
import { LazyFernFog } from "./fern-fog/lazy-fern-fog";
import { LazyMycelium } from "./mycelium/lazy-mycelium";
import { LazyClimbingGrains } from "./climbing-grains/lazy-climbing-grains";
import { LazyNightShutters } from "./night-shutters/lazy-night-shutters";
import { LazySixPaints } from "./six-paints/lazy-six-paints";
import { LazyCardWall } from "./card-wall/lazy-card-wall";
import { LazyGuilloche } from "./guilloche/lazy-guilloche";
import { LazyFalseSmoke } from "./false-smoke/lazy-false-smoke";
import { LazyTinySun } from "./tiny-sun/lazy-tiny-sun";
import { LazyDominoes } from "./dominoes/lazy-dominoes";
import { LazyHotGrain } from "./hot-grain/lazy-hot-grain";
import { LazyRainMarble } from "./rain-marble/lazy-rain-marble";
import { LazyOneFlame } from "./one-flame/lazy-one-flame";
import { LazyVinylGroove } from "./vinyl-groove/lazy-vinyl-groove";
import { LazyStageLamps } from "./stage-lamps/lazy-stage-lamps";
import { LazyBrassCymbal } from "./brass-cymbal/lazy-brass-cymbal";
import { LazyColdTide } from "./cold-tide/lazy-cold-tide";
import { LazyInstantPhotos } from "./instant-photos/lazy-instant-photos";
import { LazyRedEnamel } from "./red-enamel/lazy-red-enamel";
import { LazyPrintDots } from "./print-dots/lazy-print-dots";
import { LazySilverEtch } from "./silver-etch/lazy-silver-etch";
import { LazyBlackFeathers } from "./black-feathers/lazy-black-feathers";
import { LazyFerrofluid } from "./ferrofluid/lazy-ferrofluid";
import { LazySteamWall } from "./steam-wall/lazy-steam-wall";
import { LazySlateScales } from "./slate-scales/lazy-slate-scales";
import { LazyRoseVine } from "./rose-vine/lazy-rose-vine";
import { LazyDarkDuct } from "./dark-duct/lazy-dark-duct";
import { LazyStormFront } from "./storm-front/lazy-storm-front";
import { LazyChocolateBox } from "./chocolate-box/lazy-chocolate-box";
import { LazyStoneBreach } from "./stone-breach/lazy-stone-breach";
import { LazyPinstripe } from "./pinstripe/lazy-pinstripe";
import { LazyMagicSilk } from "./magic-silk/lazy-magic-silk";
import { LazyIvyWalls } from "./ivy-walls/lazy-ivy-walls";
import { LazyLetterWheels } from "./letter-wheels/lazy-letter-wheels";
import { LazyFizzGlass } from "./fizz-glass/lazy-fizz-glass";
import { LazySnowField } from "./snow-field/lazy-snow-field";
import { LazyStarSaber } from "./star-saber/lazy-star-saber";
import { LazyVelvet } from "./velvet/lazy-velvet";
import { LazyBlackLacquer } from "./black-lacquer/lazy-black-lacquer";
import { LazyKnitwork } from "./knitwork/lazy-knitwork";
import { LazyRibbedGlass } from "./ribbed-glass/lazy-ribbed-glass";
import { LazyBasalt } from "./basalt/lazy-basalt";
import { LazyLeafPile } from "./leaf-pile/lazy-leaf-pile";
import { LazyMatchField } from "./match-field/lazy-match-field";
import { LazyCopperPan } from "./copper-pan/lazy-copper-pan";
import { LazyLetterTowers } from "./letter-towers/lazy-letter-towers";
import { LazyElastic } from "./elastic/lazy-elastic";
import { LazyStrayShadows } from "./stray-shadows/lazy-stray-shadows";
import { LazyEmberBed } from "./ember-bed/lazy-ember-bed";
import { LazyBreathGlass } from "./breath-glass/lazy-breath-glass";
import { LazyBogBubbles } from "./bog-bubbles/lazy-bog-bubbles";
import { LazySilkMoth } from "./silk-moth/lazy-silk-moth";
import { LazyCreepingFrost } from "./creeping-frost/lazy-creeping-frost";
import { LazyBrassWorks } from "./brass-works/lazy-brass-works";
import { LazyNightLights } from "./night-lights/lazy-night-lights";
import { LazyLivingInk } from "./living-ink/lazy-living-ink";
import { LazyLiveCables } from "./live-cables/lazy-live-cables";
import { LazyForceLift } from "./force-lift/lazy-force-lift";
import { LazyAshBat } from "./ash-bat/lazy-ash-bat";
import { LazyFireBat } from "./fire-bat/lazy-fire-bat";
import { LazyTwinKatanas } from "./twin-katanas/lazy-twin-katanas";
import { LazySunkenPlace } from "./sunken-place/lazy-sunken-place";

/** The next 100 by votes (Dec 25 2026): TitleSkin falls through to this table. */
export const MORE_SKINS: Partial<Record<SkinId, ComponentType<{ params?: SkinParams }>>> = {
  "pride-sunrise": LazyPrideSunrise,
  "round-door": LazyRoundDoor,
  "mouse-spool": LazyMouseSpool,
  "beast-case": LazyBeastCase,
  "radio-dial": LazyRadioDial,
  "wet-oil": LazyWetOil,
  "cave-drip": LazyCaveDrip,
  "glow-forest": LazyGlowForest,
  "xray-plate": LazyXrayPlate,
  "green-sill": LazyGreenSill,
  "weightless": LazyWeightless,
  "still-water": LazyStillWater,
  "one-way-glass": LazyOneWayGlass,
  "ink-scroll": LazyInkScroll,
  "leaf-spiral": LazyLeafSpiral,
  "brush-water": LazyBrushWater,
  "magnifier": LazyMagnifier,
  "bare-bulb": LazyBareBulb,
  "road-lights": LazyRoadLights,
  "pine-boards": LazyPineBoards,
  "bow-string": LazyBowString,
  "light-nerves": LazyLightNerves,
  "black-glass": LazyBlackGlass,
  "orange-haze": LazyOrangeHaze,
  "bubble-gum": LazyBubbleGum,
  "tracing-paper": LazyTracingPaper,
  "piano-roll": LazyPianoRoll,
  "voxel-wall": LazyVoxelWall,
  "soft-vinyl": LazySoftVinyl,
  "wooden-blocks": LazyWoodenBlocks,
  "yellow-jelly": LazyYellowJelly,
  "chocolate-river": LazyChocolateRiver,
  "sugar-icing": LazySugarIcing,
  "neon-glass": LazyNeonGlass,
  "salt-crust": LazySaltCrust,
  "lake-ice": LazyLakeIce,
  "red-blade": LazyRedBlade,
  "fern-fog": LazyFernFog,
  "mycelium": LazyMycelium,
  "climbing-grains": LazyClimbingGrains,
  "night-shutters": LazyNightShutters,
  "six-paints": LazySixPaints,
  "card-wall": LazyCardWall,
  "guilloche": LazyGuilloche,
  "false-smoke": LazyFalseSmoke,
  "tiny-sun": LazyTinySun,
  "dominoes": LazyDominoes,
  "hot-grain": LazyHotGrain,
  "rain-marble": LazyRainMarble,
  "one-flame": LazyOneFlame,
  "vinyl-groove": LazyVinylGroove,
  "stage-lamps": LazyStageLamps,
  "brass-cymbal": LazyBrassCymbal,
  "cold-tide": LazyColdTide,
  "instant-photos": LazyInstantPhotos,
  "red-enamel": LazyRedEnamel,
  "print-dots": LazyPrintDots,
  "silver-etch": LazySilverEtch,
  "black-feathers": LazyBlackFeathers,
  "ferrofluid": LazyFerrofluid,
  "steam-wall": LazySteamWall,
  "slate-scales": LazySlateScales,
  "rose-vine": LazyRoseVine,
  "dark-duct": LazyDarkDuct,
  "storm-front": LazyStormFront,
  "chocolate-box": LazyChocolateBox,
  "stone-breach": LazyStoneBreach,
  "pinstripe": LazyPinstripe,
  "magic-silk": LazyMagicSilk,
  "ivy-walls": LazyIvyWalls,
  "letter-wheels": LazyLetterWheels,
  "fizz-glass": LazyFizzGlass,
  "snow-field": LazySnowField,
  "star-saber": LazyStarSaber,
  "velvet": LazyVelvet,
  "black-lacquer": LazyBlackLacquer,
  "knitwork": LazyKnitwork,
  "ribbed-glass": LazyRibbedGlass,
  "basalt": LazyBasalt,
  "leaf-pile": LazyLeafPile,
  "match-field": LazyMatchField,
  "copper-pan": LazyCopperPan,
  "letter-towers": LazyLetterTowers,
  "elastic": LazyElastic,
  "stray-shadows": LazyStrayShadows,
  "ember-bed": LazyEmberBed,
  "breath-glass": LazyBreathGlass,
  "bog-bubbles": LazyBogBubbles,
  "silk-moth": LazySilkMoth,
  "creeping-frost": LazyCreepingFrost,
  "brass-works": LazyBrassWorks,
  "night-lights": LazyNightLights,
  "living-ink": LazyLivingInk,
  "live-cables": LazyLiveCables,
  "force-lift": LazyForceLift,
  "ash-bat": LazyAshBat,
  "fire-bat": LazyFireBat,
  "twin-katanas": LazyTwinKatanas,
  "sunken-place": LazySunkenPlace,
  "ring-mail": LazyRingMail,
  "shield-wall": LazyShieldWall,
  "gold-hoard": LazyGoldHoard,
  "liquid-steel": LazyLiquidSteel,
  "steel-press": LazySteelPress,
  "lava-river": LazyLavaRiver,
  "grave-earth": LazyGraveEarth,
  "living-sand": LazyLivingSand,
  "stick-lines": LazyStickLines,
  "sleep-pod": LazySleepPod,
  "glow-tide": LazyGlowTide,
  "gold-trident": LazyGoldTrident,
  "sea-tail": LazySeaTail,
  "galaxy-marble": LazyGalaxyMarble,
  "trapped-lightning": LazyTrappedLightning,
  "blind-slats": LazyBlindSlats,
  "mirror-hall": LazyMirrorHall,
  "echo-rain": LazyEchoRain,
  "torn-posters": LazyTornPosters,
  "paper-punch": LazyPaperPunch,
  "cut-paper": LazyCutPaper,
  "windsor-knot": LazyWindsorKnot,
  "puppet-strings": LazyPuppetStrings,
  "big-sail": LazyBigSail,
  "corn-rows": LazyCornRows,
  "wet-moss": LazyWetMoss,
  "hatch-light": LazyHatchLight,
  "nailed-door": LazyNailedDoor,
  "violin-wood": LazyViolinWood,
  "jungle-drums": LazyJungleDrums,
  "candy-paint": LazyCandyPaint,
  "stair-spring": LazyStairSpring,
  "stapler-jelly": LazyStaplerJelly,
  "thin-garlic": LazyThinGarlic,
  "black-notebook": LazyBlackNotebook,
  "plastic-wrap": LazyPlasticWrap,
  "mesh-skin": LazyMeshSkin,
  "voice-thread": LazyVoiceThread,
  "rabbit-hole": LazyRabbitHole,
  "silent-ring": LazySilentRing,
  "ceiling-chess": LazyCeilingChess,
  "pointing-knives": LazyPointingKnives,
  "glacier-nut": LazyGlacierNut,
  "power-aura": LazyPowerAura,
  "rewind-blast": LazyRewindBlast,
  "data-rot": LazyDataRot,
  "cliff-net": LazyCliffNet,
  "stolen-plans": LazyStolenPlans,
  "photon-fire": LazyPhotonFire,
  "sea-chest": LazySeaChest,
  "bearded-axe": LazyBeardedAxe,
  "tree-proof": LazyTreeProof,
  "ring-chart": LazyRingChart,
  "red-cape": LazyRedCape,
  "yellow-umbrella": LazyYellowUmbrella,
  "pay-phone": LazyPayPhone,
  "pocket-building": LazyPocketBuilding,
  "steel-wing": LazySteelWing,
};
