import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../functions/api/content.js";

const origin = "https://inspo-design.pages.dev";
const createdAt = "2026-07-08T08:55:00.000Z";
const updatedAt = "2026-12-08T08:10:00.000Z";
const docUpdatedAt = "2026-12-08T09:00:00.000Z";
const aliases = ["updatedAt", "updated_at", "modifiedAt", "modified_at", "更新时间", "更新日期", "最后更新时间", "修改时间", "最后修改时间"];
const source = { section: "inspiration", repo: "test/space", slug: "content" };

async function fixture(run) {
  const original = { fetch: globalThis.fetch, caches: globalThis.caches };
  const entries = new Map();
  const requested = [];
  let upstream;
  globalThis.caches = { default: {
    async match(request) { return entries.get(request.url)?.clone(); },
    async put(request, response) { entries.set(request.url, response.clone()); },
  } };
  globalThis.fetch = async (...args) => {
    requested.push(args[0]);
    return upstream(...args);
  };
  const request = async (sources = [source], query = "") => {
    const response = await onRequest({
      request: new Request(`${origin}/api/content${query}`),
      env: { YUQUE_TOKEN: "test-token", YUQUE_CMS_SOURCES: JSON.stringify(sources) },
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  const document = (body) => new Response(JSON.stringify({ data: {
    title: "Content source", body,
    created_at: "2026-01-01T00:00:00.000Z", updated_at: docUpdatedAt,
  } }), { headers: { "Content-Type": "application/json" } });
  try {
    await run({ request, entries, requested, document, upstream: (handler) => { upstream = handler; } });
  } finally {
    Object.assign(globalThis, original);
  }
}

test("table updates preserve row creation times and support metadata, data and explicit fields", async () => fixture(async (f) => {
  const records = [
    { created_at: createdAt, updated_at: updatedAt, data: { name: "Metadata row", updatedAt: "2026-01-02T00:00:00.000Z" } },
    { created_at: createdAt, updatedAt, data: { name: "Camel metadata row" } },
    { created_at: createdAt, data: { name: "Explicit field row", when: { value: updatedAt } } },
    { created_at: createdAt, data: { name: "Created-only row" } },
    { data: { name: "Legacy created row", createdAt } },
    ...aliases.map((key, index) => ({ created_at: createdAt, data: JSON.stringify({
      name: `Data timestamp ${index}`, [key]: index % 2 ? { value: updatedAt } : updatedAt,
    }) })),
  ];
  f.upstream(async (url) => {
    assert.match(String(url), /TableRecordController\/show/);
    return Response.json({ records });
  });
  const result = await f.request([{ ...source, docId: 42, sheetId: "sheet", updatedAt: docUpdatedAt,
    fieldAliases: { title: "name", updatedAt: "when" } }]);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.items.length, records.length);
  for (const [index, item] of result.items.entries()) {
    assert.equal(item.createdAt, createdAt, `Creation time changed for ${item.title}`);
    assert.equal(item.dateAdded, createdAt.slice(0, 10));
    assert.equal(item.updatedAt, index === 3 || index === 4 ? "" : updatedAt);
    assert.notEqual(item.updatedAt, docUpdatedAt, "Document metadata must not become a row update");
  }
}));

test("JSON updates accept explicit aliases and leave creation-only items without fabricated updates", async () => fixture(async (f) => {
  const items = [
    ...aliases.map((key, index) => ({ id: `json-${index}`, title: `JSON ${index}`, createdAt, [key]: updatedAt })),
    { id: "legacy-upload", title: "Legacy upload", uploadedAt: createdAt },
    { id: "legacy-chinese", title: "Legacy Chinese upload", 上传时间: createdAt },
    { id: "no-item-times", title: "No item timestamps" },
  ];
  f.upstream(async () => f.document(JSON.stringify({ items })));
  const result = await f.request();
  assert.equal(result.items.length, items.length);
  assert.deepEqual(result.items.slice(0, aliases.length).map((item) => item.updatedAt), aliases.map(() => updatedAt));
  for (const item of result.items.slice(0, -1)) assert.equal(item.createdAt, createdAt);
  for (const item of result.items.slice(aliases.length)) assert.equal(item.updatedAt, "");
  assert.equal(result.items.at(-1).createdAt, "");
}));

test("Markdown blocks support explicit update keys without inheriting document timestamps", async () => fixture(async (f) => {
  const blocks = aliases.map((key, index) => `## Block ${index}\ncreatedAt: ${createdAt}\n${key}: ${updatedAt}\n`);
  blocks.push(`## Created-only block\nuploadedAt: ${createdAt}\n`);
  blocks.push(`## Chinese upload block\n上传时间：${createdAt}\n`);
  blocks.push("## No item timestamps\nA legacy item without explicit timestamps.\n");
  f.upstream(async () => f.document(blocks.join("\n")));
  const result = await f.request();
  assert.equal(result.items.length, blocks.length);
  assert.deepEqual(result.items.slice(0, aliases.length).map((item) => item.updatedAt), aliases.map(() => updatedAt));
  for (const item of result.items.slice(0, -1)) assert.equal(item.createdAt, createdAt);
  for (const item of result.items.slice(aliases.length)) assert.equal(item.updatedAt, "");
  assert.equal(result.items.at(-1).createdAt, "");
}));

test("the new content schema bypasses legacy edge data and shares refreshed results across queries", async () => fixture(async (f) => {
  const legacyKey = `${origin}/api/content?schema=20261102-media-cache`;
  f.entries.set(legacyKey, Response.json({ items: [{ id: "cached-without-update-time" }] }));
  f.upstream(async () => f.document(JSON.stringify({ items: [{ id: "fresh", title: "Fresh", createdAt, updatedAt }] })));
  const first = await f.request([source], "?visitor=one");
  assert.equal(first.items[0].updatedAt, updatedAt);
  assert.equal(f.requested.length, 1);
  const second = await f.request([source], "?visitor=two");
  assert.deepEqual(second, first);
  assert.equal(f.requested.length, 1);
  assert.deepEqual([...f.entries.keys()], [legacyKey, `${origin}/api/content?schema=20261208-item-updated-at`]);
}));
