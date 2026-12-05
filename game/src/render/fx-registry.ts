import * as bulletTracer from "../../../src/fx/projectiles/bullet-tracer.js";
import * as muzzlePistol from "../../../src/fx/projectiles/muzzle-pistol.js";
import * as muzzleSmg from "../../../src/fx/projectiles/muzzle-smg.js";
import * as muzzleShotgun from "../../../src/fx/projectiles/muzzle-shotgun.js";
import * as laserBolt from "../../../src/fx/projectiles/laser-bolt.js";
import * as plasmaShot from "../../../src/fx/projectiles/plasma-shot.js";
import * as burning from "../../../src/fx/status/burning.js";
import * as frozen from "../../../src/fx/status/frozen.js";
import * as slowed from "../../../src/fx/status/slowed.js";
import * as stunned from "../../../src/fx/status/stunned.js";
import * as haste from "../../../src/fx/status/haste.js";
import * as rage from "../../../src/fx/status/rage.js";
import * as heavyCleave from "../../../src/fx/melee/heavy-cleave.js";
import * as swordSlash from "../../../src/fx/melee/sword-slash.js";
import * as doubleSlash from "../../../src/fx/melee/double-slash.js";
import * as spinSlash from "../../../src/fx/melee/spin-slash.js";
import * as clawSwipe from "../../../src/fx/melee/claw-swipe.js";
import * as fireballThrow from "../../../src/fx/moves/fireball-throw.js";
import * as lightningCall from "../../../src/fx/moves/lightning-call.js";
import * as swordCombo from "../../../src/fx/moves/sword-combo.js";
import * as arcaneBeam from "../../../src/fx/arcane/arcane-beam.js";
import * as magicCircleCast from "../../../src/fx/arcane/magic-circle-cast.js";
import * as manaBurst from "../../../src/fx/arcane/mana-burst.js";
import * as runeCircle from "../../../src/fx/arcane/rune-circle.js";
import * as spellCharge from "../../../src/fx/arcane/spell-charge.js";
import * as iceLance from "../../../src/fx/ice/ice-lance.js";
import * as frostNova from "../../../src/fx/ice/frost-nova.js";
import * as iceShatter from "../../../src/fx/ice/ice-shatter.js";
import * as iceSpikes from "../../../src/fx/ice/ice-spikes.js";
import * as snowflakeBurst from "../../../src/fx/ice/snowflake-burst.js";
import * as chainLightning from "../../../src/fx/lightning/chain-lightning.js";
import * as lightningStrike from "../../../src/fx/lightning/lightning-strike.js";
import * as zapHit from "../../../src/fx/lightning/zap-hit.js";
import * as flamePillar from "../../../src/fx/fire/flame-pillar.js";
import * as fireball from "../../../src/fx/fire/fireball.js";
import * as fireRing from "../../../src/fx/fire/fire-ring.js";
import * as flamethrower from "../../../src/fx/fire/flamethrower.js";
import * as fireBreath from "../../../src/fx/fire/fire-breath.js";
import * as meteor from "../../../src/fx/fire/meteor.js";
import * as blessing from "../../../src/fx/holy/blessing.js";
import * as heal from "../../../src/fx/holy/heal.js";
import * as healAoe from "../../../src/fx/holy/heal-aoe.js";
import * as holyPillar from "../../../src/fx/holy/holy-pillar.js";
import * as divineShield from "../../../src/fx/holy/divine-shield.js";
import * as summonRise from "../../../src/fx/spawn/summon-rise.js";
import * as respawnBeam from "../../../src/fx/spawn/respawn-beam.js";
import * as poof from "../../../src/fx/spawn/poof.js";
import * as coinDrop from "../../../src/fx/spawn/coin-drop.js";
import * as shatterDeath from "../../../src/fx/spawn/shatter-death.js";
import * as shieldBlock from "../../../src/fx/impacts/shield-block.js";
import * as groundSlam from "../../../src/fx/impacts/ground-slam.js";
import * as bulletImpact from "../../../src/fx/impacts/bullet-impact.js";
import * as bluntHit from "../../../src/fx/impacts/blunt-hit.js";
import * as ricochet from "../../../src/fx/impacts/ricochet.js";
import * as critHit from "../../../src/fx/impacts/crit-hit.js";
import * as hitFlash from "../../../src/fx/impacts/hit-flash.js";
import * as hitSpark from "../../../src/fx/impacts/hit-spark.js";
import * as thorns from "../../../src/fx/nature/thorns.js";
import * as toxicPuddle from "../../../src/fx/nature/toxic-puddle.js";
import * as quake from "../../../src/fx/nature/quake.js";
import * as acidSplash from "../../../src/fx/nature/acid-splash.js";
import * as grenade from "../../../src/fx/explosions/grenade.js";
import * as dirtExplosion from "../../../src/fx/explosions/dirt-explosion.js";
import * as plasmaExplosion from "../../../src/fx/explosions/plasma-explosion.js";
import * as smallExplosion from "../../../src/fx/explosions/small-explosion.js";
import * as bigExplosion from "../../../src/fx/explosions/big-explosion.js";
import * as scifiForceField from "../../../src/fx/scifi/force-field.js";
import * as scifiScanner from "../../../src/fx/scifi/scanner.js";
import * as scifiWarpIn from "../../../src/fx/scifi/warp-in.js";
import * as collectBurst from "../../../src/fx/pickups/collect-burst.js";
import * as levelUp from "../../../src/fx/ui/level-up.js";
import * as questComplete from "../../../src/fx/ui/quest-complete.js";

export interface FxModule {
  readonly meta?: {
    readonly name?: string;
    readonly duration?: number;
    readonly loop?: boolean;
    readonly options?: Record<string, unknown>;
  };
  readonly create?: (opts: Record<string, unknown>) => unknown;
  readonly draw?: (p: unknown, t: number, o: Record<string, unknown>) => void;
}

export const FX_REGISTRY: Readonly<Record<string, FxModule>> = {
  "projectiles/bullet-tracer": bulletTracer as FxModule,
  "projectiles/muzzle-pistol": muzzlePistol as FxModule,
  "projectiles/muzzle-smg": muzzleSmg as FxModule,
  "projectiles/muzzle-shotgun": muzzleShotgun as FxModule,
  "projectiles/laser-bolt": laserBolt as FxModule,
  "projectiles/plasma-shot": plasmaShot as FxModule,
  "status/burning": burning as FxModule,
  "status/frozen": frozen as FxModule,
  "status/slowed": slowed as FxModule,
  "status/stunned": stunned as FxModule,
  "status/haste": haste as FxModule,
  "status/rage": rage as FxModule,
  "melee/heavy-cleave": heavyCleave as FxModule,
  "melee/sword-slash": swordSlash as FxModule,
  "melee/double-slash": doubleSlash as FxModule,
  "melee/spin-slash": spinSlash as FxModule,
  "melee/claw-swipe": clawSwipe as FxModule,
  "moves/fireball-throw": fireballThrow as FxModule,
  "moves/lightning-call": lightningCall as FxModule,
  "moves/sword-combo": swordCombo as FxModule,
  "arcane/arcane-beam": arcaneBeam as FxModule,
  "arcane/magic-circle-cast": magicCircleCast as FxModule,
  "arcane/mana-burst": manaBurst as FxModule,
  "arcane/rune-circle": runeCircle as FxModule,
  "arcane/spell-charge": spellCharge as FxModule,
  "ice/ice-lance": iceLance as FxModule,
  "ice/frost-nova": frostNova as FxModule,
  "ice/ice-shatter": iceShatter as FxModule,
  "ice/ice-spikes": iceSpikes as FxModule,
  "ice/snowflake-burst": snowflakeBurst as FxModule,
  "lightning/chain-lightning": chainLightning as FxModule,
  "lightning/lightning-strike": lightningStrike as FxModule,
  "lightning/zap-hit": zapHit as FxModule,
  "fire/flame-pillar": flamePillar as FxModule,
  "fire/fireball": fireball as FxModule,
  "fire/fire-ring": fireRing as FxModule,
  "fire/flamethrower": flamethrower as FxModule,
  "fire/fire-breath": fireBreath as FxModule,
  "fire/meteor": meteor as FxModule,
  "holy/blessing": blessing as FxModule,
  "holy/heal": heal as FxModule,
  "holy/heal-aoe": healAoe as FxModule,
  "holy/holy-pillar": holyPillar as FxModule,
  "holy/divine-shield": divineShield as FxModule,
  "spawn/summon-rise": summonRise as FxModule,
  "spawn/respawn-beam": respawnBeam as FxModule,
  "spawn/poof": poof as FxModule,
  "spawn/coin-drop": coinDrop as FxModule,
  "spawn/shatter-death": shatterDeath as FxModule,
  "impacts/shield-block": shieldBlock as FxModule,
  "impacts/ground-slam": groundSlam as FxModule,
  "impacts/bullet-impact": bulletImpact as FxModule,
  "impacts/blunt-hit": bluntHit as FxModule,
  "impacts/ricochet": ricochet as FxModule,
  "impacts/crit-hit": critHit as FxModule,
  "impacts/hit-flash": hitFlash as FxModule,
  "impacts/hit-spark": hitSpark as FxModule,
  "nature/thorns": thorns as FxModule,
  "nature/toxic-puddle": toxicPuddle as FxModule,
  "nature/quake": quake as FxModule,
  "nature/acid-splash": acidSplash as FxModule,
  "explosions/grenade": grenade as FxModule,
  "explosions/dirt-explosion": dirtExplosion as FxModule,
  "explosions/plasma-explosion": plasmaExplosion as FxModule,
  "explosions/small-explosion": smallExplosion as FxModule,
  "explosions/big-explosion": bigExplosion as FxModule,
  "scifi/force-field": scifiForceField as FxModule,
  "scifi/scanner": scifiScanner as FxModule,
  "scifi/warp-in": scifiWarpIn as FxModule,
  "pickups/collect-burst": collectBurst as FxModule,
  "ui/level-up": levelUp as FxModule,
  "ui/quest-complete": questComplete as FxModule,
};

export function getFxModule(id: string): FxModule | undefined {
  return FX_REGISTRY[id];
}
