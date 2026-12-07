/**
 * Measures what each title effect costs, on the beta, in Edge on the real GPU.
 *
 *   BETA_USER=... BETA_PASS=... node scripts/measure-title-fx-cost.mjs [--only a,b] [--out file.json]
 *
 * The lab is NOT modified: per kind it opens /design/title-fx and isolates that
 * kind's own hero card in the DOM (everything else hidden, so the other heroes'
 * canvases stop via their IntersectionObservers; the card is widened to 1400px,
 * a real hero's width). `none` = the same card with its effect nodes removed
 * (the hero's picture, gradient and logo stay), the baseline.
 *   idle  = main-thread share over ~5 s idle (CDP Performance TaskDuration delta / wall)
 *   p95   = p95 of rAF frame gaps during a scripted wheel scroll down and back
 * Skins are not in the lab, so they are measured on their real pages and
 * costed against a plain real page (approximate: the page's own auto effects ride along).
 * Credentials come from the environment only and are never written anywhere.
 */
import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const BASE = process.env.BETA_URL ?? "https://beta.themoviebrowser.com";
const user = process.env.BETA_USER;
const pass = process.env.BETA_PASS;
if (!user || !pass) {
  console.error("Set BETA_USER and BETA_PASS");
  process.exit(2);
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const only = arg("--only")?.split(",");
const rebase = process.argv.includes("--rebase"); // re-measure the baseline right after a pinned run
const reps = Number(arg("--reps") ?? 3);
const out = arg("--out") ?? ".superpowers/sdd/2026-12-07-title-looks/task-5-cost.json";

const ATMOS = "dust snow rain rain-glass ash embers fireflies petals leaves bubbles sand spores stars confetti lanterns orbs smoke fog".split(" ");
const LIGHTS = "god-rays lens-flare projector neon police lightning candle caustics aurora sunset searchlight spotlight".split(" ");
const TEXTS = "grain vhs crt halftone glitch paper vignette chromatic sepia".split(" ");
const LAB = "/design/title-fx";
const targets = [
  { kind: "none", url: LAB },
  ...[...ATMOS, ...LIGHTS, ...TEXTS].map((k) => ({ kind: k, url: LAB })),
  { kind: "sand+rain", url: LAB, combo: ["sand", "rain"] },
  { kind: "real:plain", url: "/movie/603/the-matrix" },
  { kind: "black-hole", url: "/movie/157336/interstellar" },
  { kind: "christmas-lights", url: "/series/66732/stranger-things" },
  { kind: "dune", url: "/movie/438631/dune" },
  { kind: "real:interstellar", url: "/movie/157336/interstellar" },
  { kind: "none", url: LAB, again: true },
].filter((t) => !only || only.includes(t.kind));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p95 = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : null;
};

const browser = await chromium.launch({
  channel: "msedge",
  headless: false,
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
});
const results = [];
const runs = [];
try {
  const queue = targets.flatMap((x) => Array.from({ length: reps }, () => x));
  while (queue.length) {
    const t = queue.shift();
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      httpCredentials: { username: user, password: pass },
      serviceWorkers: "block",
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    try {
      const res = await page.goto(BASE + t.url, { waitUntil: "load", timeout: 60000 });
      const status = res?.status() ?? 0;
      if (status >= 400) {
        results.push({ kind: t.kind, again: !!t.again, error: `HTTP ${status}` });
        console.log(t.kind, "HTTP", status);
        continue;
      }
      if (t.url === LAB) {
        const ok = await page.evaluate(({ kind, combo }) => {
          const want = kind === "none" ? "dust" : kind;
          if (combo) {
            const sels = [...document.querySelectorAll("select")].slice(0, 4);
            const vals = [combo[0], combo[1], "", ""];
            sels.forEach((el, i) => {
              Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, vals[i]);
              el.dispatchEvent(new Event("change", { bubbles: true }));
            });
          }
          const span = [...document.querySelectorAll("span")].find((e) => e.textContent === "(" + want + ")");
          const card = combo ? document.querySelector("select")?.closest("div.flex.flex-col") : span?.closest("div.flex.flex-col");
          if (!card) return false;
          const hero = card.firstElementChild;
          if (kind === "none") [hero.children[3], hero.children[2]].forEach((n) => n?.remove());
          const st = document.createElement("style");
          document.head.append(st);
          // hide every sibling branch from card up to main
          let node = card;
          while (node.parentElement && node.tagName !== "MAIN") {
            for (const sib of node.parentElement.children) if (sib !== node) sib.style.display = "none";
            node = node.parentElement;
          }
          card.parentElement.style.display = "block";
          card.style.width = "1400px";
          card.style.margin = "0 auto";
          const pad = document.createElement("div");
          pad.style.height = "300vh";
          card.after(pad);
          window.scrollTo(0, 0);
          return true;
        }, { kind: t.kind, combo: t.combo ?? null });
        if (!ok) {
          results.push({ kind: t.kind, again: !!t.again, error: "card not found" });
          continue;
        }
      }
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await sleep(4000);
      const taskOf = async () => {
        const { metrics } = await cdp.send("Performance.getMetrics");
        return metrics.find((m) => m.name === "TaskDuration")?.value ?? 0;
      };
      const t0 = await taskOf();
      const w0 = Date.now();
      await sleep(5000);
      const t1 = await taskOf();
      const idle = ((t1 - t0) / ((Date.now() - w0) / 1000)) * 100;

      await page.evaluate(() => {
        window.__gaps = [];
        let last = performance.now();
        const tick = (n) => {
          window.__gaps.push(n - last);
          last = n;
          window.__raf = requestAnimationFrame(tick);
        };
        window.__raf = requestAnimationFrame(tick);
      });
      await page.mouse.move(720, 450);
      for (let i = 0; i < 20; i++) {
        await page.mouse.wheel(0, 120);
        await sleep(40);
      }
      for (let i = 0; i < 20; i++) {
        await page.mouse.wheel(0, -120);
        await sleep(40);
      }
      await sleep(300);
      const gaps = await page.evaluate(() => {
        cancelAnimationFrame(window.__raf);
        return window.__gaps.slice(1);
      });
      const row = {
        kind: t.kind,
        again: !!t.again,
        afterPin: t.afterPin,
        idlePct: Number(idle.toFixed(2)),
        scrollP95Ms: Number((p95(gaps) ?? 0).toFixed(1)),
        frames: gaps.length,
      };
      runs.push(row);
      if (rebase && row.idlePct > 80 && t.kind !== "none") queue.unshift({ kind: "none", url: LAB, afterPin: t.kind });
      console.log(JSON.stringify(row));
    } catch (error) {
      results.push({ kind: t.kind, again: !!t.again, error: String(error instanceof Error ? error.message : error) });
      console.log(t.kind, "ERROR", error instanceof Error ? error.message : error);
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
// Median per kind over the repetitions (single runs are bimodal on this PC: a
// run is sometimes starved to ~90% main thread regardless of the effect).
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const key of new Set(runs.map((r) => r.kind + (r.again ? "*" : "") + (r.afterPin ? "@" + r.afterPin : "")))) {
  const rs = runs.filter((r) => r.kind + (r.again ? "*" : "") + (r.afterPin ? "@" + r.afterPin : "") === key);
  results.push({
    kind: rs[0].kind,
    again: rs[0].again,
    afterPin: rs[0].afterPin,
    idlePct: med(rs.map((r) => r.idlePct)),
    scrollP95Ms: med(rs.map((r) => r.scrollP95Ms)),
    idleRuns: rs.map((r) => r.idlePct),
    p95Runs: rs.map((r) => r.scrollP95Ms),
  });
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ reps, measuredAt: "2026-12-07", throttle: 4, viewport: "1440x900@2", results }, null, 1));
console.log("wrote", out);
