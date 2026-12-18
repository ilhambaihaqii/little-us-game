import { FLOWER_CATALOG } from "@little-us/shared";
import type { GardenPlot, GardenState } from "@little-us/types";

export interface GardenOutcome {
  ok: boolean;
  message: string;
  plot?: GardenPlot;
}

export function plantFlower(garden: GardenState, plotId: number, flowerKey: string, userId: string, now: number): GardenOutcome {
  const plot = garden.plots.find((p) => p.id === plotId);
  if (!plot) return { ok: false, message: "Petak taman tidak ditemukan." };
  if (plot.stage !== "empty") return { ok: false, message: "Petak ini masih ditanami. Panen dulu sebelum menanam lagi." };
  const flower = FLOWER_CATALOG.find((f) => f.key === flowerKey);
  if (!flower) return { ok: false, message: "Jenis bunga tidak dikenal." };
  plot.stage = "sprout";
  plot.flowerKey = flower.key;
  plot.flowerName = flower.name;
  plot.flowerEmoji = flower.emoji;
  plot.plantedBy = userId;
  plot.plantedAt = now;
  plot.readyAt = now + flower.growSeconds * 1000;
  plot.wateredBy = [];
  return { ok: true, message: `Benih ${flower.name} ditanam! Jangan lupa disiram ya.`, plot };
}

export function waterPlot(garden: GardenState, plotId: number, userId: string, now: number): GardenOutcome {
  const plot = garden.plots.find((p) => p.id === plotId);
  if (!plot) return { ok: false, message: "Petak taman tidak ditemukan." };
  if (plot.stage === "empty") return { ok: false, message: "Belum ada tanaman di petak ini." };
  if (plot.stage === "bloom") return { ok: false, message: "Bunga ini sudah mekar dan siap dipanen!" };
  if (plot.wateredBy.includes(userId)) return { ok: false, message: "Kamu sudah menyiram tanaman ini. Minta pasanganmu menyiramnya juga untuk bonus tumbuh!" };
  const flower = FLOWER_CATALOG.find((f) => f.key === plot.flowerKey);
  const wasUnwatered = plot.wateredBy.length === 0;
  plot.wateredBy.push(userId);
  if (wasUnwatered) {
    // First watering is required; growth can now progress.
    plot.readyAt = Math.max(now + 8000, plot.readyAt - (flower?.growSeconds ?? 40) * 250);
    return { ok: true, message: `Tanaman disiram! ${flower?.name ?? "Bunga"} akan mekar setelah waktunya tiba.`, plot };
  }
  // Second watering from partner gives a 20% growth speed-up.
  const bonus = Math.floor((flower?.growSeconds ?? 40) * 1000 * 0.2);
  plot.readyAt = Math.max(now + 4000, plot.readyAt - bonus);
  return { ok: true, message: `Bonus berdua! Pertumbuhan ${flower?.name ?? "bunga"} jadi lebih cepat. 💗`, plot };
}

export function harvestPlot(garden: GardenState, plotId: number, now: number): GardenOutcome & { flowerKey?: string; reward?: number } {
  const plot = garden.plots.find((p) => p.id === plotId);
  if (!plot) return { ok: false, message: "Petak taman tidak ditemukan." };
  if (plot.stage !== "bloom") return { ok: false, message: "Bunganya belum mekar. Tunggu dan siram lagi ya." };
  const flower = FLOWER_CATALOG.find((f) => f.key === plot.flowerKey);
  if (!flower) return { ok: false, message: "Bunga tidak dikenal." };
  resetPlot(plot);
  return { ok: true, message: `Panen ${flower.emoji} ${flower.name}! +${flower.reward} koin dan 1 bunga untuk koleksi.`, plot, flowerKey: flower.key, reward: flower.reward };
}

export function resetPlot(plot: GardenPlot): void {
  plot.stage = "empty";
  plot.flowerKey = null;
  plot.flowerName = null;
  plot.flowerEmoji = null;
  plot.plantedBy = null;
  plot.plantedAt = 0;
  plot.readyAt = 0;
  plot.wateredBy = [];
}

/** Advance growth stages for all plots. Returns true when anything changed. */
export function tickGarden(garden: GardenState, now: number): boolean {
  let changed = false;
  for (const plot of garden.plots) {
    if (plot.stage === "empty" || plot.stage === "bloom") continue;
    if (plot.wateredBy.length === 0) continue;
    const total = Math.max(1, plot.readyAt - plot.plantedAt);
    if (now >= plot.readyAt) {
      plot.stage = "bloom";
      changed = true;
    } else if (plot.stage === "sprout" && now - plot.plantedAt >= total * 0.5) {
      plot.stage = "bud";
      changed = true;
    }
  }
  return changed;
}
