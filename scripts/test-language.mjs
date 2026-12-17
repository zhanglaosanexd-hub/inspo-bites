import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";
import { getRecapProductKey, getRecapRebrand, groupAppRecapProducts } from "../app-recap-products.js";

const read = (file) => readFile(new URL("../" + file, import.meta.url), "utf8");
const catalog = JSON.parse(await read("data/en.json"));
const context = {
  window: { matchMedia: () => ({ matches: false }) },
  document: { querySelector: () => null, baseURI: "https://site.test/" },
  console, URL, Intl, AbortController, catalog, getRecapProductKey, getRecapRebrand,
};
vm.createContext(context);
const run = code => vm.runInContext(code, context);
for (const file of ["content", "changelog", "app-recap-index", "app-recap-icons", "motion"]) {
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

// Share links open one local interaction even when the gallery was filtered.
context.window.location = { href: "https://site.test/?tab=motion" };
run('state.section=getSectionFromUrl(); state.filter="All"; state.query=""');
assert.equal(run('getVisibleItems().map(item => t(item.title)).join()'), "密码强度,勾选清单");
run('english=true; state.filter="输入框"');
assert.equal(run('getVisibleItems().map(item => t(item.title)).join()'), "Password strength");
context.window.location.href += "&component=checkbox-list";
assert.equal(run('getVisibleItems().map(item => t(item.title)).join()'), "Checkbox list");
context.window.location.href = "https://site.test/?tab=motion&component=unknown";
assert.equal(run('getVisibleItems().map(item => item.component).join()'), "password-strength");
for (const item of context.window.INSPO_MOTION.items) {
  const example = await read("motion/" + item.component + ".html");
  assert.ok(example.includes("<!-- Inspo Motion: " + item.component + " -->"));
  assert.doesNotMatch(example, /\b(?:src|href)=["']https?:/i);
  new vm.Script(example.match(/<script>([\s\S]+?)<\/script>/)[1]);
}
run('state.section="app-recap"; english=false');

// The current and former brand should lead to the same reports in either language.
run('state.filter = "All"; state.appRecapYear = "All"');
const brandHistory = 'getVisibleItems().filter(item => Number(item.appYear) <= 2025)';
for (const query of ["饿了么", "淘宝闪购", "ele.me", "taobao instant delivery"]) {
  context.query = query;
  run("state.query = query");
  assert.equal(run(brandHistory + ".map(item => item.appYear).join()"), "2025,2024,2023,2022");
}
const reports = run(brandHistory);
const options = { icons: context.window.INSPO_APP_RECAP_ICONS, iconItems: items.filter(i => i.section === "app-recap") };
const groups = groupAppRecapProducts([...reports].reverse(), options);
assert.equal(groups.length, 1);
const [product] = groups;
assert.equal(product.name, "淘宝闪购");
assert.equal(product.imageCount, 60);
assert.match(product.icon, /TaoBaoShanGou/);
context.product = product;
assert.ok(run("getProductReports(createAppRecapProductItem(product)).map(item => item.appYear).join()").endsWith("2025,2024,2023,2022"));
const byteDance = items.find(item => item.productName === "字节跳动" && item.appYear === "2022");
assert.ok(byteDance);
for (const item of [...reports.slice(1), byteDance]) {
  context.item = item;
  const [historical] = groupAppRecapProducts([item], options);
  assert.equal(historical.name, item === byteDance ? "字节跳动" : "饿了么");
  assert.match(historical.icon, item === byteDance ? /bytedance\.webp$/ : /eleme\.webp$/);
  assert.ok((await stat(new URL("../" + historical.icon, import.meta.url))).size);
  assert.ok(run("createCard(item)").includes(historical.icon));
  assert.ok(run("createAuthorMarkup(item)").includes(historical.icon));
}
console.log("PASS: Chinese default, English UI and " + items.length + " records, bilingual search, filters, rebranded reports and icons");
