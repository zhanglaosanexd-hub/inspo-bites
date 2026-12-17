import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = (file) => readFile(new URL("../" + file, import.meta.url), "utf8");
const catalog = JSON.parse(await read("data/en.json"));
const context = {
  window: { matchMedia: () => ({ matches: false }) },
  document: { querySelector: () => null, baseURI: "https://site.test/" },
  console, URL, Intl, AbortController, catalog,
};
vm.createContext(context);
const run = code => vm.runInContext(code, context);
for (const file of ["content", "changelog", "app-recap-index", "app-recap-icons"]) {
  run(await read("data/" + file + ".js"));
}
run((await read("script.js")).replace(/^import .*;\n/gm, "").split("init().catch(")[0]);
run("applyCollectionData(window.INSPO_STATIC_DATA)");
assert.equal(run("english"), false);
const zh = run("JSON.stringify(items)");
const { items, sectionList } = run("({ items, sectionList })");
const han = /\p{Script=Han}/u;
const check = value => assert.doesNotMatch(String(value), han);
const checkText = value => {
  if (han.test(value)) {
    assert.ok(catalog[value]?.trim(), "Missing English copy for " + value);
    check(catalog[value]);
  }
};
const html = await read("index.html");
for (const [, original] of html.matchAll(/(?:aria-label|title|alt|content|placeholder)="([^"]+)"/g)) checkText(original);
for (const [, original] of html.matchAll(/ data-i18n>([^<]+)</g)) checkText(original.trim());
for (const section of sectionList) [section.title, section.description, ...section.filters].forEach(checkText);
context.window.INSPO_CHANGELOG.latest.changes.forEach(checkText);
Object.keys(context.window.INSPO_APP_RECAP_ICONS).forEach(checkText);
run("translations = Object.assign(Object.create(null), catalog); english = true");
for (const item of items) {
  context.item = item;
  [item.title, item.productName, item.type, item.author, item.source, ...item.tags].forEach(checkText);
  if (item.section !== "app-recap") [item.description, item.longDescription].forEach(checkText);
  const markup = run("createCard(item)");
  // IDs and media URLs never change languages, only text and accessible labels do.
  check(markup.replace(/ (?:data-[\w-]+|src|href)="[^"]*"/g, ""));
  check(run("createAuthorMarkup(item)").replace(/ src="[^"]*"/g, ""));
  check(run("JSON.stringify(getDetailRows(item).map(([label, value]) => [getDetailLabel(label),getDetailValue(value)]))"));
  if (item.section === "app-recap") check(run("recapCaption(item, { caption: '原图' }, 0)"));
}
assert.equal(run("JSON.stringify(items)"), zh);
assert.equal(run('quantity(1, "screenshot")'), "1 screenshot");
assert.equal(run('quantity(0, "item")'), "0 items");
run('state.section="app-recap"; state.filter="教育"; state.appRecapYear="2026"; state.query="shanbay"');
const result = run("getVisibleItems().map(item => item.id).join()");
assert.ok(result);
run('state.query="扇贝单词"');
assert.equal(run("getVisibleItems().map(item => item.id).join()"), result);
run('english=false; state.query="shanbay"');
assert.equal(run("getVisibleItems().map(item => item.id).join()"), result);
assert.equal(run('t("年度回顾")'), "年度回顾");
console.log("PASS: Chinese default, English UI and " + items.length + " records, original data, bilingual search and filters");
