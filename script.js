import { getRecapProductKey, getRecapRebrand, renderAppIconWall } from "./app-recap-products.js?v=20261217-eleme";

const state = {
  section: "inspiration",
  filter: "All",
  appRecapYear: "All",
  query: "",
  sort: "recent",
  viewMode: "masonry",
};

const SECTION_URL_TABS = {
  inspiration: "inspo",
  "ux-bites": "ux-bites",
  "app-recap": "app-recap",
  motion: "motion",
};

let items = [];
let sections = {};
let sectionList = [];
let resizeFrame = 0;
let visibleItems = [];
let newBadgeRefreshTimer = 0;
let detailItems = [];
let detailReturnFocus = null;
let activeDetailIndex = 0;
let detailTransitionFrame = 0;
let detailCloseTimer = 0;
let changelogTransitionFrame = 0;
let activeChangelog = null;
let galleryVideoObserver = null;
let galleryImageObserver = null;
let galleryPlaybackSuspended = false;
const mediaPlaybackHandlers = new Map();
const mediaCleanups = new WeakMap();
let recapGalleryObserver = null;
let recapDetailObserver = null;
let recapPrefetchTimer = 0;
let recapDetailRequest = 0;
let recapDetailCleanup = null;
const recapDetailCache = new Map();
const recapDetailPending = new Map();
const prefetchedRecapItems = new Set();
let motionModule;
let motionView;
let motionRenderVersion = 0;

const gallery = document.querySelector("#gallery");
const appIconWall = document.querySelector("#app-icon-wall");
const sectionNav = document.querySelector(".section-nav");
const emptyState = document.querySelector("#empty-state");
const filterStrip = document.querySelector("#filter-strip");
const yearFilterRow = document.querySelector("#year-filter-row");
const yearFilterStrip = document.querySelector("#year-filter-strip");
const pageTitle = document.querySelector("#page-title");
const pageEyebrow = document.querySelector("#page-eyebrow");
const pageDescription = document.querySelector("#page-description");
const itemCount = document.querySelector("#item-count");
const lastUpdated = document.querySelector("#last-updated");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const viewSwitcher = document.querySelector("#view-switcher");
const detailViewer = document.querySelector("#detail-viewer");
const detailPreview = document.querySelector("#detail-preview");
const detailPrevButton = document.querySelector("#detail-prev");
const detailNextButton = document.querySelector("#detail-next");
const detailTitle = document.querySelector("#detail-title");
const detailSection = document.querySelector("#detail-section");
const detailAuthor = document.querySelector("#detail-author");
const detailDescription = document.querySelector("#detail-description");
const detailMeta = document.querySelector("#detail-meta");
const recapHistory = document.querySelector("#recap-history");
const recapHistoryYears = document.querySelector("#recap-history-years");
const detailTags = document.querySelector("#detail-tags");
const detailSourceLink = document.querySelector("#detail-source-link");
const clickSparkCanvas = document.querySelector("#click-spark-canvas");
const changelogTrigger = document.querySelector("#whats-new-trigger");
const changelogMeta = document.querySelector("#whats-new-meta");
const changelogModal = document.querySelector("#changelog-modal");
const communityModal = document.querySelector("#community-modal");
const communityTrigger = document.querySelector("#community-trigger");
const communityBackdrop = document.querySelector("#community-backdrop");
const communityClose = document.querySelector("#community-close");
const changelogTitle = document.querySelector("#changelog-title");
const changelogDate = document.querySelector("#changelog-date");
const changelogList = document.querySelector("#changelog-list");
const changelogAllLink = document.querySelector("#changelog-all-link");
const changelogCloseButton = document.querySelector("#changelog-close");

const LANGUAGE_KEY = "inspo-language";
let english = false;
let translations;
let translationRequest;
const dateOptions = { month: "long", day: "numeric", year: "numeric" };
const dateZh = new Intl.DateTimeFormat("zh-CN", dateOptions);
const dateEn = new Intl.DateTimeFormat("en-US", dateOptions);

function t(value) {
  return english ? translations[value] ?? value : value;
}

function quantity(count, unit) {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

function loadEnglish() {
  if (!translationRequest) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    translationRequest = fetch(document.querySelector("#english-data").href, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("English content unavailable");
        return response.json();
      })
      .then((data) => {
        if (!data?.["设计灵感"]) throw new Error("Invalid English content");
        translations = Object.assign(Object.create(null), data);
      })
      .catch((error) => {
        translationRequest = null;
        throw error;
      })
      .finally(() => clearTimeout(timeout));
  }
  return translationRequest;
}

// Capture the original labels once, before any dynamic content is rendered.
function getStaticLabels() {
  const labels = [];
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const original = element.textContent.trim();
    labels.push(() => { element.textContent = t(original); });
  });
  for (const attribute of ["aria-label", "alt", "title", "placeholder", "content"]) {
    document.querySelectorAll(`[${attribute}]`).forEach((element) => {
      const original = element.getAttribute(attribute);
      if (/\p{Script=Han}/u.test(original)) labels.push(() => element.setAttribute(attribute, t(original)));
    });
  }
  return () => labels.forEach(apply => apply());
}

async function initLanguage() {
  const control = document.querySelector(".language-switch");
  const error = document.querySelector(".language-error");
  const applyLabels = getStaticLabels();
  const selected = control.querySelector('[value="en"]');
  const chinese = control.querySelector('[value="zh"]');
  let preference;
  try { preference = window.localStorage.getItem(LANGUAGE_KEY); } catch { /* Storage is optional. */ }
  const choose = async (language, initial = false) => {
    const useEnglish = language === "en";
    error.hidden = true;
    (useEnglish ? selected : chinese).checked = true;
    if (useEnglish && !translations) {
      control.setAttribute("aria-busy", "true");
      try {
        await loadEnglish();
      } catch {
        if (selected.checked) {
          chinese.checked = true;
          error.hidden = false;
        }
        return;
      } finally {
        control.removeAttribute("aria-busy");
      }
    }
    if (selected.checked !== useEnglish) return;
    if (!initial) {
      try { window.localStorage.setItem(LANGUAGE_KEY, language); } catch { /* Keep the session choice. */ }
    }
    if (english === useEnglish) return;
    english = useEnglish;
    document.documentElement.lang = english ? "en" : "zh-CN";
    applyLabels();
    if (!initial && sections[state.section]) refreshLanguage();
  };
  control.addEventListener("change", (event) => choose(event.target.value));
  await choose(preference === "en" ? "en" : "zh", true);
}

const DETAIL_LABELS = {
  Source: "来源",
  Category: "分类",
  Style: "风格",
  Color: "色彩",
  Interaction: "交互",
  Tool: "工具",
  Medium: "媒介",
  Material: "材质",
  Added: "收录时间",
};
const DETAIL_VALUE_LABELS = {
  Interface: "界面",
  Image: "图片",
  "Floral / Light 3D": "花卉 / 轻 3D",
  "Bright / Soft gradient": "明亮 / 柔和渐变",
  "Looping motion": "循环动效",
  "Skeuomorphic / Hardware": "拟物 / 硬件感",
  "Brand motion": "品牌动效",
  "Ticket / Gold": "票券 / 金色",
  "Dark / Gold": "深色 / 金色",
  "Collectible ticket motion": "收藏票券动效",
  "Reading interaction": "阅读交互",
  "Physical / Skeuomorphic": "真实物理 / 拟物",
  "Paper / Light bleed": "纸张 / 透光",
  "Page turn": "翻页",
  "Ticket / Holographic": "票券 / 镭射",
  "Dark / Iridescent": "深色 / 虹彩",
  "Tear-away ticket motion": "可撕票券动效",
  "Spatial carousel": "空间轮播",
  "Rotating portfolio browse": "旋转式作品浏览",
  Typography: "字体排版",
  "Type motion": "字体动效",
  "Monochrome / Accent": "单色 / 强调色",
  "In / Out transition": "进入 / 退出转场",
};
const FILTER_LABELS = {
  All: "全部",
};
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const NEW_WINDOW_MS = 48 * HOUR_MS;
const NEW_BADGE = `<svg class="new-badge" viewBox="0 0 59 34" role="img" aria-label="48 小时内更新"
  fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <path stroke-width="2" d="M32 1.5C21.7 1 10.3 5 5 12.1C1.2 17.1.6 23.6 5.8 27.5C11 31.2 19.4 32.6 27.3 32.4C41 32.2 54.1 28.6 56.6 17C59.4 5.2 47.1 2.2 32 1.5Z"/>
  <path stroke-width="2.5" d="M13.1 14.3L12.6 22.3C13.8 17.8 16.9 12.5 18.4 14.5C20 16.6 17.5 22.3 21.2 22.1C24.6 22 29.5 15.7 26.6 14.3C23.7 12.9 20.7 21.8 24.9 22C28.6 22.3 30.9 17.4 31.7 14.4C31.2 23.7 34.9 25.5 36.3 16.2C37 24.1 41.8 23.8 42.7 13.3"/>
</svg>`;
const GALLERY_GAP = 14;
const GALLERY_DEFAULT_COLUMNS = 4;
const GALLERY_MIN_CARD_WIDTH = 260;
const GALLERY_MAX_CARD_WIDTH = 430;
const GALLERY_TARGET_CARD_WIDTH = 340;
const GALLERY_MAX_COLUMNS = 6;
const APP_RECAP_COLUMNS = 5;
const APP_RECAP_MIN_CARD_WIDTH = 150;
const APP_RECAP_MAX_CARD_WIDTH = 300;
const APP_RECAP_TARGET_CARD_WIDTH = 300;
const INITIAL_EAGER_MEDIA_COUNT = 4;
const INSPIRATION_ARCHIVE_BASE_COUNT = 8;
const SINGLE_CARD_MAX_WIDTH = 430;
const DETAIL_PREVIEW_MAX_WIDTH = 1060;
const DETAIL_PREVIEW_VERTICAL_GUTTER = 112;
const DETAIL_EXIT_MS = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360;
const DATA_VERSION = "20261208-youtube-new48";
const REMOTE_CONTENT_TIMEOUT_MS = 15 * 1000;
const REMOTE_CONTENT_CACHE_KEY = `inspo-remote-content:${DATA_VERSION}`;
const REMOTE_CONTENT_CACHE_MAX_AGE_MS = 60 * 1000;
const REMOTE_CONTENT_CACHE_RETENTION_MS = 24 * HOUR_MS;
const CHANGELOG_READ_KEY = "inspo-changelog-read-version";
const CHANGELOG_REFRESH_MS = 60 * 1000;
const MEDIA_BASE_URL = normalizeMediaBaseUrl(window.INSPO_MEDIA_BASE_URL || "");
const MEDIA_URL_MAP = normalizeMediaUrlMap(window.INSPO_MEDIA_URL_MAP || window.INSPO_MEDIA_MAP);
const APP_RECAP_MEDIA = window.INSPO_APP_RECAP_MEDIA || {};
const INSPIRATION_MEDIA = window.INSPO_INSPIRATION_MEDIA || {};
const RECAP_ARCHIVE_VERSION = window.INSPO_APP_RECAP_INDEX?.version || DATA_VERSION;
const APP_RECAP_INDEX = Array.isArray(window.INSPO_APP_RECAP_INDEX?.items)
  ? window.INSPO_APP_RECAP_INDEX.items
  : [];
const APP_RECAP_LOCAL_MEDIA = new Map(
  Object.values(APP_RECAP_MEDIA).map((asset) => [asset.file, asset]),
);

async function init() {
  const [collectionData] = await Promise.all([loadCollectionData(), initLanguage()]);

  state.section = getSectionFromUrl();
  applyCollectionData(collectionData);

  renderSidebar();
  bindEvents();
  initWhatsNew();
  initClickSpark();
  render();

  hydrateRemoteCollectionData(collectionData);
}

function applyCollectionData(collectionData) {
  sectionList = normalizeSections(collectionData.sections);
  sections = Object.fromEntries(sectionList.map((section) => [section.id, section]));
  items = normalizeItems(collectionData.items);
  state.section = sections[state.section]?.id || sectionList[0]?.id || "";

  const section = sections[state.section];
  if (section && !section.filters.includes(state.filter)) state.filter = "All";
}

async function loadCollectionData() {
  const localFallback = window.INSPO_STATIC_DATA;

  if (localFallback) {
    return mergeCachedRemoteCollectionData(localFallback);
  }

  try {
    const [sectionsResponse, itemsResponse] = await Promise.all([
      fetch(`./data/sections.json?v=${DATA_VERSION}`, { cache: "no-store" }),
      fetch(`./data/items.json?v=${DATA_VERSION}`, { cache: "no-store" }),
    ]);

    if (!sectionsResponse.ok || !itemsResponse.ok) {
      throw new Error("内容数据加载失败");
    }

    const localData = {
      sections: await sectionsResponse.json(),
      items: await itemsResponse.json(),
    };

    return mergeCachedRemoteCollectionData(localData);
  } catch (error) {
    if (localFallback) return localFallback;
    throw error;
  }
}

async function hydrateRemoteCollectionData(localData) {
  const remoteData = await loadRemoteCollectionData(localData);
  if (remoteData === localData) return;

  const activeSection = state.section;
  const beforeFingerprint = getCollectionFingerprint();
  applyCollectionData(remoteData);
  state.section = sections[activeSection]?.id || sectionList[0]?.id || "";
  if (getCollectionFingerprint() === beforeFingerprint) {
    // An inactive section can change without needing to reload the current gallery.
    syncSectionBadges();
    return;
  }
  renderSidebar();
  render();
}

async function loadRemoteCollectionData(localData) {
  const fresh = readCachedRemoteCollectionData();
  if (fresh) return mergeCollectionData(localData, fresh);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REMOTE_CONTENT_TIMEOUT_MS);

  try {
    const response = await fetch("/api/content", {
      signal: controller.signal,
      cache: "no-cache",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) return localData;

    const remoteData = await response.json();
    const remoteItems = Array.isArray(remoteData.items) ? remoteData.items : [];
    const remoteSections = Array.isArray(remoteData.sections) ? remoteData.sections : [];
    const replaceSections = Array.isArray(remoteData.replaceSections)
      ? remoteData.replaceSections.filter(Boolean)
      : [...new Set(remoteItems.map((item) => item.section).filter(Boolean))];

    if (!remoteItems.length && !remoteSections.length) return localData;

    const normalizedRemoteData = {
      sections: remoteSections,
      items: remoteItems,
      replaceSections,
    };

    const stableRemoteData = preventRemoteDataRegression(
      readCachedRemoteCollectionData({ maxAgeMs: REMOTE_CONTENT_CACHE_RETENTION_MS }),
      normalizedRemoteData,
    );
    writeCachedRemoteCollectionData(stableRemoteData);

    return mergeCollectionData(localData, stableRemoteData);
  } catch {
    return localData;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function mergeCachedRemoteCollectionData(localData) {
  const cachedRemoteData = readCachedRemoteCollectionData({
    maxAgeMs: REMOTE_CONTENT_CACHE_RETENTION_MS,
  });
  return cachedRemoteData ? mergeCollectionData(localData, cachedRemoteData) : localData;
}

function readCachedRemoteCollectionData(options = {}) {
  const maxAgeMs = options.maxAgeMs || REMOTE_CONTENT_CACHE_MAX_AGE_MS;

  try {
    const cache = JSON.parse(window.localStorage.getItem(REMOTE_CONTENT_CACHE_KEY) || "null");
    if (!cache?.cachedAt || Date.now() - cache.cachedAt > maxAgeMs) return null;

    const data = cache.data || {};
    const cachedItems = Array.isArray(data.items) ? data.items : [];
    const cachedSections = Array.isArray(data.sections) ? data.sections : [];
    if (!cachedItems.length && !cachedSections.length) return null;

    return data;
  } catch {
    return null;
  }
}

function preventRemoteDataRegression(previousData, incomingData) {
  if (!previousData) return incomingData;

  const previousItems = Array.isArray(previousData.items) ? previousData.items : [];
  const incomingItems = Array.isArray(incomingData.items) ? [...incomingData.items] : [];
  if (!previousItems.length || !incomingItems.length) return incomingData;

  const incomingById = new Set(incomingItems.map((item) => item.id).filter(Boolean));
  const incomingSections = new Set([
    ...(incomingData.replaceSections || []),
    ...incomingItems.map((item) => item.section).filter(Boolean),
  ]);

  incomingSections.forEach((sectionId) => {
    const incomingCount = incomingItems.filter((item) => item.section === sectionId).length;
    const previousSectionItems = previousItems.filter((item) => item.section === sectionId);
    if (!previousSectionItems.length || incomingCount >= previousSectionItems.length) return;

    previousSectionItems.forEach((item) => {
      if (!item.id || incomingById.has(item.id)) return;
      incomingItems.push(item);
      incomingById.add(item.id);
    });
  });

  return {
    ...incomingData,
    items: incomingItems,
  };
}

function writeCachedRemoteCollectionData(data) {
  try {
    window.localStorage.setItem(
      REMOTE_CONTENT_CACHE_KEY,
      JSON.stringify({
        cachedAt: Date.now(),
        data,
      }),
    );
  } catch {
    // localStorage can be unavailable in strict privacy modes; the static bundle still works.
  }
}

function getCollectionFingerprint() {
  const sectionFingerprint = sectionList
    .map((section) => `${section.id}:${section.title}:${section.filters.join("|")}:${section.showFilters}`)
    .join(";");
  const itemFingerprint = items.filter((item) => item.section === state.section)
    .map((item) =>
      [
        item.id,
        item.section,
        item.title,
        item.cover,
        item.video,
        item.createdAt,
        item.updatedAt,
        item.dateAdded,
      ].join(":"),
    )
    .join(";");

  return `${sectionFingerprint}::${itemFingerprint}`;
}

function mergeCollectionData(localData, remoteData) {
  const localSections = Array.isArray(localData.sections)
    ? localData.sections
    : localData.sections?.sections || [];
  const localItems = Array.isArray(localData.items) ? localData.items : localData.items?.items || [];
  const remoteSections = Array.isArray(remoteData.sections) ? remoteData.sections : [];
  const remoteItems = Array.isArray(remoteData.items) ? remoteData.items : [];
  const replaceSections = new Set(
    (remoteData.replaceSections || []).filter((sectionId) =>
      canReplaceLocalSection(sectionId, localItems, remoteItems),
    ),
  );
  const sectionMap = new Map(localSections.map((section) => [section.id, section]));

  remoteSections.forEach((section) => {
    if (section.id) sectionMap.set(section.id, { ...sectionMap.get(section.id), ...section });
  });

  const localItemsToKeep = localItems.filter((item) => !replaceSections.has(item.section));
  const itemMap = new Map(localItemsToKeep.map((item) => [item.id, item]));

  remoteItems.forEach((item) => {
    if (!item.id) return;
    const previous = itemMap.get(item.id);
    itemMap.set(item.id, previous ? mergeItem(previous, item) : item);
  });

  return {
    sections: { sections: Array.from(sectionMap.values()) },
    items: { items: Array.from(itemMap.values()) },
  };
}

function canReplaceLocalSection(sectionId, localItems, remoteItems) {
  const localSectionItems = localItems.filter((item) => item.section === sectionId);
  const remoteSectionItems = remoteItems.filter((item) => item.section === sectionId);

  if (!remoteSectionItems.length) return false;
  if (remoteSectionItems.length > localSectionItems.length) return true;
  if (remoteSectionItems.length < localSectionItems.length) return false;

  const remoteIds = new Set(remoteSectionItems.map((item) => item.id).filter(Boolean));
  return localSectionItems.every((item) => item.id && remoteIds.has(item.id));
}

function mergeItem(previous, incoming) {
  const merged = {
    ...previous,
    title: incoming.title || previous.title,
    source: incoming.source || previous.source,
    dateAdded: incoming.dateAdded || previous.dateAdded,
    createdAt: incoming.createdAt || previous.createdAt,
    updatedAt: getLatestUpdateAt({ updatedAt: incoming.updatedAt, createdAt: previous.updatedAt })?.toISOString() || "",
    reference: incoming.reference || previous.reference,
    mediaAspectRatio: incoming.mediaAspectRatio || previous.mediaAspectRatio,
  };

  const preferExistingFields = [
    "description",
    "longDescription",
    "author",
    "avatar",
    "type",
    "size",
    "layout",
    "appIcon",
    "imageCount",
  ];

  preferExistingFields.forEach((key) => {
    merged[key] = previous[key] || incoming[key];
  });

  merged.cover = previous.cover || incoming.cover;
  merged.video = previous.video || incoming.video;
  merged.url = shouldPreservePreviousUrl(previous.url, incoming.url)
    ? previous.url
    : incoming.url || previous.url;

  merged.tags =
    Array.isArray(previous.tags) && previous.tags.length ? previous.tags : incoming.tags;
  merged.details =
    Array.isArray(previous.details) && previous.details.length ? previous.details : incoming.details;
  merged.materials =
    Array.isArray(previous.materials) && previous.materials.length ? previous.materials : incoming.materials;

  return merged;
}

function shouldPreservePreviousUrl(previousUrl, incomingUrl) {
  if (!previousUrl) return false;
  if (!incomingUrl) return true;

  try {
    const incoming = new URL(incomingUrl);
    return incoming.hostname.endsWith("yuque.com") && !previousUrl.includes("yuque.com");
  } catch {
    return false;
  }
}

function normalizeSections(data) {
  const source = Array.isArray(data) ? data : data.sections || [];
  const motion = window.INSPO_MOTION?.section;
  const combined = motion ? [...source.filter(section => section.id !== motion.id), motion] : source;
  return combined
    .filter((section) => section.id)
    .map((section) => ({
      ...section,
      label: section.label || section.eyebrow || section.title || section.id,
      title: section.title || section.label || section.id,
      eyebrow: section.eyebrow || section.label || "精选内容",
      description: section.description || "",
      filters: normalizeList(section.filters, ["All"]),
      showFilters: section.showFilters !== false,
    }));
}

function normalizeItems(data) {
  const source = Array.isArray(data) ? data : data.items || [];
  // The published archive owns its records, including when an older CMS/browser
  // cache still contains the previous, much larger inline screenshot lists.
  const archiveIds = new Set(APP_RECAP_INDEX.map((item) => item.id));
  const collection = APP_RECAP_INDEX.length
    ? [...source.filter((item) => !isAppRecapItem(item) || !archiveIds.has(item.id)), ...APP_RECAP_INDEX]
    : source;
  const motionItems = window.INSPO_MOTION?.items || [];
  const motionIds = new Set(motionItems.map(item => item.id));
  return [...collection.filter(item => !motionIds.has(item.id)), ...motionItems].map((item) =>
    normalizeItemMedia({
      ...item,
      createdAt: item.createdAt || dateToCreatedAt(item.dateAdded),
      tags: normalizeList(item.tags),
      details: Array.isArray(item.details) ? item.details : [],
    }),
  );
}

function normalizeList(value, fallback = []) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return fallback;
}

function normalizeMediaBaseUrl(value) {
  return typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
}

function normalizeMediaUrlMap(value) {
  if (!value || typeof value !== "object") return new Map();
  return new Map(
    Object.entries(value).filter(
      ([source, target]) => typeof source === "string" && typeof target === "string" && target.trim(),
    ),
  );
}

function normalizeItemMedia(item) {
  const next = { ...item };
  if (item.productName && isAppRecapItem(item)) {
    const artwork = window.INSPO_APP_RECAP_ICONS?.[item.productName];
    if (artwork?.useOnReports) next.appIcon = artwork.icon;
    const brand = getRecapRebrand(item.productName);
    if (brand) next.alternateProductName = item.productName === brand.former ? brand.current : brand.former;
  }
  ["cover", "video", "avatar", "appIcon"].forEach((key) => {
    if (next[key]) next[key] = resolveMediaUrl(next[key]);
  });
  if (/^https:\/\/(?:www\.)?yuque\.com\/attachments\/yuque\//i.test(next.video || "")) {
    next.video = getXVideoPath(next.url) || next.video;
  }

  if (Array.isArray(next.materials)) {
    next.materials = next.materials.map((material) => {
      if (typeof material === "string") return resolveMediaUrl(material);
      if (!material || typeof material !== "object") return material;
      return material.file ? { ...material, file: resolveMediaUrl(material.file) } : material;
    });
  }

  return next;
}

function resolveMediaUrl(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return value || "";

  const assetPath = normalizeLocalAssetPath(raw);
  const mapped = MEDIA_URL_MAP.get(raw) || (assetPath ? MEDIA_URL_MAP.get(assetPath) : "");
  const inspirationAsset = INSPIRATION_MEDIA.urls?.[mapped || raw];
  if (inspirationAsset) return resolveMediaUrl(inspirationAsset);
  if (mapped) return mapped;
  const recapAsset = APP_RECAP_MEDIA[raw];
  if (recapAsset) return resolveMediaUrl(recapAsset.file);
  if (MEDIA_BASE_URL && assetPath) return `${MEDIA_BASE_URL}/${assetPath}`;

  return raw;
}

function getXVideoPath(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(url.hostname)) return "";
    const post = url.pathname.match(/\/status\/(\d{15,22})(?:\/|$)/)?.[1];
    if (!post) return "";
    const clip = Math.max(0, Number(url.pathname.match(/\/video\/(\d+)/)?.[1] || 1) - 1);
    return `/api/video?post=${post}&clip=${Math.min(clip, 3)}&quality=original`;
  } catch { return ""; }
}

function getPreviewVideoUrl(item) {
  const local = INSPIRATION_MEDIA.previews?.[item.video];
  if (local) return local.file;
  if (item.video?.startsWith("/api/video?")) return item.video.replace("quality=original", "quality=preview");
  return item.video;
}

function normalizeLocalAssetPath(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw.startsWith("./assets/")) return raw.slice(2);
  if (raw.startsWith("/assets/")) return raw.slice(1);
  if (raw.startsWith("assets/")) return raw;
  return "";
}

function getSectionFromUrl() {
  const tab = new URL(window.location.href).searchParams.get("tab");
  return Object.keys(SECTION_URL_TABS).find((sectionId) => SECTION_URL_TABS[sectionId] === tab)
    || "inspiration";
}

function getMotionDetail() {
  if (state.section !== "motion") return null;
  const slug = new URL(window.location.href).searchParams.get("component");
  return slug && window.INSPO_MOTION?.items.find(item => item.component === slug);
}

function navigateMotion(href) {
  window.history.pushState(null, "", href);
  render();
  window.scrollTo(0, 0);
  pageTitle.tabIndex = -1;
  pageTitle.focus({ preventScroll: true });
}

function switchSection(sectionId, { updateUrl = true } = {}) {
  if (!sections[sectionId]) return;
  if (sectionId === state.section) {
    if (!updateUrl && sectionId === "motion") render();
    else if (getMotionDetail()) navigateMotion("?tab=motion");
    return;
  }

  closeDetail({ immediate: true });
  state.section = sectionId;
  state.filter = "All";
  state.appRecapYear = "All";
  state.query = "";
  searchInput.value = "";

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.delete("component");
    url.searchParams.set("tab", SECTION_URL_TABS[sectionId] || sectionId);
    window.history.pushState(null, "", url);
  }

  render();
}

function bindEvents() {
  function suppressRecapImageAction(event) {
    if (event.target.closest(".app-recap-card .media-frame, .app-recap-shot, .is-app-recap-preview img")) {
      event.preventDefault();
    }
  }
  for (const container of [gallery, detailPreview]) {
    container.addEventListener("contextmenu", suppressRecapImageAction);
    container.addEventListener("dragstart", suppressRecapImageAction);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshNewBadges();
  });
  document.addEventListener("visibilitychange", refreshMediaPlayback);
  document.addEventListener("pointerdown", refreshMediaPlayback, { passive: true });
  yearFilterStrip.addEventListener("click", (event) => {
    const button = event.target.closest("[data-year]");
    if (!button || state.section !== "app-recap" || button.dataset.year === state.appRecapYear) return;
    closeDetail({ immediate: true });
    state.appRecapYear = button.dataset.year;
    renderYearFilters();
    renderAppRecapIcons();
    yearFilterStrip.querySelector(`[data-year="${state.appRecapYear}"]`)?.focus({ preventScroll: true });
    renderGallery();
  });

  sectionNav.addEventListener("click", (event) => {
    const button = event.target.closest(".section-link");
    if (!button || !button.dataset.section) return;
    switchSection(button.dataset.section);
  });

  window.addEventListener("popstate", () => {
    switchSection(getSectionFromUrl(), { updateUrl: false });
  });

  document.querySelector("main.content").addEventListener("click", event => {
    const link = event.target.closest("a[data-motion-route]");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigateMotion(link.href);
  });

  searchInput.addEventListener("input", (event) => {
    state.query = event.target.value.trim().toLowerCase();
    renderGallery();
    if (!translations && /[a-z]/.test(state.query)) {
      const query = state.query;
      loadEnglish().then(() => {
        if (state.query === query) refreshSearchResults();
      }).catch(() => { /* The original search remains available offline. */ });
    }
  });

  sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderGallery();
  });

  viewSwitcher.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view-mode]");
    if (!button) return;

    state.viewMode = button.dataset.viewMode;
    renderGallery();
  });

  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      renderGallery();
      updateDetailPreviewSize();
    });
  });

  gallery.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-detail-id]");
    if (!trigger) return;

    openDetail(trigger.dataset.detailId);
  });

  const warmRecap = (event) => {
    const trigger = event.target.closest("[data-detail-id]");
    if (!trigger || state.section !== "app-recap") return;
    clearTimeout(recapPrefetchTimer);
    const delay = event.type === "pointerover" ? 120 : 0;
    recapPrefetchTimer = window.setTimeout(() => prefetchAppRecapDetail(trigger.dataset.detailId), delay);
  };
  gallery.addEventListener("pointerover", warmRecap);
  gallery.addEventListener("focusin", warmRecap);
  gallery.addEventListener("pointerdown", warmRecap);
  gallery.addEventListener("pointerout", (event) => {
    const trigger = event.target.closest("[data-detail-id]");
    if (trigger && !trigger.contains(event.relatedTarget)) clearTimeout(recapPrefetchTimer);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && communityModal && !communityModal.hidden) {
      closeCommunity();
      return;
    }
    if (event.key === "Escape" && !changelogModal.hidden) {
      closeChangelog();
      return;
    }
    if (event.key === "Escape" && !detailViewer.hidden) closeDetail();
    if (event.target.closest(".language-switch")) return;
    if (event.key === "ArrowLeft" && !detailViewer.hidden) moveDetail(-1);
    if (event.key === "ArrowRight" && !detailViewer.hidden) moveDetail(1);
  });

  document.querySelector("#detail-close").addEventListener("click", closeDetail);
  detailPrevButton.addEventListener("click", () => moveDetail(-1));
  detailNextButton.addEventListener("click", () => moveDetail(1));
  recapHistory.addEventListener("click", (event) => {
    const button = event.target.closest("[data-history-id]");
    if (!button) return;
    // Rendering the next year removes this button before the backdrop handles the click.
    event.stopPropagation();
    const reports = getProductReports(detailItems[activeDetailIndex]);
    const index = reports.findIndex((report) => report.id === button.dataset.historyId);
    if (index < 0) return;
    detailItems = reports;
    activeDetailIndex = index;
    renderDetail();
    updateDetailPreviewSize();
    detailTitle.focus({ preventScroll: true });
  });
  detailViewer.addEventListener("click", (event) => {
    const clickedContent = event.target.closest(".detail-panel, .detail-preview");
    if (!clickedContent) closeDetail();
  });
  detailPreview.addEventListener("click", (event) => {
    if (!event.target.closest("[data-recap-detail-retry]")) return;
    event.stopPropagation();
    renderDetail();
  });
  detailTags.addEventListener("click", (event) => {
    const button = event.target.closest("[data-recap-jump-year]");
    if (!button) return;
    const target = detailPreview.querySelector(`[data-report-year="${button.dataset.recapJumpYear}"]`);
    // Jump directly so intermediate years do not start image downloads.
    target?.scrollIntoView({ block: "nearest", inline: "start", behavior: "auto" });
  });
}

function initWhatsNew() {
  if (!changelogTrigger || !changelogModal) return;

  communityTrigger?.addEventListener("click", openCommunity);
  communityBackdrop?.addEventListener("click", closeCommunity);
  communityClose?.addEventListener("click", closeCommunity);

  changelogTrigger.addEventListener("click", () => {
    if (!activeChangelog) return;
    writeChangelogVersion(activeChangelog.latest.version);
    changelogTrigger.hidden = true;
    openChangelog();
  });
  changelogCloseButton.addEventListener("click", closeChangelog);
  changelogModal.addEventListener("click", (event) => {
    if (event.target.closest("[data-changelog-close]")) closeChangelog();
  });

  applyChangelog(window.INSPO_CHANGELOG);
  hydrateChangelog();
  window.setInterval(hydrateChangelog, CHANGELOG_REFRESH_MS);
}

async function hydrateChangelog() {
  try {
    const cacheBucket = Math.floor(Date.now() / 60000);
    const response = await fetch(`/api/changelog?v=${cacheBucket}`, {
      cache: "no-cache",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    applyChangelog(await response.json());
  } catch {
    // Keep the bundled Yuque snapshot visible when the network is unavailable.
  }
}

function applyChangelog(changelog) {
  const latest = changelog?.latest;
  if (!latest?.version) return;
  if (activeChangelog && compareVersions(latest.version, activeChangelog.latest.version) < 0) return;

  activeChangelog = {
    sourceUrl: changelog.sourceUrl || window.INSPO_CHANGELOG?.sourceUrl || "#",
    latest: {
      version: String(latest.version).replace(/^v/i, ""),
      updatedAt: String(latest.updatedAt || ""),
      changes: Array.isArray(latest.changes) ? latest.changes.filter(Boolean) : [],
    },
  };

  const versionLabel = `v${activeChangelog.latest.version}`;
  changelogMeta.textContent = [versionLabel, activeChangelog.latest.updatedAt].filter(Boolean).join(" · ");
  changelogTitle.textContent = versionLabel;
  changelogDate.textContent = activeChangelog.latest.updatedAt
    ? `${english ? "Updated " : "更新时间："}${activeChangelog.latest.updatedAt}`
    : "";
  changelogList.innerHTML = activeChangelog.latest.changes
    .map((change) => `<li>${escapeHtml(t(change))}</li>`)
    .join("");
  changelogAllLink.href = activeChangelog.sourceUrl;

  const readVersion = readChangelogVersion();
  changelogTrigger.hidden = Boolean(readVersion) && compareVersions(activeChangelog.latest.version, readVersion) <= 0;
}

function openCommunity() {
  if (!communityModal || !communityModal.hidden) return;
  closeChangelog();
  closeDetail({ immediate: true });
  communityModal.hidden = false;
  document.body.classList.add("community-open");
  communityClose?.focus({ preventScroll: true });
}

function closeCommunity() {
  if (!communityModal || communityModal.hidden) return;
  communityModal.hidden = true;
  document.body.classList.remove("community-open");
  communityTrigger?.focus({ preventScroll: true });
}

function openChangelog() {
  if (!changelogModal || !changelogModal.hidden) return;
  closeDetail({ immediate: true });
  cancelAnimationFrame(changelogTransitionFrame);
  changelogModal.hidden = false;
  changelogModal.classList.remove("is-open");
  document.body.classList.add("changelog-open");
  changelogTransitionFrame = requestAnimationFrame(() => {
    changelogModal.classList.add("is-open");
  });
  changelogCloseButton.focus({ preventScroll: true });
}

function closeChangelog() {
  if (!changelogModal || changelogModal.hidden) return;
  cancelAnimationFrame(changelogTransitionFrame);
  changelogModal.classList.remove("is-open");
  document.body.classList.remove("changelog-open");
  window.setTimeout(() => {
    if (!changelogModal.classList.contains("is-open")) changelogModal.hidden = true;
  }, DETAIL_EXIT_MS);
}

function readChangelogVersion() {
  try {
    return window.localStorage.getItem(CHANGELOG_READ_KEY) || "";
  } catch {
    return "";
  }
}

function writeChangelogVersion(version) {
  try {
    window.localStorage.setItem(CHANGELOG_READ_KEY, version);
  } catch {
    // Privacy modes can block localStorage; the update remains available for that session.
  }
}

function compareVersions(left, right) {
  const leftParts = String(left).match(/\d+/g)?.map(Number) || [];
  const rightParts = String(right).match(/\d+/g)?.map(Number) || [];
  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const difference = (leftParts[index] || 0) - (rightParts[index] || 0);
    if (difference !== 0) return difference;
  }

  return 0;
}

function initClickSpark() {
  if (!clickSparkCanvas) return;

  const context = clickSparkCanvas.getContext("2d");
  const sparks = [];
  const settings = {
    color: "rgba(23, 23, 23, 0.78)",
    size: 12,
    radius: 18,
    count: 8,
    duration: 420,
    extraScale: 1.15,
  };

  let animationFrame = 0;

  const resize = () => {
    const scale = window.devicePixelRatio || 1;
    clickSparkCanvas.width = Math.ceil(window.innerWidth * scale);
    clickSparkCanvas.height = Math.ceil(window.innerHeight * scale);
    clickSparkCanvas.style.width = `${window.innerWidth}px`;
    clickSparkCanvas.style.height = `${window.innerHeight}px`;
    context.setTransform(scale, 0, 0, scale, 0, 0);
  };

  const draw = (timestamp) => {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let index = sparks.length - 1; index >= 0; index -= 1) {
      const spark = sparks[index];
      const elapsed = timestamp - spark.startTime;

      if (elapsed >= settings.duration) {
        sparks.splice(index, 1);
        continue;
      }

      const progress = elapsed / settings.duration;
      const eased = progress * (2 - progress);
      const distance = eased * settings.radius * settings.extraScale;
      const lineLength = settings.size * (1 - eased);
      const opacity = 1 - eased;
      const startX = spark.x + distance * Math.cos(spark.angle);
      const startY = spark.y + distance * Math.sin(spark.angle);
      const endX = spark.x + (distance + lineLength) * Math.cos(spark.angle);
      const endY = spark.y + (distance + lineLength) * Math.sin(spark.angle);

      context.globalAlpha = opacity;
      context.strokeStyle = settings.color;
      context.lineWidth = 1.7;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(endX, endY);
      context.stroke();
    }

    context.globalAlpha = 1;

    if (sparks.length) {
      animationFrame = requestAnimationFrame(draw);
    } else {
      animationFrame = 0;
    }
  };

  const spawn = (event) => {
    if (event.button && event.button !== 0) return;

    const now = performance.now();
    for (let index = 0; index < settings.count; index += 1) {
      sparks.push({
        x: event.clientX,
        y: event.clientY,
        angle: (Math.PI * 2 * index) / settings.count,
        startTime: now,
      });
    }

    if (!animationFrame) animationFrame = requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointerdown", spawn, { passive: true });
}

function renderSidebar() {
  sectionNav.innerHTML = sectionList
    .map(
      (section) => `
        <button class="section-link" type="button" data-section="${escapeHtml(section.id)}">
          <span>${escapeHtml(t(section.label))}</span>
          ${english ? "" : `<small>${escapeHtml(section.title)}</small>`}
        </button>
      `,
    )
    .join("") +
    `<div class="section-link is-disabled" aria-disabled="true" title="${escapeHtml(t("敬请期待"))}"><span>Skill<span class="new-badge beta-badge">beta</span></span><small data-i18n>${escapeHtml(t("技能库"))}</small></div>`;
  syncSectionBadges();
}

function refreshLanguage() {
  renderSidebar();
  render({ languageOnly: true });
  if (activeChangelog) applyChangelog(activeChangelog);
  if (!detailViewer.hidden && detailItems[activeDetailIndex]) {
    renderDetail({ languageOnly: true });
    updateDetailPreviewSize();
  }
}

function render({ languageOnly = false } = {}) {
  const section = sections[state.section];
  if (!section) return;

  const detail = getMotionDetail();
  document.querySelector(".toolbar").hidden = !!detail;
  document.querySelector(".head-meta").hidden = !!detail;
  pageTitle.textContent = t(detail?.title || section.title);
  pageDescription.textContent = t(detail?.description || section.description);
  document.title = detail ? pageTitle.textContent + " · Motion · Inspo.design" : t("Inspo.design - 设计与 UX 收藏");
  if (detail) {
    const back = document.createElement("a");
    back.href = "?tab=motion";
    back.dataset.motionRoute = "";
    back.textContent = "← " + t("返回 Motion");
    pageEyebrow.replaceChildren(back);
  } else {
    pageEyebrow.textContent = t(section.eyebrow);
  }

  document.querySelectorAll(".section-link").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.section === state.section);
  });

  const showFilters = section.showFilters !== false;
  filterStrip.hidden = false;
  filterStrip.classList.toggle("is-placeholder", !showFilters);
  filterStrip.setAttribute("aria-hidden", String(!showFilters));
  if (!showFilters) state.filter = "All";

  if (showFilters) {
    renderFilters(section.filters.length ? section.filters : ["All"]);
  } else {
    filterStrip.innerHTML = "";
  }

  renderYearFilters();
  renderAppRecapIcons(languageOnly);
  if (!languageOnly) renderGallery();
  else if (!refreshSearchResults()) refreshGalleryLabels();
}

function renderAppRecapIcons(languageOnly = false) {
  const recapItems = items.filter(isAppRecapItem);
  renderAppIconWall(appIconWall, {
    records: recapItems.filter((item) => state.appRecapYear === "All"
      || String(getAppRecapYear(item)) === state.appRecapYear),
    iconItems: recapItems,
    icons: window.INSPO_APP_RECAP_ICONS || {},
    english,
    translate: t,
    languageOnly,
    hidden: state.section !== "app-recap",
    onOpen: openAppRecapProduct,
  });
}

function renderFilters(filters) {
  const categoryFilters = state.section === "app-recap"
    ? filters.filter((filter) => !/^20\d{2}$/.test(filter))
    : filters;
  filterStrip.innerHTML = categoryFilters
    .map(
      (filter) => `
        <button class="filter-chip ${filter === state.filter ? "is-active" : ""}" type="button" data-filter="${escapeHtml(filter)}" aria-pressed="${filter === state.filter}">
          ${escapeHtml(getFilterLabel(filter))}
        </button>
      `,
    )
    .join("");

  filterStrip.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.filter === state.filter) return;
      closeDetail({ immediate: true });
      state.filter = button.dataset.filter;
      renderFilters(sections[state.section].filters);
      renderGallery();
    });
  });
}

function renderYearFilters() {
  const showYears = state.section === "app-recap";
  document.querySelector(".page-head").classList.toggle("has-recap-years", showYears);
  yearFilterRow.hidden = !showYears;
  if (!showYears) {
    yearFilterStrip.innerHTML = "";
    return;
  }
  const years = [...new Set(items.filter(isAppRecapItem).map(getAppRecapYear).filter(Boolean))]
    .sort((a, b) => b - a).map(String);
  if (state.appRecapYear !== "All" && !years.includes(state.appRecapYear)) state.appRecapYear = "All";
  yearFilterStrip.innerHTML = ["All", ...years].map((year) => `
    <button class="filter-chip year-filter-chip ${year === state.appRecapYear ? "is-active" : ""}"
      type="button" data-year="${year}" aria-pressed="${year === state.appRecapYear}">
      ${year === "All" ? t("全部年份") : year}
    </button>
  `).join("");
}

function renderGallery() {
  if (state.section !== "motion") {
    motionRenderVersion += 1;
    motionView?.destroy();
    motionView = null;
    gallery.removeAttribute("aria-busy");
  }
  galleryVideoObserver?.disconnect();
  galleryVideoObserver = null;
  galleryImageObserver?.disconnect();
  galleryImageObserver = null;
  releaseVideoMedia(gallery);
  recapGalleryObserver?.disconnect();
  recapGalleryObserver = null;
  gallery.querySelectorAll(".app-recap-card img[src]").forEach((image) => {
    if (!image.complete) image.removeAttribute("src");
  });

  const filtered = getVisibleItems();
  visibleItems = filtered;
  gallery.dataset.section = state.section;
  renderGalleryCount();

  renderViewModeControls();
  if (state.section === "motion") {
    emptyState.hidden = filtered.length > 0;
    renderMotionGallery();
    return;
  }
  if (state.viewMode === "single") renderSingleColumn(filtered);
  else if (state.viewMode === "grid") renderUniformGrid(filtered);
  else renderMasonry(filtered);
  if (state.section === "app-recap") bindAppRecapGalleryImages();
  else bindGalleryImageLoading();
  emptyState.hidden = filtered.length > 0;
}

async function renderMotionGallery() {
  const version = ++motionRenderVersion;
  gallery.className = "gallery is-motion";
  gallery.style.maxWidth = "";
  if (!motionView) {
    gallery.replaceChildren();
    gallery.setAttribute("aria-busy", "true");
  }
  try {
    motionModule ||= import("./motion.js?v=20261217-v102").catch(error => {
      motionModule = null;
      throw error;
    });
    const { mountMotionGallery } = await motionModule;
    if (version !== motionRenderVersion || state.section !== "motion") return;
    motionView ||= mountMotionGallery(gallery);
    motionView.update({
      items: visibleItems, detail: !!getMotionDetail(), english,
      translate: t, viewMode: state.viewMode, badge: createNewBadge,
    });
  } catch {
    if (version !== motionRenderVersion || state.section !== "motion") return;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "motion-retry";
    retry.textContent = t("组件暂未加载，点击重试");
    retry.addEventListener("click", renderMotionGallery, { once: true });
    gallery.replaceChildren(retry);
  } finally {
    if (version === motionRenderVersion) gallery.removeAttribute("aria-busy");
  }
}

function renderGalleryCount() {
  const count = getDisplayItemCount(visibleItems);
  const recap = state.section === "app-recap";
  itemCount.textContent = english ? quantity(count, recap ? "screenshot" : "item")
    : `${count} ${recap ? "张截图" : "条内容"}`;
  if (lastUpdated) {
    const recentDate = getRecentDate(items.filter((item) => item.section === state.section));
    if (recentDate) lastUpdated.textContent = formatUpdatedText(recentDate);
  }
}

function getDisplayItemCount(filtered) {
  if (state.section === "app-recap") {
    return filtered.reduce((count, item) => count + Number(item.imageCount || normalizeMaterials(item).length), 0);
  }
  const isInspirationTotal =
    state.section === "inspiration" && state.filter === "All" && !state.query;
  return filtered.length + (isInspirationTotal ? INSPIRATION_ARCHIVE_BASE_COUNT : 0);
}

function renderViewModeControls() {
  viewSwitcher.querySelectorAll("[data-view-mode]").forEach((button) => {
    const isActive = button.dataset.viewMode === state.viewMode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function refreshSearchResults() {
  if (!state.query && state.sort === "recent") return false;
  const results = getVisibleItems();
  if (results.length === visibleItems.length && results.every((item, i) => item.id === visibleItems[i].id)) return false;
  renderGallery();
  return true;
}

function getVisibleItems() {
  const detail = getMotionDetail();
  if (detail) return [detail];
  const query = state.query;
  const section = sections[state.section];
  const activeFilter = section?.showFilters === false ? "All" : state.filter;
  const visible = items.filter((item) => {
    const tags = normalizeList(item.tags);
    const inSection = item.section === state.section;
    const inFilter = matchesActiveFilter(item, activeFilter);
    const inYear = state.section !== "app-recap" || state.appRecapYear === "All"
      || String(getAppRecapYear(item)) === state.appRecapYear;
    if (!inSection || !inFilter || !inYear) return false;
    if (!query) return true;
    const fields = [item.title, item.productName, item.appYear, item.description, item.source, ...tags];
    if (item.alternateProductName) fields.push(item.alternateProductName);
    return fields.join(" ").toLowerCase().includes(query)
      || Boolean(translations && fields.map(value => translations[value] ?? value).join(" ").toLowerCase().includes(query));
  });

  return visible.sort((a, b) => {
    if (state.section === "app-recap") {
      const yearDifference = getAppRecapYear(b) - getAppRecapYear(a);
      if (yearDifference) return yearDifference;
    }
    if (state.sort === "title") return t(a.title).localeCompare(t(b.title));
    if (state.sort === "source") return t(a.source || "").localeCompare(t(b.source || ""));
    if (state.section === "app-recap") {
      return (getLatestUpdateAt(b)?.getTime() || 0) - (getLatestUpdateAt(a)?.getTime() || 0);
    }
    return new Date(b.dateAdded) - new Date(a.dateAdded);
  });
}

function matchesActiveFilter(item, activeFilter) {
  if (activeFilter === "All") return true;
  if (item.section === "inspiration") {
    const source = normalizeSourceFilterValue(item.source);
    return source === activeFilter;
  }
  return normalizeList(item.tags).includes(activeFilter);
}

function normalizeSourceFilterValue(value) {
  const source = String(value || "").trim();
  if (/^(x|twitter|𝕏)(\s|\/|｜|\||$)/i.test(source)) return "𝕏";
  if (/^awwwards/i.test(source)) return "Awwwards";
  return source;
}

function cardLabels(item) {
  const title = t(item.title || "未命名内容");
  if (!isAppRecapItem(item)) return {
    title,
    detail: english ? `View details for ${title}` : `查看 ${title} 详情`,
    source: english ? `Open original post for ${title}` : `打开 ${title} 的原文链接`,
  };
  const year = getAppRecapYear(item) || "";
  const count = Number(item.imageCount || item.materials?.length || 0);
  return {
    title,
    detail: english ? `View ${title} ${year} recap, ${quantity(count, "screenshot")}` : `查看 ${title} ${year} 年度回顾详情`,
    category: t(item.type || item.tags?.[0] || "其他"),
    count: english ? String(count) : `${count}张`,
    product: t(item.productName || item.title),
  };
}

// Keep the same video elements, lazy image observers and detail focus targets.
function refreshGalleryLabels() {
  renderGalleryCount();
  if (state.section === "motion") {
    renderMotionGallery();
    return;
  }
  const byId = new Map(visibleItems.map(item => [item.id, item]));
  gallery.querySelectorAll("[data-detail-id]").forEach(button => {
    const item = byId.get(button.dataset.detailId);
    if (!item) return;
    const card = button.closest(".work-card");
    const labels = cardLabels(item);
    button.setAttribute("aria-label", labels.detail);
    card.querySelector(".card-action")?.setAttribute("aria-label", labels.source);
    card.querySelector(".new-badge")?.setAttribute("aria-label", t("48 小时内更新"));
    refreshMediaLabels(button, item);
    if (!isAppRecapItem(item)) return;
    card.querySelector(".app-recap-type").textContent = labels.category;
    card.querySelector(".app-recap-count").textContent = labels.count;
    card.querySelector(".app-recap-card-caption strong").textContent = labels.product;
  });
  gallery.querySelectorAll("[data-app-year]").forEach(group => {
    group.setAttribute("aria-label", `${group.dataset.appYear} ${t("年度回顾")}`);
    const count = group.querySelectorAll(".work-card").length;
    group.querySelector(".app-recap-year-heading span").textContent = productCount(count);
  });
}

function productCount(count) {
  return english ? quantity(count, "product") : `${count} 个产品`;
}

function createCard(item, priorityIndex = 0) {
  if (isAppRecapItem(item)) return createAppRecapCard(item, priorityIndex);

  const media = createMediaMarkup(item, { eager: shouldEagerLoadCard(priorityIndex), preview: true });
  const itemUrl = escapeHtml(item.url || "");
  const labels = cardLabels(item);
  const newBadge = createNewBadge(item);
  const aspectStyle = getCardAspectStyle(item);
  const externalAction = item.url
    ? `
        <a
          class="card-action"
          href="${itemUrl}"
          target="_blank"
          rel="noreferrer"
          aria-label="${escapeHtml(labels.source)}"
        ></a>
      `
    : "";

  return `
    <article class="work-card is-${item.size || "standard"}">
      <div class="media-frame" data-item-id="${escapeHtml(item.id)}"${aspectStyle}>
        <button class="media-link" type="button" data-detail-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(labels.detail)}">
          ${media}
        </button>
        ${newBadge}
        ${externalAction}
      </div>
    </article>
  `;
}

function createAppRecapCard(item, priorityIndex = 0) {
  const labels = cardLabels(item);
  const itemTitle = escapeHtml(labels.title);
  const icon = escapeHtml(item.appIcon || item.avatar || "");
  const asset = getAppRecapAsset(item.cover);
  const cover = escapeHtml(item.preview || asset?.preview || item.cover || "");
  const width = Number(item.coverWidth || asset?.width);
  const height = Number(item.coverHeight || asset?.height);
  const dimensions = width > 0 && height > 0 ? ` width="${width}" height="${height}"` : "";
  const aspectStyle = dimensions ? ` style="--card-aspect: ${width} / ${height}"` : "";
  const isEager = shouldEagerLoadCard(priorityIndex);

  return `
    <article class="work-card app-recap-card is-portrait">
      <div class="media-frame"${aspectStyle}>
        <button class="media-link" type="button" data-detail-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(labels.detail)}">
          ${
            cover
              ? `<img class="app-recap-cover" draggable="false" ${isEager ? "src" : "data-recap-gallery-src"}="${cover}"${dimensions} alt="${itemTitle}" loading="eager" fetchpriority="${isEager ? "high" : "auto"}" decoding="async" referrerpolicy="no-referrer" />`
              : createMediaMarkup(item, { eager: isEager })
          }
        </button>
        <span class="app-recap-type">${escapeHtml(labels.category)}</span>
        <span class="app-recap-count">${labels.count}</span>
        ${createNewBadge(item)}
        ${
          icon
            ? `<span class="app-recap-icon"><img ${isEager ? "src" : "data-recap-gallery-src"}="${icon}" alt="" loading="eager" referrerpolicy="no-referrer" /></span>`
            : ""
        }
      </div>
      <div class="app-recap-card-caption"><strong>${escapeHtml(labels.product)}</strong><span>${getAppRecapYear(item) || ""}</span></div>
    </article>
  `;
}

function createMediaMarkup(item, options = {}) {
  const itemTitle = escapeHtml(t(item.title || "未命名内容"));
  const isEager = Boolean(options.eager);
  const imageSourceAttribute = options.preview && !isEager ? "data-media-path" : "src";
  const fetchPriority = isEager ? "high" : "auto";

  if (item.motionCover) return createMotionCover(item);
  if (item.video) {
    const videoPath = escapeHtml(options.preview ? getPreviewVideoUrl(item) : item.video);
    const poster = item.cover
      ? `
        <img class="media-fallback-image" data-media-image="true" ${imageSourceAttribute}="${escapeHtml(item.cover)}" alt="${itemTitle}" loading="eager" fetchpriority="${fetchPriority}" decoding="async" />
        ${createMediaMissingMarkup(item, true)}
      `
      : createMediaMissingMarkup(item);
    return `
      ${poster}
      <video muted loop playsinline preload="none" data-video-path="${videoPath}" aria-hidden="true"></video>
    `;
  }

  if (item.cover) {
    return `
      <img data-media-image="true" ${imageSourceAttribute}="${escapeHtml(item.cover)}" alt="${itemTitle}" loading="eager" fetchpriority="${fetchPriority}" decoding="async" />
      ${createMediaMissingMarkup(item, true)}
    `;
  }

  return createMediaMissingMarkup(item);
}

function refreshMediaLabels(container, item) {
  container.querySelector("img")?.setAttribute("alt", t(item.title || "未命名内容"));
  const fallback = container.querySelector(".media-missing");
  if (fallback) fallback.innerHTML = mediaStatusText(item);
}

function mediaStatusText(item) {
  const [title, note] = item.video ? ["视频加载中", "正在加载动态预览。"]
    : item.cover ? ["视频同步中", "视频源正在整理，稍后恢复动态预览。"]
    : ["素材同步中", "视频或封面正在整理，稍后恢复预览。"];
  return `<strong>${escapeHtml(t(title))}</strong>
    <small>${escapeHtml(t(item.title || "未命名内容"))}</small>
    <em>${escapeHtml(t(note))}</em>`;
}

function createMediaMissingMarkup(item, hidden = false) {
  return `
    <span class="media-missing"${hidden ? " hidden" : ""}>
      ${mediaStatusText(item)}
    </span>
  `;
}

function shouldEagerLoadCard(priorityIndex) {
  const eagerCount = state.section === "app-recap" ? APP_RECAP_COLUMNS : INITIAL_EAGER_MEDIA_COUNT;
  return priorityIndex < eagerCount;
}

function createAppRecapProductItem(product) {
  const latest = product.reports[0];
  return {
    ...latest,
    id: `app-product:${product.key}:${product.reports.map((report) => report.id).join(",")}`,
    title: product.name,
    productName: product.name,
    author: product.name,
    appIcon: product.icon || latest.appIcon,
    imageCount: product.imageCount,
    appRecapReports: product.reports,
  };
}

function openAppRecapProduct(product, products) {
  const collection = products.map(createAppRecapProductItem);
  const index = products.findIndex((candidate) => candidate.key === product.key);
  if (index < 0) return;
  openDetail(collection[index].id, { collection });
}

function openDetail(itemId, { collection = visibleItems } = {}) {
  const nextIndex = collection.findIndex((item) => item.id === itemId);
  if (nextIndex < 0) return;
  galleryPlaybackSuspended = true;
  refreshMediaPlayback();

  clearTimeout(detailCloseTimer);
  cancelAnimationFrame(detailTransitionFrame);
  detailItems = collection;
  detailReturnFocus = document.activeElement;
  activeDetailIndex = nextIndex;
  detailViewer.hidden = false;
  detailViewer.classList.remove("is-open", "is-closing");
  document.body.classList.add("detail-open");
  renderDetail();
  updateDetailPreviewSize();
  detailTransitionFrame = requestAnimationFrame(() => {
    detailViewer.classList.add("is-open");
    updateDetailPreviewSize();
  });
  document.querySelector("#detail-close").focus({ preventScroll: true });
}

function closeDetail(options = {}) {
  if (detailViewer.hidden || detailViewer.classList.contains("is-closing")) return;
  releaseVideoMedia(detailPreview);

  cancelAppRecapDetailRequest();
  recapDetailObserver?.disconnect();
  recapDetailObserver = null;
  cancelAnimationFrame(detailTransitionFrame);
  clearTimeout(detailCloseTimer);

  if (options.immediate) {
    detailViewer.hidden = true;
    detailViewer.classList.remove("is-open", "is-closing", "is-app-recap-detail");
    detailPreview.classList.remove("is-app-recap-preview", "is-video-playing", "has-video-preview");
    detailPreview.innerHTML = "";
    document.body.classList.remove("detail-open");
    activeDetailIndex = 0;
    detailItems = [];
    galleryPlaybackSuspended = false;
    refreshMediaPlayback();
    return;
  }

  detailViewer.classList.remove("is-open");
  detailViewer.classList.add("is-closing");
  detailCloseTimer = setTimeout(() => {
    detailViewer.hidden = true;
    detailViewer.classList.remove("is-closing", "is-app-recap-detail");
    detailPreview.classList.remove("is-app-recap-preview", "is-video-playing", "has-video-preview");
    document.body.classList.remove("detail-open");
    detailPreview.innerHTML = "";
    activeDetailIndex = 0;
    detailItems = [];
    if (detailReturnFocus?.isConnected) detailReturnFocus.focus({ preventScroll: true });
    galleryPlaybackSuspended = false;
    refreshMediaPlayback();
  }, DETAIL_EXIT_MS);
}

function moveDetail(direction) {
  if (!detailItems.length) return;
  const nextIndex = activeDetailIndex + direction;
  if (nextIndex < 0 || nextIndex >= detailItems.length) return;

  activeDetailIndex = nextIndex;
  renderDetail();
}

function getProductReports(item) {
  const key = getRecapProductKey(item);
  return items.filter((report) => isAppRecapItem(report) && getRecapProductKey(report) === key)
    .sort((a, b) => getAppRecapYear(b) - getAppRecapYear(a));
}

function renderRecapHistory(item) {
  recapHistoryYears.replaceChildren();
  if (isAppRecapItem(item)) {
    const currentYear = getAppRecapYear(item);
    const reports = getProductReports(item);
    const years = new Set(reports.map((report) => getAppRecapYear(report)).filter(Boolean));
    if (years.size > 1) {
      const seen = new Set();
      for (const report of reports) {
        const year = getAppRecapYear(report);
        if (!year || seen.has(year)) continue;
        seen.add(year);
        const button = document.createElement("button");
        button.type = "button";
        if (year === currentYear) {
          button.disabled = true;
          button.className = "is-current";
          button.setAttribute("aria-current", "true");
          button.textContent = english ? `${year} recap · Viewing` : `${year} 年年报 · 正在查看`;
        } else {
          button.dataset.historyId = report.id;
          button.textContent = english ? `View ${year} recap` : `查看 ${year} 年年报`;
        }
        recapHistoryYears.append(button);
      }
    }
  }
  recapHistory.hidden = !recapHistoryYears.childElementCount;
}

function renderDetail({ languageOnly = false } = {}) {
  const item = detailItems[activeDetailIndex];
  if (!item) return;
  const isAppRecap = isAppRecapItem(item);

  detailViewer.classList.toggle("is-app-recap-detail", isAppRecap);
  detailPreview.classList.toggle("is-app-recap-preview", isAppRecap);
  detailPreview.classList.toggle("has-video-preview", Boolean(item.video) && !isAppRecap);
  detailSection.textContent = t(sections[item.section]?.eyebrow || sections[item.section]?.title || "Design");
  detailTitle.textContent = t(item.title);
  renderRecapHistory(item);
  detailAuthor.innerHTML = createAuthorMarkup(item);
  bindAuthorAvatar(detailAuthor);
  detailDescription.hidden = isAppRecap || !(item.longDescription || item.description);
  detailDescription.textContent = isAppRecap ? "" : t(item.longDescription || item.description || "");
  detailSourceLink.hidden = isAppRecap || !item.url;
  detailSourceLink.href = item.url || "#";
  detailTags.hidden = isAppRecap && (item.appRecapReports?.length || 0) < 2;
  detailTags.innerHTML = isAppRecap
    ? (item.appRecapReports || []).map((report) => `<button class="app-recap-year-jump" type="button" data-recap-jump-year="${getAppRecapYear(report)}"${recapDetailCache.has(item.id) ? "" : " disabled"}>${getAppRecapYear(report)} · ${english ? quantity(Number(report.imageCount), "shot") : Number(report.imageCount) + " 张"}</button>`).join("")
    : normalizeList(item.tags)
        .map((tag) => `<span class="tag">${escapeHtml(t(tag))}</span>`)
        .join("");
  detailMeta.innerHTML = getDetailRows(item)
    .map(
      ([label, value]) => `
        <div class="detail-meta-row">
          <dt>${escapeHtml(getDetailLabel(label))}</dt>
          <dd>${escapeHtml(getDetailValue(value))}</dd>
        </div>
      `,
    )
    .join("");
  updateDetailNav();
  if (languageOnly) {
    if (isAppRecap) refreshRecapLabels(item);
    else refreshMediaLabels(detailPreview, item);
    return;
  }
  releaseVideoMedia(detailPreview);
  cancelAppRecapDetailRequest();
  recapDetailObserver?.disconnect();
  recapDetailObserver = null;
  detailPreview.innerHTML = isAppRecap ? createAppRecapDetailMarkup(item) : createMediaMarkup(item, { eager: true });
  if (isAppRecap) bindAppRecapDetailImages(detailPreview);
  bindVideoFallbacks(detailPreview);
  bindImageFallbacks(detailPreview);
  bindAppRecapImageRatios(detailPreview);
  bindDetailPreviewRatio();
  if (isAppRecap && (item.materialsUrl || item.appRecapReports) && !recapDetailCache.has(item.id)) {
    loadAppRecapDetail(item, recapDetailRequest);
  }
}

function createAppRecapDetailMarkup(item) {
  const materials = recapDetailCache.get(item.id) || normalizeMaterials(item);
  if ((item.materialsUrl || item.appRecapReports) && !recapDetailCache.has(item.id)) {
    const cover = item.cover ? [{ file: item.cover, width: item.coverWidth, height: item.coverHeight }] : [];
    return createAppRecapStrip(item, cover) + `<div class="app-recap-load-status" role="status">${t("正在加载页面…")}</div>`;
  }
  if (!materials.length) return createMediaMarkup(item);
  return createAppRecapStrip(item, materials);
}

function recapCaption(item, material, index) {
  if (english) return `${t(material?.reportTitle || item.title)} ${material?.reportYear || getAppRecapYear(item)} screenshot ${material?.reportPage || index + 1}`;
  return material?.caption || `${item.title} ${getAppRecapYear(item)} 截图 ${index + 1}`;
}

function recapLabel(item) {
  return english ? `${t(item.title)} recap screenshots` : `${item.title} 年度回顾截图`;
}

function recapRetry() {
  return `${t("页面暂未加载成功")} <button type="button" data-recap-detail-retry>${t("重试")}</button>`;
}

function refreshRecapLabels(item) {
  const materials = recapDetailCache.get(item.id) || normalizeMaterials(item);
  const strip = detailPreview.querySelector(".app-recap-strip");
  if (!strip) return refreshMediaLabels(detailPreview, item);
  strip.setAttribute("aria-label", recapLabel(item));
  strip.querySelectorAll(".app-recap-shot-image").forEach((image, index) => {
    image.alt = recapCaption(item, materials[index], index);
  });
  strip.querySelectorAll(".app-recap-image-retry").forEach(button => {
    button.textContent = t("图片加载失败，点击重试");
  });
  const status = detailPreview.querySelector(".app-recap-load-status");
  if (status) status.innerHTML = status.querySelector("button") ? recapRetry() : t("正在加载页面…");
}

function createAppRecapStrip(item, materials) {
  return `
    <div class="app-recap-strip" tabindex="0" aria-label="${escapeHtml(recapLabel(item))}">
      ${materials
        .map((material, index) => {
          const asset = getAppRecapAsset(material.file);
          const width = Number(material.width || asset?.width);
          const height = Number(material.height || asset?.height);
          const dimensions = width > 0 && height > 0 ? ` width="${width}" height="${height}"` : "";
          const preview = resolveMediaUrl(material.preview || asset?.preview || (index === 0 ? item.preview : ""));
          const aspectStyle = dimensions ? ` style="--shot-aspect: ${width} / ${height}"` : "";
          return `
            <figure class="app-recap-shot"${material.reportYear ? ` data-report-year="${escapeHtml(material.reportYear)}"` : ""}${aspectStyle}>
              ${material.reportYear ? `<figcaption class="app-recap-shot-label">${escapeHtml(material.reportYear)} · ${material.reportPage} / ${material.reportCount}</figcaption>` : ""}
              <img
                class="app-recap-shot-image"
                draggable="false"
                data-recap-src="${escapeHtml(material.file)}"${preview ? ` data-recap-preview="${escapeHtml(preview)}"` : ""}${dimensions}
                alt="${escapeHtml(recapCaption(item, material, index))}"
                loading="eager"
                fetchpriority="${index === 0 ? "high" : "auto"}"
                decoding="async"
                referrerpolicy="no-referrer"
              />
              <button class="app-recap-image-retry" type="button" hidden>${t("图片加载失败，点击重试")}</button>
            </figure>
          `;
        })
        .join("")}
    </div>
  `;
}

function cancelAppRecapDetailRequest() {
  recapDetailRequest += 1;
  recapDetailCleanup?.();
  recapDetailCleanup = null;
}

async function loadAppRecapDetail(item, requestId) {
  const isCurrent = () => recapDetailRequest === requestId && detailItems[activeDetailIndex]?.id === item.id;
  try {
    const materials = await fetchAppRecapMaterials(item);
    if (!isCurrent()) return;
    recapDetailCleanup?.();
    recapDetailCleanup = null;
    recapDetailObserver?.disconnect();
    recapDetailObserver = null;
    detailPreview.innerHTML = createAppRecapStrip(item, materials);
    bindAppRecapDetailImages(detailPreview);
    bindAppRecapImageRatios(detailPreview);
    detailTags.querySelectorAll("[data-recap-jump-year]").forEach((button) => { button.disabled = false; });
  } catch {
    if (!isCurrent()) return;
    const status = detailPreview.querySelector(".app-recap-load-status");
    if (status) {
      status.innerHTML = recapRetry();
    }
  }
}

function fetchAppRecapMaterials(item) {
  if (recapDetailCache.has(item.id)) return Promise.resolve(recapDetailCache.get(item.id));
  if (recapDetailPending.has(item.id)) return recapDetailPending.get(item.id);
  if (item.appRecapReports) {
    const pending = Promise.all(item.appRecapReports.map(async (report) => {
      const materials = await fetchAppRecapMaterials(report);
      return materials.map((material, index) => ({
        ...material,
        reportTitle: report.title,
        reportYear: String(getAppRecapYear(report)),
        reportPage: index + 1,
        reportCount: materials.length,
        caption: `${report.title} ${getAppRecapYear(report)} 截图 ${index + 1}`,
      }));
    })).then((reports) => {
      const materials = reports.flat();
      if (!materials.length) throw new Error("页面清单为空");
      recapDetailCache.set(item.id, materials);
      return materials;
    }).finally(() => recapDetailPending.delete(item.id));
    recapDetailPending.set(item.id, pending);
    return pending;
  }
  if (!item.materialsUrl) {
    const materials = normalizeMaterials(item).filter((material) => !material.kind || material.kind === "image")
      .map((material) => ({ ...material, file: resolveMediaUrl(material.file) }));
    if (!materials.length) return Promise.reject(new Error("页面清单为空"));
    recapDetailCache.set(item.id, materials);
    return Promise.resolve(materials);
  }
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);
  const detailUrl = new URL(item.materialsUrl, document.baseURI);
  detailUrl.searchParams.set("v", RECAP_ARCHIVE_VERSION);
  const pending = fetch(detailUrl.href, { signal: controller.signal, cache: "force-cache" })
    .then(async (response) => {
      if (!response.ok) throw new Error("页面清单加载失败");
      const data = await response.json();
      const materials = normalizeMaterials(data).filter((material) => !material.kind || material.kind === "image")
        .map((material) => ({ ...material, file: resolveMediaUrl(material.file) }));
      if (!materials.length) throw new Error("页面清单为空");
      recapDetailCache.set(item.id, materials);
      return materials;
    })
    .finally(() => {
      window.clearTimeout(timeoutId);
      recapDetailPending.delete(item.id);
    });
  recapDetailPending.set(item.id, pending);
  return pending;
}

function getAppRecapYear(item) {
  return Number(item.appYear) || Number(String(item.source || item.description || "").match(/20\d{2}/)?.[0]) || 0;
}

function getAppRecapAsset(file) {
  return APP_RECAP_MEDIA[file] || APP_RECAP_LOCAL_MEDIA.get(file);
}

function bindAppRecapGalleryImages() {
  const load = (image) => {
    image.src = image.dataset.recapGallerySrc;
    delete image.dataset.recapGallerySrc;
  };
  const pending = gallery.querySelectorAll("img[data-recap-gallery-src]");
  gallery.querySelectorAll(".app-recap-cover").forEach((image) => {
    const failed = () => {
      if (!image.hasAttribute("src")) return;
      const frame = image.closest(".media-frame");
      frame?.classList.add("has-recap-cover-error");
      image.hidden = true;
    };
    image.addEventListener("error", failed, { once: true });
    image.addEventListener("load", () => image.closest(".media-frame")?.classList.remove("has-recap-cover-error"), { once: true });
    if (image.hasAttribute("src") && image.complete && !image.naturalWidth) failed();
  });
  if (typeof IntersectionObserver !== "function") {
    pending.forEach((image) => { image.loading = "lazy"; load(image); });
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || !entry.target.isConnected) return;
      load(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "120px 0px", threshold: 0 });
  pending.forEach((image) => observer.observe(image));
  recapGalleryObserver = observer;
}

function prefetchAppRecapDetail(itemId) {
  if (navigator.connection?.saveData || prefetchedRecapItems.has(itemId)) return;
  const item = items.find((candidate) => candidate.id === itemId);
  if (!item || !isAppRecapItem(item)) return;
  prefetchedRecapItems.add(itemId);
  if (item.materialsUrl) {
    fetchAppRecapMaterials(item).catch(() => prefetchedRecapItems.delete(itemId));
    if (item.cover) {
      const image = new Image();
      image.fetchPriority = "low";
      image.src = item.cover;
    }
    return;
  }
  normalizeMaterials(item).slice(0, 1).forEach((material) => {
    if (!getAppRecapAsset(material.file)) return;
    const image = new Image();
    image.fetchPriority = "low";
    image.src = material.file;
  });
}

function bindAppRecapDetailImages(root) {
  const strip = root.querySelector(".app-recap-strip");
  if (!strip) return;
  const requestId = recapDetailRequest;
  const queue = [];
  const queued = new Set();
  const activeLoads = new Map();
  const priorities = new Map();
  const imageCleanups = [];
  let stopped = false;
  let scrollFrame = 0;
  let observer = null;
  const isCurrent = () => !stopped && requestId === recapDetailRequest && strip.isConnected;
  const images = Array.from(strip.querySelectorAll("img"));
  const resetError = (image) => {
    image.closest(".app-recap-shot").classList.remove("has-image-error");
    image.closest(".app-recap-shot").querySelector(".app-recap-image-retry").hidden = true;
  };
  const clearPreview = (image) => {
    image.closest(".app-recap-shot").style.removeProperty("background-image");
    image.closest(".app-recap-shot").style.removeProperty("background-size");
  };
  const showPreview = (image) => {
    if (!image.dataset.recapPreview || (image.hasAttribute("src") && image.complete && image.naturalWidth)) return;
    const figure = image.closest(".app-recap-shot");
    figure.style.backgroundImage = `url(${JSON.stringify(image.dataset.recapPreview)})`;
    figure.style.backgroundSize = "100% 100%";
  };
  const releaseDistantImage = (image) => {
    if (image.dataset.recapInRange !== "false") return;
    activeLoads.get(image)?.();
    if (image.hasAttribute("src")) {
      image.dataset.recapSrc = image.dataset.recapSource;
      image.removeAttribute("src");
    }
    clearPreview(image);
    resetError(image);
  };
  const pump = () => {
    if (!isCurrent()) return;
    queue.sort((a, b) => priorities.get(a) - priorities.get(b));
    while (activeLoads.size < 3 && queue.length) {
      const image = queue.shift();
      queued.delete(image);
      if (!image.dataset.recapSrc || image.dataset.recapInRange === "false" || !image.isConnected) continue;
      image.dataset.recapLoading = "true";
      resetError(image);
      let settled = false;
      const release = (continueQueue = true) => {
        if (settled) return;
        settled = true;
        image.removeEventListener("load", onSettled);
        image.removeEventListener("error", onSettled);
        activeLoads.delete(image);
        delete image.dataset.recapLoading;
        if (continueQueue && isCurrent()) pump();
      };
      const onSettled = () => release();
      activeLoads.set(image, () => release(false));
      image.addEventListener("load", onSettled);
      image.addEventListener("error", onSettled);
      image.src = image.dataset.recapSrc;
      delete image.dataset.recapSrc;
    }
  };
  const loadImage = (image) => {
    const source = image.dataset.recapSrc;
    if (!source || queued.has(image) || activeLoads.has(image)) return;
    queued.add(image);
    queue.push(image);
  };
  const setInRange = (image, inRange) => {
    image.dataset.recapInRange = String(inRange);
    if (inRange) {
      showPreview(image);
      loadImage(image);
      return;
    }
    const queueIndex = queue.indexOf(image);
    if (queueIndex >= 0) queue.splice(queueIndex, 1);
    queued.delete(image);
    // Free a slot immediately when scrolling away from a slow screenshot.
    releaseDistantImage(image);
  };
  images.forEach((image) => {
    image.dataset.recapSource = image.getAttribute("src") || image.dataset.recapSrc;
    const figure = image.closest(".app-recap-shot");
    const retry = figure.querySelector(".app-recap-image-retry");
    const failed = () => {
      // Removing src intentionally releases distant decoded screenshots.
      if (!isCurrent() || !image.hasAttribute("src")) return;
      figure.classList.add("has-image-error");
      retry.hidden = false;
    };
    const loaded = () => {
      if (!isCurrent()) return;
      resetError(image);
      clearPreview(image);
    };
    const retryImage = () => {
      if (!isCurrent() || !image.dataset.recapSource || activeLoads.has(image)) return;
      const source = new URL(image.dataset.recapSource, document.baseURI);
      source.searchParams.set("retry", Date.now());
      image.dataset.recapSource = source.href;
      image.dataset.recapSrc = source.href;
      showPreview(image);
      loadImage(image);
      pump();
    };
    image.addEventListener("error", failed);
    image.addEventListener("load", loaded);
    retry.addEventListener("click", retryImage);
    imageCleanups.push(() => {
      image.removeEventListener("error", failed);
      image.removeEventListener("load", loaded);
      retry.removeEventListener("click", retryImage);
    });
    if (image.hasAttribute("src") && image.complete && !image.naturalWidth) failed();
  });
  const syncVisibleImages = () => {
    scrollFrame = 0;
    if (!isCurrent()) return;
    const bounds = strip.getBoundingClientRect();
    images.forEach((image, index) => {
      const rectangle = image.closest(".app-recap-shot").getBoundingClientRect();
      priorities.set(image, Math.max(bounds.left - rectangle.right, rectangle.left - bounds.right, 0));
      const inRange = bounds.right > bounds.left
        ? rectangle.right >= bounds.left - 240 && rectangle.left <= bounds.right + 240
        : index === 0;
      setInRange(image, inRange);
    });
    pump();
  };
  const onScroll = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(syncVisibleImages);
  };
  recapDetailCleanup = () => {
    stopped = true;
    queue.length = 0;
    queued.clear();
    observer?.disconnect();
    cancelAnimationFrame(scrollFrame);
    strip.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    imageCleanups.forEach((cleanup) => cleanup());
    images.forEach((image) => {
      activeLoads.get(image)?.();
      image.removeAttribute("src");
      clearPreview(image);
    });
  };
  // Start every visible screenshot immediately, sharing the same three slots.
  syncVisibleImages();
  if (typeof IntersectionObserver === "function") {
    observer = new IntersectionObserver(syncVisibleImages, { root: strip, rootMargin: "0px 240px", threshold: 0 });
    images.forEach((image) => observer.observe(image));
    recapDetailObserver = observer;
  }
  strip.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();
}

function updateDetailNav() {
  const hasPrevious = activeDetailIndex > 0;
  const hasNext = activeDetailIndex < detailItems.length - 1;
  detailPrevButton.disabled = !hasPrevious;
  detailNextButton.disabled = !hasNext;
  detailPrevButton.setAttribute("aria-disabled", String(!hasPrevious));
  detailNextButton.setAttribute("aria-disabled", String(!hasNext));
}

function createAuthorMarkup(item) {
  const authorName = escapeHtml(t(item.author || item.source || ""));
  const avatarUrl = item.appIcon || item.avatar || getXAvatarUrl(item.url);

  if (!avatarUrl) {
    return `
      <span class="detail-avatar is-fallback" aria-hidden="true">
        <span class="detail-avatar-dot"></span>
      </span>
      <span>${authorName}</span>
    `;
  }

  return `
    <span class="detail-avatar" aria-hidden="true">
      <img src="${escapeHtml(avatarUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />
      <span class="detail-avatar-dot"></span>
    </span>
    <span>${authorName}</span>
  `;
}

function bindAuthorAvatar(root) {
  const image = root.querySelector(".detail-avatar img");
  if (!image) return;

  image.addEventListener(
    "error",
    () => {
      image.closest(".detail-avatar")?.classList.add("is-fallback");
    },
    { once: true },
  );
}

function isAppRecapItem(item) {
  return item.section === "app-recap" || item.layout === "app-recap";
}

function normalizeMaterials(item) {
  if (!Array.isArray(item.materials)) return [];
  return item.materials
    .map((material) => {
      if (typeof material === "string") return { file: material };
      return material || {};
    })
    .filter((material) => material.file);
}

function getXAvatarUrl(url) {
  if (!url) return "";

  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, "");
    if (hostname !== "x.com" && hostname !== "twitter.com") return "";

    const handle = parsedUrl.pathname.split("/").filter(Boolean)[0];
    return handle ? `https://unavatar.io/x/${encodeURIComponent(handle)}` : "";
  } catch {
    return "";
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getDetailRows(item) {
  if (isAppRecapItem(item)) {
    return [
      ["产品", item.productName || item.title],
      ["年份", item.appRecapReports
        ? [...new Set(item.appRecapReports.map(getAppRecapYear))].join(" / ")
        : String(getAppRecapYear(item) || "")],
      ["类别", item.type || "其他"],
      ["页面", `${Number(item.imageCount || normalizeMaterials(item).length)}${english ? "" : " 张"}`],
    ];
  }
  if (item.details?.length) return item.details.map((row) => [row.label, row.value]);

  return [
    ["Source", item.source],
    ["Category", item.type],
    ["Style", normalizeList(item.tags).filter((tag) => tag !== "X" && tag !== "𝕏").map(t).join(", ")],
    ["Added", (english ? dateEn : dateZh).format(new Date(item.dateAdded))],
  ];
}

function getDetailLabel(label) {
  return english ? t(label) : DETAIL_LABELS[label] || label;
}

function getDetailValue(value) {
  return english ? t(value || "") : DETAIL_VALUE_LABELS[value] || value || "";
}

function getFilterLabel(filter) {
  return english ? t(filter) : FILTER_LABELS[filter] || filter;
}

function renderMasonry(filtered) {
  if (state.section === "app-recap") {
    renderAppRecapYearGroups(filtered);
    return;
  }
  gallery.className = "gallery is-masonry";
  const galleryMetrics = getGalleryMetrics();
  const columnCount = galleryMetrics.columnCount;
  const columns = Array.from({ length: columnCount }, () => ({ height: 0, cards: [] }));

  filtered.forEach((item, index) => {
    const target = columns.reduce((shortest, column) =>
      column.height < shortest.height ? column : shortest,
    );
    target.cards.push(createCard(item, index));
    target.height += getCardEstimate(item);
  });

  gallery.style.setProperty("--gallery-columns", columnCount);
  gallery.style.maxWidth = "";
  gallery.innerHTML = columns
    .map((column) => `<div class="gallery-column">${column.cards.join("")}</div>`)
    .join("");
  bindVideoFallbacks(gallery);
  bindImageFallbacks(gallery);
  bindGalleryMediaRatios(gallery);
  bindAppRecapImageRatios(gallery);
}

function renderAppRecapYearGroups(filtered) {
  const galleryMetrics = getGalleryMetrics();
  const yearGroups = new Map();
  filtered.forEach((item) => {
    const year = getAppRecapYear(item);
    if (!yearGroups.has(year)) yearGroups.set(year, []);
    yearGroups.get(year).push(item);
  });
  let priorityIndex = 0;
  gallery.className = "gallery is-masonry is-app-recap-years";
  gallery.style.maxWidth = "";
  gallery.innerHTML = Array.from(yearGroups, ([year, yearItems]) => {
    const columnCount = galleryMetrics.columnCount;
    const columns = Array.from({ length: columnCount }, () => ({ height: 0, cards: [] }));
    yearItems.forEach((item) => {
      const target = columns.reduce((shortest, column) => column.height < shortest.height ? column : shortest);
      target.cards.push(createCard(item, priorityIndex++));
      target.height += getCardEstimate(item);
    });
    return `
      <section class="app-recap-year-group" data-app-year="${year}" aria-label="${year} ${t("年度回顾")}">
        <div class="app-recap-year-heading"><h2>${year}</h2><span>${productCount(yearItems.length)}</span></div>
        <div class="app-recap-year-columns" style="--gallery-columns: ${columnCount}">
          ${columns.map((column) => `<div class="gallery-column">${column.cards.join("")}</div>`).join("")}
        </div>
      </section>
    `;
  }).join("");
  bindVideoFallbacks(gallery);
  bindImageFallbacks(gallery);
  bindGalleryMediaRatios(gallery);
  bindAppRecapImageRatios(gallery);
}

function renderUniformGrid(filtered) {
  gallery.className = "gallery is-uniform";
  const galleryMetrics = getGalleryMetrics();
  const columnCount = galleryMetrics.columnCount;
  gallery.style.setProperty("--gallery-columns", columnCount);
  gallery.style.maxWidth = "";
  gallery.innerHTML = filtered.map((item, index) => createCard(item, index)).join("");
  bindVideoFallbacks(gallery);
  bindImageFallbacks(gallery);
  bindGalleryMediaRatios(gallery);
  bindAppRecapImageRatios(gallery);
}

function renderSingleColumn(filtered) {
  gallery.className = "gallery is-single";
  gallery.style.setProperty("--gallery-columns", 1);
  gallery.style.maxWidth = filtered.length ? `${getGalleryMaxWidth(1, SINGLE_CARD_MAX_WIDTH)}px` : "";
  gallery.innerHTML = filtered.map((item, index) => createCard(item, index)).join("");
  bindVideoFallbacks(gallery);
  bindImageFallbacks(gallery);
  bindGalleryMediaRatios(gallery);
  bindAppRecapImageRatios(gallery);
}

function bindVideoFallbacks(root) {
  const playbackHandlers = new Map();
  const observer = root === gallery && "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const playback = playbackHandlers.get(entry.target);
          if (entry.isIntersecting) playback?.start();
          else playback?.stop();
        });
      })
    : null;
  if (root === gallery) galleryVideoObserver = observer;

  root.querySelectorAll("video[data-video-path]").forEach((video) => {
    const container = video.parentElement;
    const poster = container?.querySelector("img[data-media-image]");
    const fallback = container?.querySelector(".media-missing");
    let wantsPlayback = false;
    let disposed = false;
    let playPending = false;
    let posterWaited = false;
    let posterTimer = 0;
    let retryTimer = 0;
    let retryCount = 0;
    let needsReload = false;
    let failed = false;
    const allowed = () => !disposed && wantsPlayback && !document.hidden && (root !== gallery || !galleryPlaybackSuspended);
    const revealVideo = () => {
      if (!allowed() || failed || playPending) return;
      let playRequest;
      try {
        playRequest = video.play();
      } catch {
        video.dataset.playbackState = "blocked";
        return;
      }
      if (playRequest && typeof playRequest.then === "function") {
        playPending = true;
        playRequest
          .then(() => {
            if (allowed()) {
              container?.classList.add("is-video-playing");
              video.dataset.playbackState = "playing";
            }
            else video.pause();
          })
          .catch(() => {
            if (!disposed && allowed()) video.dataset.playbackState = "blocked";
          })
          .finally(() => { playPending = false; });
      }
    };
    const syncPlayback = () => {
      if (!allowed()) {
        video.pause();
        window.clearTimeout(posterTimer);
        posterTimer = 0;
        return;
      }
      if (failed) return;
      if (poster && (!poster.complete || !poster.getAttribute("src")) && !posterWaited) {
        if (!posterTimer) posterTimer = window.setTimeout(() => {
          posterTimer = 0;
          posterWaited = true;
          syncPlayback();
        }, 400);
        return;
      }
      if (needsReload) {
        needsReload = false;
        delete video.dataset.videoLoaded;
        video.hidden = false;
      }
      loadLazyVideo(video);
      revealVideo();
    };
    const startPlayback = () => {
      wantsPlayback = true;
      syncPlayback();
    };
    const stopPlayback = () => {
      wantsPlayback = false;
      syncPlayback();
    };
    const onPosterReady = () => {
      posterWaited = true;
      syncPlayback();
    };
    const onVideoError = () => {
      if (disposed) return;
      container?.classList.remove("is-video-playing");
      if (retryCount++ === 0) {
        needsReload = true;
        video.dataset.playbackState = "retrying";
        retryTimer = window.setTimeout(syncPlayback, 750);
      } else {
        failed = true;
        video.hidden = true;
        video.dataset.playbackState = "error";
        if ((!poster || poster.hidden) && fallback) fallback.hidden = false;
      }
    };
    const onPlaying = () => {
      if (allowed()) {
        container?.classList.add("is-video-playing");
        video.dataset.playbackState = "playing";
      } else video.pause();
    };
    poster?.addEventListener("load", onPosterReady);
    poster?.addEventListener("error", onPosterReady);
    video.addEventListener("error", onVideoError);
    video.addEventListener("canplay", revealVideo);
    video.addEventListener("loadeddata", revealVideo);
    video.addEventListener("playing", onPlaying);
    mediaPlaybackHandlers.set(video, { sync: syncPlayback });
    mediaCleanups.set(video, () => {
      disposed = true;
      window.clearTimeout(posterTimer);
      window.clearTimeout(retryTimer);
      poster?.removeEventListener("load", onPosterReady);
      poster?.removeEventListener("error", onPosterReady);
      video.removeEventListener("error", onVideoError);
      video.removeEventListener("canplay", revealVideo);
      video.removeEventListener("loadeddata", revealVideo);
      video.removeEventListener("playing", onPlaying);
      mediaPlaybackHandlers.delete(video);
    });

    if (observer) {
      playbackHandlers.set(video, { start: startPlayback, stop: stopPlayback });
      observer.observe(video);
    } else {
      startPlayback();
    }
  });
}

function refreshMediaPlayback() {
  mediaPlaybackHandlers.forEach((handler) => handler.sync());
}

function releaseVideoMedia(root) {
  root.querySelectorAll("video").forEach((video) => {
    mediaCleanups.get(video)?.();
    mediaCleanups.delete(video);
    video.pause();
    if (video.getAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
  });
}

function bindGalleryImageLoading() {
  const load = (image) => {
    image.src = image.dataset.mediaPath;
    delete image.dataset.mediaPath;
  };
  const images = gallery.querySelectorAll("img[data-media-path]");
  if (typeof IntersectionObserver !== "function") {
    images.forEach((image) => { image.loading = "lazy"; load(image); });
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || !entry.target.isConnected) return;
      load(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "120px 0px" });
  images.forEach((image) => observer.observe(image));
  galleryImageObserver = observer;
}

function bindImageFallbacks(root) {
  root.querySelectorAll("img[data-media-image]").forEach((image) => {
    const fallback = image.parentElement?.querySelector(".media-missing") || null;
    const showFallback = () => {
      if (!image.getAttribute("src")) return;
      image.hidden = true;
      if (fallback) fallback.hidden = false;
    };

    image.addEventListener("error", showFallback, { once: true });
    if (image.getAttribute("src") && image.complete && image.naturalWidth === 0) showFallback();
  });
}

function loadLazyVideo(video) {
  if (!video || video.dataset.videoLoaded === "true") return;

  const source = video.dataset.videoPath || video.getAttribute("src") || video.currentSrc;
  if (!source) return;

  video.dataset.videoLoaded = "true";
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  if (!video.getAttribute("src")) video.src = source;
  video.preload = "metadata";
  video.load();
}

function bindGalleryMediaRatios(root) {
  const applyRatio = (media) => {
    const frame = media.closest(".media-frame");
    const itemId = frame?.dataset.itemId;
    if (!frame || !itemId) return;

    const width = media.videoWidth || media.naturalWidth;
    const height = media.videoHeight || media.naturalHeight;
    if (!width || !height) return;

    const ratio = width / height;
    if (!Number.isFinite(ratio) || ratio <= 0) return;

    frame.style.setProperty("--card-aspect", `${width} / ${height}`);
    const item = items.find((candidate) => candidate.id === itemId);
    if (!item || Math.abs((item.mediaAspectRatio || 0) - ratio) < 0.01) return;

    item.mediaAspectRatio = ratio;
  };

  root.querySelectorAll(".media-frame img, .media-frame video").forEach((media) => {
    if (media.tagName === "VIDEO") {
      media.addEventListener("loadedmetadata", () => applyRatio(media), { once: true });
      if (media.readyState >= 1) applyRatio(media);
      return;
    }

    media.addEventListener("load", () => applyRatio(media), { once: true });
    if (media.complete) applyRatio(media);
  });
}

function bindAppRecapImageRatios(root) {
  const applyRatio = (image, targetSelector, property) => {
    const target = image.closest(targetSelector);
    if (!target) return;

    const setRatio = () => {
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      if (!width || !height) return;

      target.style.setProperty(property, `${width} / ${height}`);
    };

    image.addEventListener("load", setRatio, { once: true });
    if (image.complete) setRatio();
  };

  root
    .querySelectorAll(".app-recap-cover")
    .forEach((image) => applyRatio(image, ".media-frame", "--card-aspect"));
  root
    .querySelectorAll(".app-recap-shot-image")
    .forEach((image) => applyRatio(image, ".app-recap-shot", "--shot-aspect"));
}

function bindDetailPreviewRatio() {
  if (detailPreview.classList.contains("is-app-recap-preview")) {
    detailPreview.style.removeProperty("--detail-aspect");
    detailPreview.style.width = "100%";
    delete detailPreview.dataset.ratio;
    return;
  }

  const media = detailPreview.querySelector("video") || detailPreview.querySelector("img");

  detailPreview.style.removeProperty("--detail-aspect");
  detailPreview.style.removeProperty("width");
  delete detailPreview.dataset.ratio;

  if (!media) {
    updateDetailPreviewSize();
    return;
  }

  const applyRatio = () => {
    const width = media.videoWidth || media.naturalWidth;
    const height = media.videoHeight || media.naturalHeight;
    if (!width || !height) return;

    detailPreview.dataset.ratio = String(width / height);
    detailPreview.style.setProperty("--detail-aspect", `${width} / ${height}`);
    updateDetailPreviewSize();
  };

  if (media.tagName === "VIDEO") {
    media.addEventListener("loadedmetadata", applyRatio, { once: true });
    if (media.readyState >= 1) applyRatio();
  } else {
    media.addEventListener("load", applyRatio, { once: true });
    if (media.complete) applyRatio();
  }

  updateDetailPreviewSize();
}

function updateDetailPreviewSize() {
  if (detailViewer.hidden || !detailPreview.isConnected) return;
  if (detailPreview.classList.contains("is-app-recap-preview")) {
    detailPreview.style.width = "100%";
    return;
  }

  const stage = detailPreview.closest(".detail-stage");
  const stageRect = stage?.getBoundingClientRect();
  if (!stageRect?.width || !stageRect?.height) return;

  const stageStyle = window.getComputedStyle(stage);
  const horizontalPadding =
    Number.parseFloat(stageStyle.paddingLeft) + Number.parseFloat(stageStyle.paddingRight);
  const verticalPadding =
    Number.parseFloat(stageStyle.paddingTop) + Number.parseFloat(stageStyle.paddingBottom);
  const availableWidth = Math.max(220, stageRect.width - horizontalPadding);
  const availableHeight = Math.max(
    180,
    Math.min(window.innerHeight - DETAIL_PREVIEW_VERTICAL_GUTTER, stageRect.height - verticalPadding),
  );
  const ratio = Number(detailPreview.dataset.ratio) || 16 / 9;
  const minimumWidth = Math.min(220, availableWidth, availableHeight * ratio);
  const width = Math.min(DETAIL_PREVIEW_MAX_WIDTH, availableWidth, availableHeight * ratio);

  detailPreview.style.width = `${Math.max(minimumWidth, width)}px`;
}

function getGalleryMetrics() {
  const galleryConfig = getGalleryConfig();
  const container = gallery.parentElement;
  const width = container?.clientWidth || window.innerWidth;
  const targetCardWidth = galleryConfig.targetCardWidth || galleryConfig.maxCardWidth;
  const maxColumnsForWidth = Math.max(
    1,
    Math.floor((width + GALLERY_GAP) / (galleryConfig.minCardWidth + GALLERY_GAP)),
  );
  const preferredColumns = Math.max(
    1,
    Math.round((width + GALLERY_GAP) / (targetCardWidth + GALLERY_GAP)),
  );
  const maxColumns = galleryConfig.maxColumns || preferredColumns;
  const columnCount = Math.min(
    maxColumnsForWidth,
    maxColumns,
    Math.max(galleryConfig.defaultColumns, preferredColumns),
  );
  const cardWidth = (width - Math.max(columnCount - 1, 0) * GALLERY_GAP) / columnCount;

  return {
    columnCount,
    cardWidth,
    width,
  };
}

function getGalleryMaxWidth(columnCount, maxCardWidth = getGalleryConfig().maxCardWidth) {
  return columnCount * maxCardWidth + Math.max(columnCount - 1, 0) * GALLERY_GAP;
}

function getGalleryConfig() {
  if (state.section === "app-recap") {
    return {
      defaultColumns: APP_RECAP_COLUMNS,
      minCardWidth: APP_RECAP_MIN_CARD_WIDTH,
      maxCardWidth: APP_RECAP_MAX_CARD_WIDTH,
      targetCardWidth: APP_RECAP_TARGET_CARD_WIDTH,
      maxColumns: APP_RECAP_COLUMNS,
    };
  }

  return {
    defaultColumns: GALLERY_DEFAULT_COLUMNS,
    minCardWidth: GALLERY_MIN_CARD_WIDTH,
    maxCardWidth: GALLERY_MAX_CARD_WIDTH,
    targetCardWidth: GALLERY_TARGET_CARD_WIDTH,
    maxColumns: GALLERY_MAX_COLUMNS,
  };
}

function getCardEstimate(item) {
  if (isAppRecapItem(item)) return 2.18;
  if (item.mediaAspectRatio) return Math.max(0.32, Math.min(2.8, 1 / item.mediaAspectRatio));

  const sizeEstimate = {
    wide: 0.82,
    square: 1.06,
    tall: 1.42,
    portrait: 1.58,
    standard: 1.18,
  };

  return sizeEstimate[item.size] || sizeEstimate.standard;
}

function getCardAspectStyle(item) {
  const ratio = Number(item.mediaAspectRatio);
  if (!Number.isFinite(ratio) || ratio <= 0) return "";

  return ` style="--card-aspect: ${ratio};"`;
}

function createMotionCover(item) {
  if (item.motionCover === "hydrangea") {
    return `
      <div class="motion-cover motion-cover--hydrangea" aria-hidden="true">
        <span class="motion-orbit orbit-a"></span>
        <span class="motion-orbit orbit-b"></span>
        <span class="motion-orbit orbit-c"></span>
        <span class="motion-petal petal-a"></span>
        <span class="motion-petal petal-b"></span>
        <span class="motion-petal petal-c"></span>
        <span class="motion-petal petal-d"></span>
        <span class="motion-core"></span>
        <span class="motion-line line-a"></span>
        <span class="motion-line line-b"></span>
      </div>
    `;
  }

  return `
    <div class="motion-cover motion-cover--ampersand" aria-hidden="true">
      <span class="type-grid"></span>
      <span class="amp amp-back">&amp;</span>
      <span class="amp amp-front">&amp;</span>
      <span class="type-pill pill-in">In</span>
      <span class="type-pill pill-out">Out</span>
      <span class="type-line line-one"></span>
      <span class="type-line line-two"></span>
    </div>
  `;
}

function getRecentDate(sourceItems) {
  if (!sourceItems.length) return null;
  return sourceItems
    .map(getLatestUpdateAt)
    .filter(Boolean)
    .sort((a, b) => b - a)[0];
}

function formatUpdatedText(date) {
  const age = Date.now() - date.getTime();
  if (age >= 0 && age < DAY_MS) {
    const hours = Math.max(1, Math.floor(age / HOUR_MS));
    return english ? `Updated ${quantity(hours, "hour")} ago` : `最后更新于 ${hours} 小时前`;
  }

  return english ? `Updated ${dateEn.format(date)}` : `更新于 ${dateZh.format(date)}`;
}

function isNewItem(item) {
  return Boolean(getNewBadgeExpiry(item, Date.now()));
}

function getNewBadgeExpiry(item, now) {
  const updatedAt = getLatestUpdateAt(item)?.getTime();
  if (updatedAt == null || updatedAt > now) return 0;
  const expiresAt = updatedAt + NEW_WINDOW_MS + 1;
  return expiresAt > now ? expiresAt : 0;
}

function getLatestUpdateAt(item) {
  const dates = [item.updatedAt, item.createdAt, dateToCreatedAt(item.dateAdded)]
    .filter(Boolean).map((value) => new Date(value))
    .filter((date) => Number.isFinite(date.getTime()));
  return dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : null;
}

function createNewBadge(item) {
  return isNewItem(item) ? badgeMarkup() : "";
}

function badgeMarkup() {
  return english ? NEW_BADGE.replace("48 小时内更新", t("48 小时内更新")) : NEW_BADGE;
}

function setNewBadge(container, show) {
  const badge = container.querySelector(".new-badge");
  if (show && !badge) container.insertAdjacentHTML("beforeend", badgeMarkup());
  if (!show) badge?.remove();
}

function refreshNewBadges() {
  if (state.section === "motion") renderMotionGallery();
  const byId = new Map(visibleItems.map((item) => [item.id, item]));
  gallery.querySelectorAll("[data-detail-id]").forEach((trigger) => {
    const item = byId.get(trigger.dataset.detailId);
    const frame = trigger.closest(".media-frame");
    if (item && frame) setNewBadge(frame, isNewItem(item));
  });
  syncSectionBadges();
}

function syncSectionBadges() {
  clearTimeout(newBadgeRefreshTimer);
  const now = Date.now();
  const updatedSections = new Set();
  let nextExpiry = Infinity;
  for (const item of items) {
    const expiresAt = getNewBadgeExpiry(item, now);
    if (!expiresAt) continue;
    updatedSections.add(item.section);
    nextExpiry = Math.min(nextExpiry, expiresAt);
  }
  sectionNav.querySelectorAll(".section-link").forEach((button) => {
    setNewBadge(button.querySelector("span"), updatedSections.has(button.dataset.section));
  });
  if (Number.isFinite(nextExpiry)) {
    newBadgeRefreshTimer = window.setTimeout(refreshNewBadges, Math.max(1, nextExpiry - Date.now()));
  }
}

function getCreatedAt(item) {
  const value = item.createdAt || dateToCreatedAt(item.dateAdded);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateToCreatedAt(value) {
  if (!value) return "";
  if (String(value).includes("T")) return value;
  return `${value}T00:00:00.000Z`;
}

init().catch((error) => {
  console.error("Failed to load collection", error);
  gallery.innerHTML = `
    <section class="empty-state" aria-label="${t("暂无内容")}">
      <img
        class="empty-state-illustration"
        src="./assets/empty-state-coming-soon.png"
        alt="${t("稍等一下，Coming soon")}"
      />
    </section>
  `;
});
