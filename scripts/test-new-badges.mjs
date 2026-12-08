import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const now = Date.parse("2026-12-08T12:00:00.000Z");
const hour = 3600000;
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
let timeout;
const context = {
  Date: FixedDate, URL, AbortController, console, navigator: {},
  window: { matchMedia: () => ({ matches: false }), setTimeout: (fn, delay) => { timeout = { fn, delay }; return 1; } },
  document: { querySelector: () => null, baseURI: "https://site.test/" },
  clearTimeout: () => {},
};
vm.createContext(context);
const source = (await readFile(new URL("../script.js", import.meta.url), "utf8"))
  .replace(/^import .*;\n/gm, "")
  .replace(/init\(\)\.catch\(\(error\) => \{[\s\S]*$/, "");
vm.runInContext(source, context);
const run = (code) => vm.runInContext(code, context);
const iso = (age) => new Date(now - age).toISOString();
function fresh(item) { context.item = item; return run("isNewItem(item)"); }
assert.equal(run("NEW_WINDOW_MS"), 48 * hour);
assert.equal(fresh({ createdAt: iso(48 * hour - 1) }), true);
assert.equal(fresh({ createdAt: iso(48 * hour) }), true);
assert.equal(fresh({ createdAt: iso(48 * hour + 1) }), false);
assert.equal(fresh({ createdAt: iso(100 * hour), updatedAt: iso(hour) }), true);
assert.equal(fresh({ createdAt: iso(hour), updatedAt: iso(100 * hour) }), true);
assert.equal(fresh({ createdAt: iso(hour), updatedAt: "invalid" }), true);
assert.equal(fresh({ createdAt: "invalid", dateAdded: "2026-12-08" }), true);
assert.equal(fresh({ createdAt: iso(-hour) }), false);
assert.equal(fresh({ createdAt: "invalid", updatedAt: "invalid" }), false);
assert.equal(fresh({}), false);

context.previous = { id: "same", section: "inspiration", createdAt: iso(100 * hour), updatedAt: iso(hour) };
context.incoming = { id: "same", updatedAt: iso(2 * hour) };
assert.equal(run("mergeItem(previous, incoming).updatedAt"), iso(hour), "Older remote caches must not roll the update time back");
context.incoming.updatedAt = iso(0);
assert.equal(run("mergeItem(previous, incoming).updatedAt"), iso(0));
run("state.section = 'inspiration'; items = [previous]");
const before = run("getCollectionFingerprint()");
context.nextUpdate = iso(0);
run("items[0].updatedAt = nextUpdate");
assert.notEqual(run("getCollectionFingerprint()"), before, "A timestamp-only CMS update must repaint badges");

for (const section of ["inspiration", "ux-bites", "app-recap"]) {
  context.item = { id: section, section, title: "Product", author: "Product", tags: [],
    cover: "./cover.webp", preview: "./cover.preview.webp", coverWidth: 200, coverHeight: 400,
    appYear: "2026", imageCount: 20, createdAt: iso(hour) };
  const html = run("createCard(item)");
  assert.match(html, /class="new-badge"[^>]*>new<\/span>/, section);
  context.item.createdAt = iso(49 * hour);
  assert.doesNotMatch(run("createCard(item)"), /class="new-badge"/, section);
}

context.item = { createdAt: iso(48 * hour - 1000) };
run("visibleItems = [item]; scheduleNewBadgeExpiry()");
assert.equal(timeout.delay, 1001, "Expiration must be scheduled at the boundary without rerendering media");
context.recapItems = [
  { id: "earlier", section: "app-recap", appYear: "2026", createdAt: iso(5 * hour), dateAdded: "2026-12-08", tags: [] },
  { id: "legacy", section: "app-recap", appYear: "2025", createdAt: iso(0), dateAdded: "2026-12-08", tags: [] },
  { id: "youtube", section: "app-recap", appYear: "2026", createdAt: iso(hour), dateAdded: "2026-12-08", tags: [] },
];
run("state.section = 'app-recap'; state.sort = 'recent'; items = recapItems");
assert.equal(run("getVisibleItems().map(item => item.id).join(',')"), "youtube,earlier,legacy", "Keep years newest first and prioritize the latest same-day update");
console.log("PASS: 48h boundaries, update/create timestamps, invalid/future dates, merge/fingerprint, all card types and automatic expiry scheduling");
