// Erzeugt PNG-App-Icons aus dem SVG-Logo (benötigt Playwright/Chromium).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
// Playwright lokal oder global (NODE_PATH) verwenden
const { chromium } = await import("playwright").catch(() => createRequire(import.meta.url)("playwright"));

const svg = fs.readFileSync(path.resolve("public/icons/icon.svg"), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage();
async function render(size, file, maskable = false) {
  await page.setViewportSize({ width: size, height: size });
  const inner = maskable
    ? `<div style="width:${size}px;height:${size}px;background:#0f4c5c;display:flex;align-items:center;justify-content:center"><div style="width:${size * 0.72}px;height:${size * 0.72}px">${svg.replace("<svg", '<svg width="100%" height="100%"')}</div></div>`
    : svg.replace("<svg", `<svg width="${size}" height="${size}"`);
  await page.setContent(`<html><body style="margin:0;background:transparent">${inner}</body></html>`);
  await page.screenshot({ path: path.resolve("public/icons", file), omitBackground: !maskable, clip: { x: 0, y: 0, width: size, height: size } });
}
await render(192, "icon-192.png");
await render(512, "icon-512.png");
await render(180, "apple-touch-icon.png", true);
await render(512, "icon-maskable-512.png", true);
await browser.close();
console.log("Icons erstellt.");
