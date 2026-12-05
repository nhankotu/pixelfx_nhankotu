import {
  CARD_CATALOG,
  LEVELS,
  runHeadlessBotMatch,
} from "../src/sim/index.ts";
import type { DeckPreset, Domain } from "../src/sim/index.ts";

interface CliArgs {
  runs: number;
  seed: number;
  campaignRuns: number;
}

function parseArgs(argv: string[]): CliArgs {
  let runs = 1000;
  let seed = 42;
  let campaignRuns = 200;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--runs" && argv[i + 1]) runs = Math.max(10, Number(argv[++i]));
    else if (arg === "--seed" && argv[i + 1]) seed = Number(argv[++i]);
    else if (arg === "--campaign-runs" && argv[i + 1]) campaignRuns = Math.max(10, Number(argv[++i]));
  }
  return { runs, seed, campaignRuns };
}

const DOMAINS: readonly Domain[] = ["weapon", "spell", "soldier", "defense"];
const PRESETS: readonly DeckPreset[] = ["weak", "mid", "vip"];
const PRESET_LABEL: Record<DeckPreset, string> = {
  weak: "Yếu (Thường)",
  mid: "Trung bình",
  vip: "VIP",
};
const WIN_TARGETS: Record<DeckPreset, [number, number]> = {
  weak: [20, 30],
  mid: [45, 55],
  vip: [70, 80],
};

// Benchmark 10-wave arena level for apples-to-apples KPI evaluation across all 4 domains
const BENCHMARK_LEVEL_ID = 5;

function evaluatePresetAcrossDomains(preset: DeckPreset, runs: number, seedBase: number) {
  const results = [];
  for (let i = 0; i < runs; i++) {
    const domain = DOMAINS[i % DOMAINS.length];
    results.push({
      domain,
      ...runHeadlessBotMatch({
        levelId: BENCHMARK_LEVEL_ID,
        domain,
        preset,
        seed: seedBase + i,
      }),
    });
  }

  const wins = results.filter((r) => r.won);
  const winRate = (wins.length / results.length) * 100;
  const avgWinTime = wins.length > 0 ? wins.reduce((s, r) => s + r.elapsedTime, 0) / wins.length : Infinity;
  const badLuckRate = (results.filter((r) => r.badLuckLoss).length / results.length) * 100;
  const avgMerges = results.reduce((s, r) => s + r.merges, 0) / results.length;
  const emergencyRate = (results.filter((r) => r.emergencyTriggered).length / results.length) * 100;

  const byDomain: Record<Domain, { winRate: number; avgWinTime: number; plays: Record<string, number>; totalPlays: number }> = {
    weapon: { winRate: 0, avgWinTime: 0, plays: {}, totalPlays: 0 },
    spell: { winRate: 0, avgWinTime: 0, plays: {}, totalPlays: 0 },
    soldier: { winRate: 0, avgWinTime: 0, plays: {}, totalPlays: 0 },
    defense: { winRate: 0, avgWinTime: 0, plays: {}, totalPlays: 0 },
  };

  for (const dom of DOMAINS) {
    const sub = results.filter((r) => r.domain === dom);
    const subWins = sub.filter((r) => r.won);
    byDomain[dom].winRate = (subWins.length / Math.max(1, sub.length)) * 100;
    byDomain[dom].avgWinTime = subWins.length > 0 ? subWins.reduce((s, r) => s + r.elapsedTime, 0) / subWins.length : 0;
    for (const r of subWins) {
      byDomain[dom].totalPlays += r.totalPlays;
      for (const [id, cnt] of Object.entries(r.cardPlays)) {
        byDomain[dom].plays[id] = (byDomain[dom].plays[id] ?? 0) + cnt;
      }
    }
  }

  return { winRate, avgWinTime, badLuckRate, avgMerges, emergencyRate, byDomain };
}

function main() {
  const { runs, seed, campaignRuns } = parseArgs(process.argv.slice(2));
  console.log(`=== ENGINE.TS MONTE CARLO BENCHMARK (runs=${runs}/preset, seed=${seed}, level=${BENCHMARK_LEVEL_ID}) ===\n`);

  const stats = {
    weak: evaluatePresetAcrossDomains("weak", runs, seed * 10000 + 1),
    mid: evaluatePresetAcrossDomains("mid", runs, seed * 10000 + 2),
    vip: evaluatePresetAcrossDomains("vip", runs, seed * 10000 + 3),
  };

  let allKpisPass = true;
  console.log("| Deck | Win Rate | Muc tieu | KQ Win | TG thang TB | Thua do xui | KQ Xui | Cuu nguy | Merge TB |");
  console.log("|---|---:|---:|:---:|---:|---:|:---:|---:|---:|");
  for (const preset of PRESETS) {
    const s = stats[preset];
    const [lo, hi] = WIN_TARGETS[preset];
    const winOk = s.winRate >= lo && s.winRate <= hi;
    const luckOk = s.badLuckRate < 15;
    if (!winOk || !luckOk) allKpisPass = false;
    console.log(
      `| ${PRESET_LABEL[preset]} | ${s.winRate.toFixed(1)}% | ${lo}-${hi}% | ${winOk ? "PASS" : "FAIL"} | ${Number.isFinite(s.avgWinTime) ? s.avgWinTime.toFixed(1) + "s" : "N/A"} | ${s.badLuckRate.toFixed(1)}% | ${luckOk ? "PASS" : "FAIL"} | ${s.emergencyRate.toFixed(1)}% | ${s.avgMerges.toFixed(2)} |`,
    );
  }

  const speedRatio = stats.weak.avgWinTime / Math.max(0.1, stats.vip.avgWinTime);
  const speedOk = Number.isFinite(speedRatio) && speedRatio >= 2.0;
  const durationOk =
    stats.weak.avgWinTime >= 120 && stats.weak.avgWinTime <= 240 &&
    stats.mid.avgWinTime >= 120 && stats.mid.avgWinTime <= 240;
  if (!speedOk || !durationOk) allKpisPass = false;

  console.log(`\n- Toc do thang VIP vs Yeu: ${speedRatio.toFixed(2)}x (muc tieu >= 2.0x) -> [${speedOk ? "PASS" : "FAIL"}]`);
  console.log(`- Thoi luong 10 dot (muc tieu #2: 120-240s): weak=${stats.weak.avgWinTime.toFixed(1)}s, mid=${stats.mid.avgWinTime.toFixed(1)}s, vip=${stats.vip.avgWinTime.toFixed(1)}s -> [${durationOk ? "PASS" : "FAIL"}]`);

  // Card usage KPI on mid/vip winning matches (5%..80% per domain)
  let cardDeviations = 0;
  console.log("\n=== DOI CHIEU 4 DECK CHUYEN ===");
  console.log("| Domain | Weak Win | Mid Win | VIP Win | Mid TG | VIP TG | Card Usage (Mid) |");
  console.log("|---|---:|---:|---:|---:|---:|---|");
  for (const dom of DOMAINS) {
    const w = stats.weak.byDomain[dom];
    const m = stats.mid.byDomain[dom];
    const v = stats.vip.byDomain[dom];
    const domainCards = Object.values(CARD_CATALOG).filter((c) => c.domain === dom && c.baseTier !== "vip");
    const shares: string[] = [];
    for (const c of domainCards) {
      const pct = m.totalPlays > 0 ? ((m.plays[c.id] ?? 0) / m.totalPlays) * 100 : 0;
      shares.push(`${c.id}:${pct.toFixed(1)}%`);
      if (pct > 80 || pct < 5) cardDeviations += 1;
    }
    console.log(
      `| ${dom} | ${w.winRate.toFixed(1)}% | ${m.winRate.toFixed(1)}% | ${v.winRate.toFixed(1)}% | ${m.avgWinTime.toFixed(1)}s | ${v.avgWinTime.toFixed(1)}s | ${shares.join(", ")} |`,
    );
  }
  if (cardDeviations > 0) allKpisPass = false;
  console.log(`- KPI do lech la bai (5%..80% trong tran thang): ${cardDeviations === 0 ? "PASS (0 la OP/chet)" : `FAIL (${cardDeviations} la lech nguong)`}`);

  console.log(`\n=== KIEM DINH CHIEN DICH 20 MAN (${campaignRuns} tran/man, starter mid deck) ===`);
  console.log("| Man | Chuong | Ten man | Deck | Dot | Win Rate | TG TB | Song TB |");
  console.log("|---:|---:|---|---|---:|---:|---:|---:|");
  for (const lvl of LEVELS) {
    let wins = 0;
    let sumTime = 0;
    let sumWave = 0;
    for (let i = 0; i < campaignRuns; i++) {
      const r = runHeadlessBotMatch({
        levelId: lvl.id,
        domain: lvl.primaryDomain,
        preset: "mid",
        seed: seed * 1000 + lvl.id * 100 + i,
      });
      if (r.won) wins += 1;
      sumTime += r.elapsedTime;
      sumWave += r.waveReached;
    }
    console.log(
      `| L${String(lvl.id).padStart(2, "0")} | C${lvl.chapter} | ${lvl.name} | ${lvl.primaryDomain} | ${lvl.totalWaves} | ${((wins / campaignRuns) * 100).toFixed(1)}% | ${(sumTime / campaignRuns).toFixed(1)}s | ${(sumWave / campaignRuns).toFixed(1)} |`,
    );
  }

  console.log(`\n=> KET LUAN ENGINE.TS: ${allKpisPass ? "PASS 4/4 KPI!" : "CHUA DAT DU 4/4 KPI (CAN TINH CHINH)"}`);
  if (!allKpisPass) {
    process.exitCode = 1;
  }
}

main();
