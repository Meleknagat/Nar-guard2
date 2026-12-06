// Playwright end-to-end check of the Nar-Guard site (uses the installed Microsoft Edge).
// Usage: node tests/e2e.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? ".";
const results = [];
const ok = (name, pass, info = "") => {
  results.push({ name, pass, info });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${info ? "  — " + info : ""}`);
};
const IGNORED = [/synchronously unmount a root/, /Download the React DevTools/, /THREE\.Clock/, /PCFSoftShadowMap/, /preloaded using link preload/, /\[HMR\]|\[Fast Refresh\]/];

async function run(label, viewport, mobile) {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=default", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if ((m.type() === "error" || m.type() === "warning") && !IGNORED.some((r) => r.test(m.text()))) errors.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: "load" });
  ok(`[${label}] page load`, true, `${Date.now() - t0} ms`);
  await page.waitForTimeout(4000);
  ok(`[${label}] story canvas (WebGL) rendered`, (await page.locator("canvas").count()) >= 1);

  // FPS during the hero scene
  const fps = await page.evaluate(
    () =>
      new Promise((r) => {
        let n = 0;
        const t = performance.now();
        const f = () => (performance.now() - t < 2000 ? (n++, requestAnimationFrame(f)) : r(Math.round(n / 2)));
        requestAnimationFrame(f);
      }),
  );
  ok(`[${label}] hero frame rate`, fps >= 20, `${fps} fps (software/hardware GPU of this machine)`);
  await page.screenshot({ path: `${OUT}/${label}-hero.png` });

  // All 10 sections present, no horizontal overflow
  const ids = ["intro", "probleme", "solution", "materiel", "fonctionnement", "simulation", "architecture", "technologies", "applications", "final"];
  const missing = await page.evaluate((ids) => ids.filter((i) => !document.getElementById(i)), ids);
  ok(`[${label}] 10 sections present`, missing.length === 0, missing.join(", "));
  for (const id of ids) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
    await page.waitForTimeout(500);
  }
  const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, window.innerWidth) - document.documentElement.clientWidth);
  ok(`[${label}] no horizontal overflow`, overflow <= 1, `${overflow}px`);

  // Flow: step panel follows scroll
  await page.evaluate(() => document.getElementById("etape-6").scrollIntoView());
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(1200);
  const stepTxt = await page.locator("#fonctionnement .glass-strong").innerText();
  ok(`[${label}] flow panel shows step 6`, /06 \/ 08/.test(stepTxt), stepTxt.split("\n")[0]);

  // Hardware: select a part + exploded view
  await page.evaluate(() => document.getElementById("materiel").scrollIntoView());
  await page.waitForTimeout(3500);
  ok(`[${label}] hardware 3D canvas mounted`, (await page.locator("#materiel canvas").count()) === 1);
  await page.locator("#materiel button", { hasText: "MQ-2" }).first().click();
  await page.waitForTimeout(800);
  const details = await page.locator("#materiel").innerText();
  ok(`[${label}] hotspot/list selects MQ-2 details`, /Fumée et gaz combustibles/.test(details));
  await page.getByRole("checkbox", { name: /Vue éclatée/ }).check({ force: true });
  ok(`[${label}] exploded view toggles`, await page.getByRole("checkbox", { name: /Vue éclatée/ }).isChecked());
  await page.screenshot({ path: `${OUT}/${label}-hardware.png` });

  // Simulation
  await page.evaluate(() => document.getElementById("simulation").scrollIntoView());
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "×5" }).click();
  await page.waitForFunction(() => (document.querySelector('[aria-label="Journal du Raspberry Pi (simulé)"]')?.innerText.match(/OK/g) ?? []).length >= 3, null, { timeout: 30000 });
  ok(`[${label}] simulation running: frames reach the Pi`, true);
  const banner = await page.locator("#simulation").innerText();
  ok(`[${label}] SIMULATION label visible`, /SIMULATION/.test(banner) && /pas des mesures réelles/.test(banner));

  // Match smoke → ALERTE, Internet off → queued alert
  await page.getByRole("checkbox", { name: /Internet du centre/ }).uncheck({ force: true });
  await page.getByRole("button", { name: /Fumée d.allumette/ }).click();
  let alert = true;
  try {
    await page.waitForFunction(() => /ALERTE|CRITIQUE/.test(document.querySelector("#simulation [aria-current='true']")?.textContent ?? ""), null, { timeout: 30000 });
  } catch {
    alert = false;
  }
  ok(`[${label}] match smoke raises level to ALERTE`, alert);
  const queued = await page.getByText("en file d'attente", { exact: true }).count();
  ok(`[${label}] alert queued while Internet is off`, queued > 0);
  await page.getByRole("checkbox", { name: /Internet du centre/ }).check({ force: true });
  await page.waitForTimeout(300);
  ok(`[${label}] queue flushed when Internet returns`, (await page.getByText("en file d'attente", { exact: true }).count()) === 0);

  // CRC on: corrupted frame rejected
  await page.getByRole("button", { name: "Abîmer la prochaine trame" }).click();
  await page.getByRole("button", { name: "Émettre maintenant" }).click();
  await page.waitForTimeout(1600);
  ok(`[${label}] CRC rejects damaged frame`, /CRC faux/.test(await page.locator('[aria-label="Sortie série de la passerelle (simulée)"]').innerText()));

  // Replay → rejected by seq
  await page.getByRole("button", { name: "Rejouer une ancienne trame" }).click();
  await page.waitForTimeout(1600);
  ok(`[${label}] replay detected by seq`, /REJEU/.test(await page.locator('[aria-label="Journal du Raspberry Pi (simulé)"]').innerText()));

  // Forged frame accepted (HMAC only planned) and flagged — pause first so no real frame takes the same seq
  await page.getByRole("button", { name: /Pause/ }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Injecter une trame falsifiée" }).click();
  await page.waitForTimeout(1600);
  ok(`[${label}] forged frame accepted + flagged (no HMAC yet)`, /falsifiée/.test(await page.locator('[aria-label="Journal du Raspberry Pi (simulé)"]').innerText()));
  await page.screenshot({ path: `${OUT}/${label}-simulation.png` });

  // Architecture
  await page.evaluate(() => document.getElementById("architecture").scrollIntoView());
  await page.waitForTimeout(3000);
  ok(`[${label}] architecture 3D canvas mounted`, (await page.locator("#architecture canvas").count()) === 1);
  await page.locator("#architecture aside button", { hasText: "Passerelle" }).click();
  await page.waitForTimeout(600);
  ok(`[${label}] architecture block details`, /ajoute rssi et snr/i.test(await page.locator("#architecture aside").innerText()));
  await page.screenshot({ path: `${OUT}/${label}-architecture.png` });

  ok(`[${label}] console clean`, errors.length === 0, errors.slice(0, 5).join(" | "));
  await browser.close();
}

await run("desktop", { width: 1440, height: 900 }, false);
await run("mobile", { width: 390, height: 844 }, true);

// Reduced motion
{
  const browser = await chromium.launch({ channel: "msedge" });
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.waitForTimeout(2500);
  const frame = await page.locator("[data-hero-card]").innerText();
  ok("[reduced-motion] real frame shown complete without typing animation", /"snr"/.test(frame));
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
