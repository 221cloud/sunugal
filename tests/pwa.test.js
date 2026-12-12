const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("GitHub Pages base URL and static web output are preserved for PWA hosting", () => {
  const config = JSON.parse(read("app.json")).expo;
  assert.equal(config.experiments.baseUrl, "/sunugal");
  assert.equal(config.web.output, "static");
});

test("PWA manifest has install metadata, game colors, and a real icon", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.name, "Sunugal");
  assert.equal(manifest.short_name, "Sunugal");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#087B5D");
  assert.equal(manifest.background_color, "#F7F3E9");
  assert.ok(manifest.icons.some((icon) => icon.src === "./icon.png"));
  const icon = fs.readFileSync(path.join(__dirname, "..", "public/icon.png"));
  assert.deepEqual([...icon.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test("service worker precaches the app shell and caches app bundles for offline quiz play", () => {
  const sw = read("public/sw.js");
  assert.ok(sw.includes("cache.addAll(CORE_ASSETS)"));
  assert.ok(sw.includes('event.data?.type !== "CACHE_URLS"'));
  assert.ok(sw.includes('request.mode === "navigate"'));
  assert.ok(sw.includes("caches.match(APP_ROOT.href)"));
  assert.ok(sw.includes("question JSON is"));
});

test("web document declares iPhone metadata and registers the worker under /sunugal", () => {
  const html = read("app/+html.tsx");
  assert.ok(html.includes("apple-mobile-web-app-capable"));
  assert.ok(html.includes("apple-touch-icon"));
  assert.ok(html.includes("manifest.webmanifest"));
  assert.ok(html.includes("/sunugal/sw.js"));
  assert.ok(html.includes("/sunugal/"));
});

test("home screen provides French and unverified Wolof install instructions", () => {
  const home = read("app/index.tsx");
  assert.ok(home.includes("Installer l'application"));
  assert.ok(home.includes("Safari : Partager"));
  assert.ok(home.includes("Chrome : menu"));
  assert.ok(home.includes("Wolof (à vérifier)"));
});
