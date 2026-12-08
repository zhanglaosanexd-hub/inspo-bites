import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

class Element {
  constructor() {
    this.dataset = {};
    this.attributes = new Map();
    this.events = new Map();
    this.isConnected = true;
    this.hidden = false;
    this.complete = false;
    this.naturalWidth = 0;
    this.requests = [];
    this.style = { removeProperty(name) { delete this[name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())]; } };
    const classes = new Set();
    this.classList = { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) };
  }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === "src") { this.complete = false; this.naturalWidth = 0; }
  }
  addEventListener(name, callback) {
    if (!this.events.has(name)) this.events.set(name, new Set());
    this.events.get(name).add(callback);
  }
  removeEventListener(name, callback) { this.events.get(name)?.delete(callback); }
  emit(name) { for (const callback of [...(this.events.get(name) || [])]) callback(); }
  set src(value) {
    this.setAttribute("src", value);
    this.complete = false;
    this.naturalWidth = 0;
    this.requests.push(value);
  }
  get src() { return this.getAttribute("src"); }
}

const frames = new Map();
let nextFrame = 0;
const requestAnimationFrame = (callback) => { frames.set(++nextFrame, callback); return nextFrame; };
const cancelAnimationFrame = (id) => frames.delete(id);
const flushFrames = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach((callback) => callback()); };
const observers = [];
class Observer {
  constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
  observe(target) { this.targets.add(target); }
  disconnect() { this.targets.clear(); }
}
const windowEvents = new Element();
const context = {
  window: {
    matchMedia: () => ({ matches: false }),
    addEventListener: (...args) => windowEvents.addEventListener(...args),
    removeEventListener: (...args) => windowEvents.removeEventListener(...args),
  },
  document: { baseURI: "https://site.test/", querySelector: () => null },
  navigator: {}, URL, AbortController, IntersectionObserver: Observer,
  requestAnimationFrame, cancelAnimationFrame, console,
};
vm.createContext(context);
const source = (await readFile(new URL("../script.js", import.meta.url), "utf8"))
  .replace(/^import .*;\n/gm, "")
  .replace(/init\(\)\.catch\(\(error\) => \{[\s\S]*$/, "");
vm.runInContext(source, context);
const run = (code) => vm.runInContext(code, context);

function detail({ count = 20, previews = true, width = 620 } = {}) {
  const strip = new Element();
  strip.scrollLeft = 0;
  strip.getBoundingClientRect = () => ({ left: 0, right: width });
  const images = Array.from({ length: count }, (_, index) => {
    const image = new Element();
    image.dataset.recapSrc = `/shot-${index}.webp?version=1`;
    if (previews) image.dataset.recapPreview = `/shot-${index}.loading.webp`;
    const figure = new Element();
    const retry = new Element();
    retry.hidden = true;
    figure.querySelector = () => retry;
    figure.getBoundingClientRect = () => ({ left: index * 214 - strip.scrollLeft, right: index * 214 + 200 - strip.scrollLeft });
    image.closest = () => figure;
    image.figure = figure;
    image.retry = retry;
    return image;
  });
  strip.querySelectorAll = () => images;
  return { strip, images, querySelector: () => strip };
}
function attach(root) { context.root = root; run("bindAppRecapDetailImages(root)"); }
function loaded(image) { image.complete = true; image.naturalWidth = 200; image.emit("load"); }
function failed(image) { image.complete = true; image.naturalWidth = 0; image.emit("error"); }
const loadingCount = (root) => root.images.filter((image) => image.dataset.recapLoading === "true").length;
const previewCount = (root) => root.images.filter((image) => image.figure.style.backgroundImage).length;

context.item = { title: "App", preview: "/cover.loading.webp" };
context.materials = [
  { file: "/one.webp", preview: "/one.loading.webp", width: 200, height: 400 },
  { file: "/two.webp", preview: "/two.loading.webp", width: 200, height: 400 },
];
const markup = run("createAppRecapStrip(item, materials)");
assert.match(markup, /data-recap-preview="\/one.loading.webp"/);
assert.match(markup, /data-recap-preview="\/two.loading.webp"/);
assert.doesNotMatch(markup, /background-image|\ssrc=/, "Neither originals nor every preview may be requested while creating markup");

const initial = detail();
attach(initial);
assert.equal(loadingCount(initial), 3, "The first screenshot must share the three-request limit");
assert.deepEqual(initial.images.filter((image) => image.src).map((image) => initial.images.indexOf(image)), [0, 1, 2]);
assert.equal(previewCount(initial), 5, "Only visible screenshots and the small viewport buffer may receive previews");
assert.equal(initial.images.at(-1).src, null);
loaded(initial.images[1]);
assert.equal(initial.images[0].complete, false);
assert.ok(initial.images[3].src, "A stalled first screenshot must not hold the other visible downloads");
assert.equal(initial.images[1].figure.style.backgroundImage, undefined, "A decoded original releases its preview");
assert.equal(loadingCount(initial), 3);

initial.strip.scrollLeft = 2140;
initial.strip.emit("scroll");
flushFrames();
assert.equal(initial.images[0].src, null, "Leaving the viewport must release a stalled request and decoded image");
assert.equal(initial.images[0].figure.style.backgroundImage, undefined);
assert.deepEqual(initial.images.filter((image) => image.src).map((image) => initial.images.indexOf(image)), [10, 11, 12], "Current visible images must start before buffered images after a large jump");
assert.equal(loadingCount(initial), 3);
assert.ok(previewCount(initial) < initial.images.length);

const target = initial.images[10];
failed(target);
assert.equal(target.retry.hidden, false);
target.retry.emit("click");
loaded(initial.images[11]);
assert.match(target.src, /shot-10\.webp\?version=1&retry=\d+$/, "Retries must retain the original URL parameters");
assert.equal(target.retry.hidden, true);
assert.equal(loadingCount(initial), 3);
loaded(target);
failed(target);
assert.equal(loadingCount(initial), 3, "An old load listener must not release another request slot on a later error");

const previousRequests = initial.images.reduce((total, image) => total + image.requests.length, 0);
const previousObserver = observers.at(-1);
run("cancelAppRecapDetailRequest()");
const next = detail({ count: 6, previews: false });
attach(next);
assert.equal(loadingCount(next), 3, "Older reports without previews must still load normally");
assert.equal(previewCount(next), 0);
initial.images[0].emit("load");
target.retry.emit("click");
previousObserver.callback([]);
assert.equal(initial.images.reduce((total, image) => total + image.requests.length, 0), previousRequests, "Old callbacks must never restart downloads after switching details");
assert.equal(initial.images.filter((image) => image.src).length, 0);
assert.equal(previousObserver.targets.size, 0);
assert.equal(loadingCount(next), 3);
run("cancelAppRecapDetailRequest()");

context.IntersectionObserver = undefined;
const fallback = detail({ count: 20, previews: false });
attach(fallback);
assert.equal(loadingCount(fallback), 3, "The no-observer fallback must start immediately");
fallback.strip.scrollLeft = 2140;
fallback.strip.emit("scroll");
flushFrames();
assert.ok(fallback.images[10].src);
assert.equal(fallback.images[0].src, null);
run("cancelAppRecapDetailRequest()");
assert.equal(frames.size, 0);
assert.equal(windowEvents.events.get("resize").size, 0);

console.log("PASS: recap preview laziness, three-request limit, stalled first image, visible-image priority, scrolling cancellation, retry URLs, stale callback cleanup and no-observer fallback");
