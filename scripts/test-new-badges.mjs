import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

let now = Date.parse("2026-12-08T12:00:00.000Z");
const hour = 3600000;
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
let timeout;
const tabs = ["inspiration", "ux-bites", "app-recap"].map((section) => {
  const label = {
    badge: null,
    querySelector: () => label.badge,
    insertAdjacentHTML(position, html) {
      assert.equal(position, "beforeend");
      assert.equal(html, run("NEW_BADGE"));
      assert.equal(label.badge, null, "Only one badge per tab");
      label.badge = { remove() { label.badge = null; } };
    },
  };
  return { dataset: { section }, querySelector: () => label };
});
const elements = {
  ".section-nav": { querySelectorAll: () => tabs },
  "#gallery": { querySelectorAll: () => [] },
};
const markedTabs = () => tabs.filter(tab => tab.querySelector().badge).map(tab => tab.dataset.section);
const context = {
  Date: FixedDate, URL, AbortController, console, navigator: {},
  window: { matchMedia: () => ({ matches: false }), setTimeout: (fn, delay) => { timeout = { fn, delay }; return 1; } },
  document: { querySelector: selector => elements[selector] || null, baseURI: "https://site.test/" },
  clearTimeout: () => { timeout = undefined; },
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
  assert.match(html, /<svg class="new-badge"[^>]*aria-label="48 小时内更新"/, section);
  assert.ok(html.includes(run("NEW_BADGE")), section);
  context.item.createdAt = iso(49 * hour);
  assert.doesNotMatch(run("createCard(item)"), /class="new-badge"/, section);
}

context.allItems = [
  { section: "inspiration", createdAt: iso(49 * hour) },
  { section: "ux-bites", createdAt: iso(48 * hour - 1000) },
  { section: "ux-bites", updatedAt: iso(48 * hour - 3000) },
  { section: "app-recap", createdAt: iso(48 * hour - 2000) },
];
run("items = allItems; visibleItems = []; syncSectionBadges()");
assert.deepEqual(markedTabs(), ["ux-bites", "app-recap"], "Include inactive and filtered-out cards");
assert.equal(timeout.delay, 1001, "Expiration must be scheduled at the boundary without rerendering media");
now += timeout.delay;
timeout.fn();
assert.deepEqual(markedTabs(), ["ux-bites", "app-recap"], "Another card is still new");
now += timeout.delay;
timeout.fn();
assert.deepEqual(markedTabs(), ["ux-bites"]);
now += timeout.delay;
timeout.fn();
assert.deepEqual(markedTabs(), []);
assert.equal(timeout, undefined);

context.local = { sections: tabs.map(tab => ({ id: tab.dataset.section })), items: context.allItems };
context.remote = { ...context.local, items: [...context.allItems, { section: "ux-bites", createdAt: iso(0) }] };
run("applyCollectionData(local); loadRemoteCollectionData = async () => remote");
await run("hydrateRemoteCollectionData(local)");
assert.deepEqual(markedTabs(), ["ux-bites"], "An inactive tab must update even if the active gallery is unchanged");
context.remote = { ...context.local };
await run("hydrateRemoteCollectionData(local)");
assert.deepEqual(markedTabs(), [], "Removing the last new item clears its tab");
assert.equal(timeout, undefined);

context.recapItems = [
  { id: "earlier", section: "app-recap", appYear: "2026", createdAt: iso(5 * hour), dateAdded: "2026-12-08", tags: [] },
  { id: "legacy", section: "app-recap", appYear: "2025", createdAt: iso(0), dateAdded: "2026-12-08", tags: [] },
  { id: "youtube", section: "app-recap", appYear: "2026", createdAt: iso(hour), dateAdded: "2026-12-08", tags: [] },
];
run("state.section = 'app-recap'; state.sort = 'recent'; items = recapItems");
assert.equal(run("getVisibleItems().map(item => item.id).join(',')"), "youtube,earlier,legacy", "Keep years newest first and prioritize the latest same-day update");
console.log("PASS: 48h boundaries, timestamps, merge/fingerprint, all covers, tab badges and automatic expiry");
