import { CACHED_INSPIRATION_MEDIA } from "../_shared/inspiration-media.js";
import { getXVideoPath } from "../_shared/x-video.js";

const DEFAULT_SOURCES = [
  {
    section: "inspiration",
    repo: "zhanglaosan-bz7nq/gmzg15",
    slug: "wv0ye00q7degi1zp",
    docId: 275023108,
    sheetId: "dzc40vyctnvwkye53i06uxotu7kghrgh",
    reference: "https://www.yuque.com/zhanglaosan-bz7nq/gmzg15/wv0ye00q7degi1zp?singleDoc#",
    fieldAliases: {
      title: "fldm3trpgtb7qd1m3j906hnzelcvqa9u",
      source: "fldiq07o0rnkows4tyd4kqcdeiim1qwk",
      cover: "Gb11ybLphxlckRkI4KIgaSTrt4kWyOgU",
      author: "F5ZEINfq1eSwWZEFzTb65dKFAucSc9sg",
      description: "cbRBGUCqYpdvziz1lzIXgs0VeXpq7OHe",
      url: "bFcsEiXKLPKbvHp0SFzSa5m1mGOnzxpn",
      analysis: "cqqovK5ulOWVHs2G3gwCyHuif02YT4sf",
      tags: "iCLTPvcFIlQLSGUOgeODSiw5uS6lCcoG",
      video: "xgQMUuqdtNKpBGcqeG7wyeVf27ma0uTQ",
    },
    selectLabels: {
      nf4gL8: "𝕏｜推特",
      dqaQGX: "Awwwards",
    },
  },
  {
    section: "ux-bites",
    repo: "zhanglaosan-bz7nq/blot0b",
    slug: "gknnx9dn7fs4pa3p",
    reference: "https://www.yuque.com/zhanglaosan-bz7nq/blot0b/gknnx9dn7fs4pa3p?singleDoc#",
  },
];

const CACHE_SECONDS = 5 * 60;
const STALE_SECONDS = 60 * 60;
const CONTENT_SCHEMA_VERSION = "20261208-item-updated-at";
const YUQUE_API_BASE = "https://www.yuque.com/api/v2/repos";
const YUQUE_TABLE_API_BASE = "https://www.yuque.com/api/modules/table/doc";
const TABLE_RECORD_LIMIT = 5000;
const CACHED_INSPIRATION_VIDEO_IDS = new Set([
  "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39",
  "40", "41", "42", "43", "44", "45", "46", "47", "48", "49",
]);
const LOCAL_INSPIRATION_COVER_IDS = new Set([
  "01",
  "09",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  ...CACHED_INSPIRATION_VIDEO_IDS,
]);
const LOCAL_INSPIRATION_MEDIA = [
  {
    titleIncludes: "Pinckus：Motion Graphics",
    id: "pinckus-hydrangea",
    video: "./assets/pinckus-motion-graphics-hydrangea-x.mp4",
  },
  {
    titleIncludes: "Ampersand No.3",
    id: "ampersand-no3-in-out",
    video: "./assets/ampersand-no3-in-out-x.mp4",
  },
  {
    titleIncludes: "WebGL 轮盘式作品浏览动效",
    id: "bamojk-webgl-wheel-browse",
    video: "./assets/bamojk-webgl-wheel-browse.mp4",
  },
  {
    titleIncludes: "票券式品牌动效",
    id: "world-is-web-ticket-brand-motion",
    video: "./assets/world-is-web-ticket-brand-motion.mp4",
  },
  {
    titleIncludes: "把真实翻书质感带回数字阅读",
    id: "kelindi-ebook-page-turn",
    video: "./assets/kelindi-ebook-page-turn.mp4",
  },
  {
    titleIncludes: "金色票券动效",
    id: "world-is-web-golden-ticket-motion",
    video: "./assets/world-is-web-golden-ticket-motion.mp4",
  },
  {
    titleIncludes: "Figma 制作的拟物音乐播放器细节",
    id: "adityasur11-figma-music-player",
    cover: "./assets/adityasur11-figma-music-player.jpg",
  },
  {
    titleIncludes: "XR 展示型网站",
    video: "./assets/inspiration-video-cache/17-xr-showcase.mp4",
  },
  {
    titleIncludes: "触摸驱动的波浪卡片",
    video: "./assets/inspiration-video-cache/18-wave-card.mp4",
  },
  {
    titleIncludes: "可展开的 AI Thinking Panel",
    video: "./assets/inspiration-video-cache/19-ai-thinking-panel.mp4",
  },
  {
    titleIncludes: "AI Task App 输入状态切换",
    video: "./assets/inspiration-video-cache/20-ai-task-input.mp4",
  },
  {
    titleIncludes: "Codex 章节式代码审查界面",
    video: "./assets/inspiration-video-cache/21-codex-review.mp4",
  },
  {
    titleIncludes: "点击触发的全屏波纹反馈",
    video: "./assets/inspiration-video-cache/22-fullscreen-ripple.mp4",
  },
  {
    titleIncludes: "AI 图片生成的像素揭示动效",
    video: "./assets/inspiration-video-cache/23-ai-pixel-reveal.mp4",
  },
  {
    titleIncludes: "把文件丢进垃圾桶的删除交互",
    video: "./assets/inspiration-video-cache/24-trash-delete.mp4",
  },
  {
    titleIncludes: "乐高积木式 Dynamic Island",
    video: "./assets/inspiration-video-cache/25-lego-dynamic-island.mp4",
  },
  {
    titleIncludes: "书签收藏的文件盒动效",
    video: "./assets/inspiration-video-cache/26-bookmark-file-box.mp4",
  },
  {
    titleIncludes: "对着麦克风吹散种子的记录反馈",
    video: "./assets/inspiration-video-cache/27-microphone-seed-feedback.mp4",
  },
  {
    titleIncludes: "让 AI 回答像人的边想边写",
    video: "./assets/inspiration-video-cache/28-ai-answer-thinking-writing.mp4",
  },
  {
    titleIncludes: "3D Interactive Folder Animation",
    id: "3d",
    video: "./assets/uploads/1783406370925-03-3d-interactive-folder-Animation.mp4",
  },
];

export async function onRequest({ request, env, waitUntil }) {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, "no-store");

  const edgeCache = globalThis.caches?.default;
  const cacheKey = new Request(new URL(`/api/content?schema=${CONTENT_SCHEMA_VERSION}`, request.url).toString());
  if (edgeCache) {
    const cachedResponse = await edgeCache.match(cacheKey);
    if (cachedResponse) return cachedResponse;
  }

  const token = env.YUQUE_TOKEN || env.YUQUE_AUTH_TOKEN || "";
  const sources = readSources(env);
  const hasTableSource = sources.some((source) => source.sheetId || source.tableId);
  const mediaConfig = readMediaConfig(env);

  if (!sources.length || (!token && !hasTableSource)) {
    return json(
      {
        source: "yuque",
        items: [],
        sections: [],
        replaceSections: [],
        fetchedAt: new Date().toISOString(),
        warnings: [!sources.length ? "No Yuque CMS sources configured." : "YUQUE_TOKEN is not configured."],
      },
      200,
      "no-store",
    );
  }

  const results = await Promise.allSettled(
    sources.map(async (source, index) => {
      const doc = source.sheetId || source.tableId ? createTableDocStub(source) : await fetchYuqueDoc(source, token);
      const parsed = await parseYuqueDocument(source, doc, index, token);
      return {
        source,
        items: parsed.items,
        sections: parsed.sections,
        shouldReplace: parsed.ok,
        warning: parsed.warning,
      };
    }),
  );

  const items = [];
  const sections = [];
  const replaceSections = new Set();
  const warnings = [];

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      warnings.push(`${sources[index].section}: ${result.reason?.message || "Yuque fetch failed."}`);
      return;
    }

    items.push(...result.value.items);
    sections.push(...result.value.sections);
    if (result.value.shouldReplace) replaceSections.add(result.value.source.section);
    if (result.value.warning) warnings.push(result.value.warning);
  });

  const response = json(
    {
      source: "yuque",
      items: items.map((item) => rewriteItemMedia(item, mediaConfig)),
      sections,
      replaceSections: Array.from(replaceSections),
      fetchedAt: new Date().toISOString(),
      warnings,
    },
    200,
    `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${STALE_SECONDS}`,
  );

  if (edgeCache) {
    const cacheWrite = edgeCache.put(cacheKey, response.clone());
    if (typeof waitUntil === "function") waitUntil(cacheWrite);
    else await cacheWrite;
  }

  return response;
}

function readSources(env) {
  const raw = env.YUQUE_CMS_SOURCES || env.YUQUE_SOURCES;
  if (!raw) return DEFAULT_SOURCES;

  try {
    const parsed = JSON.parse(raw);
    const sourceList = Array.isArray(parsed) ? parsed : parsed.sources;
    return sourceList
      .map((source) => ({
        ...source,
        repo: source.repo || normalizeRepo(source.namespace, source.book || source.bookSlug),
        slug: source.slug || source.doc || source.docSlug,
      }))
      .filter((source) => source.section && source.repo && source.slug);
  } catch (error) {
    return DEFAULT_SOURCES;
  }
}

function readMediaConfig(env) {
  return {
    baseUrl: normalizeMediaBaseUrl(env.R2_PUBLIC_BASE_URL || env.MEDIA_BASE_URL || env.MEDIA_CDN_BASE_URL || ""),
    urlMap: parseMediaUrlMap(env.R2_MEDIA_URL_MAP || env.MEDIA_URL_MAP || ""),
  };
}

function normalizeMediaBaseUrl(value) {
  return typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
}

function parseMediaUrlMap(value) {
  if (!value) return new Map();

  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object") return new Map();
    return new Map(
      Object.entries(parsed).filter(
        ([source, target]) => typeof source === "string" && typeof target === "string" && target.trim(),
      ),
    );
  } catch {
    return new Map();
  }
}

function rewriteItemMedia(item, mediaConfig) {
  const next = { ...item };
  ["cover", "video", "avatar", "appIcon"].forEach((key) => {
    if (next[key]) next[key] = rewriteMediaUrl(next[key], mediaConfig);
  });

  if (Array.isArray(next.materials)) {
    next.materials = next.materials.map((material) => {
      if (typeof material === "string") return rewriteMediaUrl(material, mediaConfig);
      if (!material || typeof material !== "object") return material;
      return material.file ? { ...material, file: rewriteMediaUrl(material.file, mediaConfig) } : material;
    });
  }

  return next;
}

function rewriteMediaUrl(value, mediaConfig) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return value || "";

  const assetPath = normalizeLocalAssetPath(raw);
  const mapped = mediaConfig.urlMap.get(raw) || (assetPath ? mediaConfig.urlMap.get(assetPath) : "");
  if (mapped) return mapped;
  if (mediaConfig.baseUrl && assetPath) return `${mediaConfig.baseUrl}/${assetPath}`;

  return raw;
}

function normalizeLocalAssetPath(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw.startsWith("./assets/")) return raw.slice(2);
  if (raw.startsWith("/assets/")) return raw.slice(1);
  if (raw.startsWith("assets/")) return raw;
  return "";
}

function normalizeRepo(namespace, book) {
  return namespace && book ? `${namespace}/${book}` : "";
}

function createTableDocStub(source) {
  return {
    id: source.docId || source.tableDocId || "",
    type: source.docType || "Doc",
    title: source.title || source.slug || source.section,
    updated_at: source.updatedAt || source.createdAt || "",
    created_at: source.createdAt || "",
  };
}

async function fetchYuqueDoc(source, token) {
  const endpoint = `${YUQUE_API_BASE}/${source.repo}/docs/${source.slug}`;
  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Inspo.design CMS",
      "X-Auth-Token": token,
    },
  });

  const text = await response.text();
  let payload = {};

  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    const message = payload.message || payload.error || `Yuque returned ${response.status}`;
    throw new Error(message);
  }

  return payload.data || payload;
}

async function parseYuqueDocument(source, doc, sourceIndex, token) {
  const body = getDocBody(doc);
  const docTitle = doc.title || source.title || source.slug;
  const docUpdatedAt = doc.updated_at || doc.updatedAt || doc.published_at || doc.created_at;
  const reference = source.reference || `https://www.yuque.com/${source.repo}/${source.slug}`;
  const isStructuredEmbed = isYuqueStructuredEmbed(body);
  let tableWarning = "";

  if (source.sheetId || source.tableId) {
    try {
      const tableItems = await fetchYuqueTableItems(source, doc, token, reference, sourceIndex);
      if (tableItems.length) {
        return {
          ok: false,
          items: tableItems,
          sections: [],
          warning: "",
        };
      }
    } catch (error) {
      tableWarning = `${source.section}: 语雀表格读取失败，已保留本地内容。${error.message || ""}`;
    }
  }

  const jsonPayload = parseJsonPayload(body);
  if (jsonPayload) {
    return {
      ok: true,
      items: normalizeJsonItems(jsonPayload.items || jsonPayload, source, doc, reference),
      sections: normalizeJsonSections(jsonPayload.sections),
    };
  }

  const markdown = htmlToMarkdownish(body);
  const blocks = splitIntoBlocks(markdown, docTitle);
  const parsedItems = blocks
    .map((block, index) =>
      normalizeBlockItem(block, {
        source,
        sourceIndex,
        itemIndex: index,
        doc,
        docUpdatedAt,
        reference,
      }),
    )
    .filter(Boolean);

  const fallbackItems = parsedItems.length
    ? []
    : extractMediaUrls(markdown).map((url, index) =>
        normalizeJsonItem(
          {
            title: `${docTitle} ${index + 1}`,
            cover: isVideoUrl(url) ? "" : url,
            video: isVideoUrl(url) ? url : "",
            url: reference,
            dateAdded: dateOnly(docUpdatedAt),
          },
          source,
          doc,
          reference,
          index,
        ),
      );

  const items = parsedItems.length ? parsedItems : fallbackItems;
  const shouldReplace = items.length > 0 && !isStructuredEmbed && !isWeakDocumentSummary(items, docTitle);

  return {
    ok: shouldReplace,
    items: shouldReplace ? items : [],
    sections: [],
    warning: shouldReplace
      ? ""
      : tableWarning ||
        `${source.section}: 语雀文档是画册表格/嵌入卡片结构，暂未替换本地内容。建议在文档里添加 JSON 内容块作为正式 CMS 数据源。`,
  };
}

async function fetchYuqueTableItems(source, doc, token, reference, sourceIndex) {
  const docId = source.docId || source.tableDocId || doc.id;
  const sheetId = source.sheetId || source.tableId;
  if (!docId || !sheetId) return [];

  const endpoint = new URL(`${YUQUE_TABLE_API_BASE}/TableRecordController/show`);
  endpoint.searchParams.set("docId", docId);
  endpoint.searchParams.set("docType", source.docType || doc.type || "Doc");
  endpoint.searchParams.set("limit", source.limit || TABLE_RECORD_LIMIT);
  endpoint.searchParams.set("offset", "0");
  endpoint.searchParams.set("sheetId", sheetId);

  const headers = {
    Accept: "application/json",
    "User-Agent": "Inspo.design CMS",
  };
  if (token) headers["X-Auth-Token"] = token;

  const response = await fetch(endpoint.toString(), { headers });
  const text = await response.text();
  let payload = {};

  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    const message = payload.message || payload.error || `Yuque table returned ${response.status}`;
    throw new Error(message);
  }

  const records = Array.isArray(payload.records)
    ? payload.records
    : Array.isArray(payload.data?.records)
      ? payload.data.records
      : [];

  return records
    .map((record, index) =>
      normalizeYuqueTableRecord(record, {
        source,
        doc,
        reference,
        sourceIndex,
        itemIndex: index,
      }),
    )
    .filter(Boolean);
}

function normalizeYuqueTableRecord(record, context) {
  const data = parseRecordData(record.data);
  const fieldAliases = context.source.fieldAliases || {};
  const field = (name) => readTableField(data, fieldAliases[name]);
  const title = cleanText(field("title") || findTableString(data, (value) => /^\d{1,2}\s*[｜|]/.test(value)));
  if (!title) return null;

  const sourceText = normalizeTableSource(field("source"), context.source);
  const author = normalizeAuthor(field("author") || findTableString(data, (value) => /^作者[:：]/.test(value)));
  const link = normalizeTableLink(field("url")) || context.reference;
  const coverAsset = firstTableAttachment(field("cover"), "image");
  const videoAsset = firstTableAttachment(field("video"), "video");
  const blockedVideoAsset = videoAsset && isPrivateYuqueAttachmentUrl(videoAsset.file);
  const playableVideoAsset = blockedVideoAsset ? null : videoAsset;
  const tagValue = field("tags") || "";
  const tags = normalizeTags(tagValue, "", sourceText, link);
  const mediaOverride = findLocalMediaOverride(title, context.source.section);
  const description = cleanText(field("description"));
  const analysis = compactParagraphs([field("analysis")].filter(Boolean));
  const type = inferTypeFromTableTags(tags, sourceText);
  const cover = mediaOverride.cover || proxiedYuqueImageUrl(coverAsset?.file || "");
  const video = mediaOverride.video || (blockedVideoAsset ? getXVideoPath(link) : "") || playableVideoAsset?.file || "";
  const mediaAspectRatio =
    getAttachmentAspectRatio(playableVideoAsset) ||
    getAttachmentAspectRatio(videoAsset) ||
    getAttachmentAspectRatio(coverAsset);

  return cleanupItem({
    id: mediaOverride.id || slugify(`${context.source.section}-${title}`),
    section: context.source.section,
    title,
    description: description || analysis.split(/\n{2,}/)[0]?.slice(0, 120) || "",
    longDescription: compactParagraphs([description, analysis].filter(Boolean)),
    author,
    avatar: "",
    source: sourceText,
    type,
    tags,
    cover,
    video,
    url: link,
    dateAdded: dateOnly(record.created_at || data.createdAt || context.doc.updated_at || context.doc.created_at),
    createdAt: record.created_at || data.createdAt || "",
    updatedAt: record.updated_at || record.updatedAt || field("updatedAt") || readItemUpdatedAt(data),
    details: buildDetailRows(sourceText, type),
    materials: normalizeTableMaterials(field("cover"), field("video")),
    mediaStatus: blockedVideoAsset && !video ? "pending-media" : "",
    mediaAspectRatio,
    size: inferTableSize(coverAsset, videoAsset, context.source.section),
    reference: context.reference,
  });
}

function isYuqueStructuredEmbed(body) {
  const text = String(body || "");
  return (
    text.includes('"format":"laketable"') ||
    text.includes('"larkJson":true') ||
    text.includes("此处为语雀卡片")
  );
}

function isWeakDocumentSummary(items, docTitle) {
  if (items.length !== 1) return false;
  const [item] = items;
  const sameAsDoc = cleanText(item.title) === cleanText(docTitle);
  const hasMedia = Boolean(item.cover || item.video || normalizeMaterialsValue(item.materials).length);
  const hasSpecificFields = Boolean(item.author || item.type || normalizeTags(item.tags).length || item.details?.length);
  return sameAsDoc && (!hasMedia || !hasSpecificFields);
}

function getDocBody(doc) {
  return [
    doc.body,
    doc.body_markdown,
    doc.body_md,
    doc.markdown,
    doc.body_html,
    doc.html,
    doc.raw,
  ].find((value) => typeof value === "string" && value.trim()) || "";
}

function parseJsonPayload(body) {
  const candidates = [];
  const trimmed = stripHtml(body).trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) candidates.push(trimmed);

  for (const match of body.matchAll(/```(?:json|cms|inspo)?\s*([\s\S]*?)```/gi)) {
    candidates.push(match[1].trim());
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed) || parsed.items || parsed.sections) return parsed;
    } catch {
      // Ignore non-JSON code blocks.
    }
  }

  return null;
}

function normalizeJsonItems(items, source, doc, reference) {
  const sourceItems = Array.isArray(items) ? items : [];
  return sourceItems
    .map((item, index) => normalizeJsonItem(item, source, doc, reference, index))
    .filter(Boolean);
}

function normalizeJsonSections(sections) {
  if (!Array.isArray(sections)) return [];
  return sections.filter((section) => section?.id);
}

function normalizeJsonItem(item, source, doc, reference, index = 0) {
  if (!item || typeof item !== "object") return null;

  const title = pick(item, ["title", "name", "标题", "名称"]) || `${doc.title || source.section} ${index + 1}`;
  const section = pick(item, ["section", "tab", "分区", "栏目"]) || source.section;
  const sourceText = normalizeSource(pick(item, ["source", "来源"]) || "");
  const url = pick(item, ["url", "link", "href", "原文", "链接", "地址"]) || reference;
  const type = pick(item, ["type", "category", "分类", "类别", "类型"]) || "";
  const cover = pick(item, ["cover", "image", "poster", "封面", "图片"]) || "";
  const video = pick(item, ["video", "movie", "视频", "动图"]) || "";
  const materials = normalizeMaterialsValue(
    pick(item, ["materials", "assets", "shots", "screenshots", "内容素材", "素材", "截图"]),
  );

  return cleanupItem({
    id: pick(item, ["id", "slug", "唯一ID"]) || slugify(`${section}-${title}-${index}`),
    section,
    title,
    description: pick(item, ["description", "summary", "短描述", "摘要", "描述"]) || "",
    longDescription: pick(item, ["longDescription", "detail", "detailsText", "详情描述", "正文", "详情"]) || "",
    author: pick(item, ["author", "creator", "作者"]) || "",
    avatar: pick(item, ["avatar", "authorAvatar", "作者头像", "头像"]) || "",
    source: sourceText,
    type,
    tags: normalizeTags(pick(item, ["tags", "labels", "标签", "tag"]), type, sourceText, url),
    cover,
    video,
    url,
    dateAdded: dateOnly(pick(item, ["dateAdded", "createdAt", "添加日期", "上传时间"]) || doc.updated_at || doc.created_at),
    createdAt: pick(item, ["createdAt", "uploadedAt", "上传时间"]) || "",
    updatedAt: readItemUpdatedAt(item),
    details: normalizeDetailsValue(item.details || item.detailRows || item.详情字段, item, sourceText, type),
    materials,
    size: pick(item, ["size", "ratio", "卡片比例", "尺寸"]) || "",
    layout: pick(item, ["layout", "布局"]) || "",
    appIcon: pick(item, ["appIcon", "icon", "App图标", "App 图标", "图标"]) || "",
    imageCount: numberOrEmpty(pick(item, ["imageCount", "count", "张数", "图片数"])),
    appYear: numberOrEmpty(pick(item, ["appYear", "year", "年份", "年度"])),
    reference,
  });
}

function normalizeBlockItem(block, context) {
  const fields = extractKeyValues(block.text);
  const media = extractMediaUrls(block.raw);
  const title = fields.title || block.title;
  const firstVideo = fields.video || media.find(isVideoUrl) || "";
  const firstImage = fields.cover || media.find((url) => !isVideoUrl(url)) || "";
  const materials = fields.materials.length
    ? fields.materials
    : media.slice(firstVideo || firstImage ? 1 : 0).map((file) => ({ file }));

  if (!title && !firstVideo && !firstImage) return null;

  return cleanupItem({
    id: fields.id || slugify(`${context.source.section}-${title || context.doc.title}-${context.itemIndex}`),
    section: fields.section || context.source.section,
    title: title || `${context.doc.title || context.source.section} ${context.itemIndex + 1}`,
    description: fields.description || "",
    longDescription: fields.longDescription || block.description,
    author: fields.author || "",
    avatar: fields.avatar || "",
    source: normalizeSource(fields.source || ""),
    type: fields.type || "",
    tags: normalizeTags(fields.tags, fields.type, fields.source, fields.url),
    cover: firstImage,
    video: firstVideo,
    url: fields.url || context.reference,
    dateAdded: fields.dateAdded || dateOnly(context.docUpdatedAt || new Date().toISOString()),
    createdAt: fields.createdAt || "",
    updatedAt: fields.updatedAt || "",
    details: fields.details.length ? fields.details : buildDetailRows(fields.source, fields.type, fields.extraDetails),
    materials,
    size: fields.size || inferSize(firstImage, firstVideo, fields.section || context.source.section),
    layout: fields.layout || "",
    appIcon: fields.appIcon || "",
    imageCount: fields.imageCount || (materials.length ? materials.length : ""),
    reference: context.reference,
  });
}

function splitIntoBlocks(markdown, fallbackTitle) {
  const lines = markdown.split(/\r?\n/);
  const blocks = [];
  let current = null;

  lines.forEach((line) => {
    const heading = line.match(/^\s{0,3}#{1,3}\s+(.+?)\s*$/);
    if (heading) {
      if (current) blocks.push(current);
      current = { title: cleanText(heading[1]), raw: "", text: "" };
      return;
    }

    if (!current) current = { title: fallbackTitle, raw: "", text: "" };
    current.raw += `${line}\n`;
    current.text += `${stripMarkdown(line)}\n`;
  });

  if (current) blocks.push(current);
  return blocks.filter((block) => block.raw.trim() || block.title);
}

function extractKeyValues(text) {
  const fields = {
    extraDetails: [],
    details: [],
    materials: [],
    tags: [],
  };
  const descriptionLines = [];
  let captureLongDescription = false;

  text.split(/\r?\n/).forEach((line) => {
    const cleanLine = cleanText(line.replace(/^[-*]\s+/, ""));
    if (!cleanLine) {
      if (descriptionLines.length) descriptionLines.push("");
      return;
    }

    const pair = cleanLine.match(/^([^:：]{1,24})[:：]\s*(.+)$/);
    if (!pair) {
      if (captureLongDescription || !looksLikeMedia(cleanLine)) descriptionLines.push(cleanLine);
      return;
    }

    const key = pair[1].trim();
    const value = pair[2].trim();
    const normalizedKey = normalizeKey(key);

    if (normalizedKey === "longDescription") {
      captureLongDescription = true;
      if (value) descriptionLines.push(value);
      return;
    }

    captureLongDescription = false;

    if (normalizedKey.startsWith("detail:")) {
      fields.extraDetails.push({ label: normalizedKey.replace("detail:", ""), value });
      return;
    }

    if (normalizedKey === "materials") {
      fields.materials.push(...normalizeMaterialsValue(value));
      return;
    }

    if (normalizedKey === "tags") {
      fields.tags.push(...normalizeTags(value));
      return;
    }

    if (normalizedKey === "details") {
      fields.details.push(...parseInlineDetails(value));
      return;
    }

    if (normalizedKey) {
      fields[normalizedKey] = value;
      return;
    }

    descriptionLines.push(cleanLine);
  });

  fields.longDescription = fields.longDescription || compactParagraphs(descriptionLines);
  if (!fields.description && fields.longDescription) {
    fields.description = fields.longDescription.split(/\n{2,}/)[0].slice(0, 120);
  }

  fields.details.push(...buildDetailRows(fields.source, fields.type, fields.extraDetails));
  return fields;
}

function normalizeKey(key) {
  const map = {
    id: "id",
    slug: "id",
    title: "title",
    name: "title",
    section: "section",
    tab: "section",
    author: "author",
    avatar: "avatar",
    source: "source",
    url: "url",
    link: "url",
    href: "url",
    type: "type",
    category: "type",
    cover: "cover",
    image: "cover",
    poster: "cover",
    video: "video",
    movie: "video",
    materials: "materials",
    assets: "materials",
    tags: "tags",
    labels: "tags",
    description: "description",
    summary: "description",
    detail: "longDescription",
    details: "details",
    createdat: "createdAt",
    uploadedat: "createdAt",
    updatedat: "updatedAt",
    updated_at: "updatedAt",
    modifiedat: "updatedAt",
    modified_at: "updatedAt",
    dateadded: "dateAdded",
    size: "size",
    ratio: "size",
    layout: "layout",
    appicon: "appIcon",
    icon: "appIcon",
    imagecount: "imageCount",
    count: "imageCount",
    标题: "title",
    名称: "title",
    分区: "section",
    栏目: "section",
    作者: "author",
    头像: "avatar",
    作者头像: "avatar",
    来源: "source",
    原文: "url",
    链接: "url",
    地址: "url",
    分类: "type",
    类别: "type",
    类型: "type",
    封面: "cover",
    图片: "cover",
    视频: "video",
    动图: "video",
    素材: "materials",
    内容素材: "materials",
    标签: "tags",
    短描述: "description",
    摘要: "description",
    描述: "description",
    详情: "longDescription",
    正文: "longDescription",
    详情描述: "longDescription",
    添加日期: "dateAdded",
    收录时间: "dateAdded",
    上传时间: "createdAt",
    更新时间: "updatedAt",
    更新日期: "updatedAt",
    最后更新时间: "updatedAt",
    修改时间: "updatedAt",
    最后修改时间: "updatedAt",
    尺寸: "size",
    卡片比例: "size",
    布局: "layout",
    图标: "appIcon",
    "app图标": "appIcon",
    "app 图标": "appIcon",
    张数: "imageCount",
    图片数: "imageCount",
    风格: "detail:Style",
    色彩: "detail:Color",
    颜色: "detail:Color",
    交互: "detail:Interaction",
    年份: "detail:年份",
  };

  const normalized = key.toLowerCase().replace(/\s+/g, "");
  return map[key] || map[normalized] || "";
}

function buildDetailRows(source, type, extraDetails = []) {
  const rows = [];
  if (source) rows.push({ label: "Source", value: normalizeSource(source).split("/")[0].trim() });
  if (type) rows.push({ label: "Category", value: type });
  rows.push(...extraDetails);
  return rows;
}

function normalizeDetailsValue(value, item, source, type) {
  const details = [];

  if (Array.isArray(value)) {
    value.forEach((row) => {
      if (Array.isArray(row)) details.push({ label: row[0], value: row[1] });
      else if (row?.label || row?.name) details.push({ label: row.label || row.name, value: row.value || row.text || "" });
    });
  } else if (typeof value === "string") {
    details.push(...parseInlineDetails(value));
  }

  if (!details.length) details.push(...buildDetailRows(source, type));
  return details;
}

function parseRecordData(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function readTableField(data, fieldId) {
  if (!fieldId) return "";
  const cell = data?.[fieldId];
  if (cell && typeof cell === "object" && "value" in cell) return cell.value;
  return cell || "";
}

function readItemUpdatedAt(item) {
  // Only item/row metadata is eligible; a document edit must not renew every card.
  for (const key of ["updatedAt", "updated_at", "modifiedAt", "modified_at", "更新时间", "更新日期", "最后更新时间", "修改时间", "最后修改时间"]) {
    const value = readTableField(item, key);
    if ((typeof value === "string" && value.trim()) || (typeof value === "number" && Number.isFinite(value))) {
      return value;
    }
  }
  return "";
}

function findTableString(data, predicate) {
  for (const value of Object.values(data || {})) {
    const cellValue = value && typeof value === "object" && "value" in value ? value.value : value;
    if (typeof cellValue !== "string") continue;
    const cleanValue = cleanText(cellValue);
    if (predicate(cleanValue)) return cleanValue;
  }
  return "";
}

function normalizeTableSource(value, source) {
  const raw = typeof value === "string" ? value : value?.name || value?.text || "";
  const label = source.selectLabels?.[raw] || raw;
  const normalized = normalizeSource(label.replace("｜推特", "").replace("| 推特", ""));
  if (normalized) return normalized;
  return "";
}

function normalizeAuthor(value) {
  return cleanText(value).replace(/^作者[:：]\s*/, "");
}

function normalizeTableLink(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") return value.src || value.url || value.href || value.name || "";
  return "";
}

function normalizeTableMaterials(...values) {
  return values
    .flatMap((value) => tableAttachments(value))
    .map((attachment) => ({
      file: attachment.file || attachment.src || attachment.url || "",
      width: attachment.width || "",
      height: attachment.height || "",
    }))
    .filter((attachment) => attachment.file);
}

function firstTableAttachment(value, kind = "") {
  return tableAttachments(value).find((attachment) => {
    if (!kind) return true;
    return kind === "video" ? isVideoUrl(attachment.file) : !isVideoUrl(attachment.file);
  });
}

function tableAttachments(value) {
  const list = Array.isArray(value) ? value : value?.value && Array.isArray(value.value) ? value.value : [];
  return list
    .map((attachment) => ({
      file: attachment?.src || attachment?.url || attachment?.file || "",
      width: attachment?.width || "",
      height: attachment?.height || "",
      name: attachment?.name || "",
    }))
    .filter((attachment) => attachment.file);
}

function findLocalMediaOverride(title, section) {
  if (section !== "inspiration") return {};
  const coverId = title.match(/^(\d+)[｜|]/)?.[1]?.padStart(2, "0") || "";
  if (CACHED_INSPIRATION_MEDIA[coverId]) {
    const legacy = LOCAL_INSPIRATION_MEDIA.find((item) => title.includes(item.titleIncludes)) || {};
    return { ...legacy, ...CACHED_INSPIRATION_MEDIA[coverId] };
  }
  const media = CACHED_INSPIRATION_VIDEO_IDS.has(coverId)
    ? { video: `./assets/inspiration-video-cache/${coverId}-x-preview.mp4` }
    : LOCAL_INSPIRATION_MEDIA.find((item) => title.includes(item.titleIncludes)) || {};
  if (!LOCAL_INSPIRATION_COVER_IDS.has(coverId)) return media;
  return { ...media, cover: `./assets/inspiration-cover-cache/${coverId}.png` };
}

function inferTypeFromTableTags(tags, sourceText) {
  const priority = [
    "Motion",
    "Typography",
    "Brand",
    "WebGL",
    "3D",
    "Graphic",
    "Experiment",
    "界面",
    "微交互",
    "交互模式",
    "网站视觉",
    "网页动效",
  ];
  return tags.find((tag) => priority.includes(tag)) || (normalizeSource(sourceText).startsWith("Awwwards") ? "WebGL" : "");
}

function inferTableSize(coverAsset, videoAsset, section) {
  if (section === "ux-bites") return "tall";
  const mediaAsset =
    (videoAsset?.width && videoAsset?.height ? videoAsset : null) ||
    (coverAsset?.width && coverAsset?.height ? coverAsset : null) ||
    videoAsset ||
    coverAsset;
  if (!mediaAsset?.width || !mediaAsset?.height) return videoAsset ? "wide" : "standard";
  const ratio = Number(mediaAsset.width) / Number(mediaAsset.height);
  if (ratio > 1.45) return "wide";
  if (ratio < 0.78) return "tall";
  return "standard";
}

function getAttachmentAspectRatio(asset) {
  const width = Number(asset?.width);
  const height = Number(asset?.height);
  if (!width || !height) return "";

  const ratio = width / height;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : "";
}

function parseInlineDetails(value) {
  return String(value)
    .split(/[;；]\s*/)
    .map((part) => part.match(/^([^:：=]+)[:：=]\s*(.+)$/))
    .filter(Boolean)
    .map((match) => ({ label: cleanText(match[1]), value: cleanText(match[2]) }));
}

function normalizeMaterialsValue(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((material) => {
        if (typeof material === "string") return { file: material };
        return material?.file || material?.url ? { ...material, file: material.file || material.url } : null;
      })
      .filter(Boolean);
  }

  return String(value)
    .split(/[\n,，]\s*/)
    .map((file) => cleanText(file))
    .filter(Boolean)
    .map((file) => ({ file }));
}

function normalizeTags(value, type = "", source = "", url = "") {
  const tags = [];
  const append = (tag) => {
    const cleanTag = cleanText(tag);
    if (cleanTag && !tags.includes(cleanTag)) tags.push(cleanTag);
  };

  if (Array.isArray(value)) value.forEach(append);
  else if (typeof value === "string") value.split(/[,，、/\s]+/).forEach(append);

  if (type) append(type);
  if (normalizeSource(source).startsWith("𝕏") || isXUrl(url)) append("𝕏");
  return tags;
}

function cleanupItem(item) {
  const next = { ...item };
  next.source = normalizeSource(next.source);
  next.tags = normalizeTags(next.tags, next.type, next.source, next.url);
  next.details = (next.details || []).map((row) => ({
    label: row.label || row.name || "",
    value: normalizeSource(row.value || ""),
  }));
  next.dateAdded = dateOnly(next.dateAdded || new Date().toISOString());

  if (!next.cover && !next.video && next.materials?.length) {
    const firstPublicMedia =
      next.materials.find((material) => !isPrivateYuqueAttachmentUrl(material.file))?.file || "";
    if (isVideoUrl(firstPublicMedia)) next.video = firstPublicMedia;
    else next.cover = proxiedYuqueImageUrl(firstPublicMedia);
  }

  if (next.section === "ux-bites") {
    next.source = next.source || "流浪笔记";
    next.size = next.size || "tall";
  }

  if (next.section === "app-recap") {
    next.layout = "app-recap";
    next.size = "portrait";
  }

  return next;
}

function pick(object, keys) {
  for (const key of keys) {
    const value = object?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function extractMediaUrls(text) {
  const urls = new Set();
  const patterns = [
    /!\[[^\]]*]\(([^)]+)\)/g,
    /<img[^>]+src=["']([^"']+)["']/gi,
    /<video[^>]+src=["']([^"']+)["']/gi,
    /<source[^>]+src=["']([^"']+)["']/gi,
    /(https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|gif|mp4|mov)(?:\?[^\s"'<>]*)?)/gi,
  ];

  patterns.forEach((pattern) => {
    for (const match of text.matchAll(pattern)) urls.add(decodeHtml(match[1]).trim());
  });

  return Array.from(urls);
}

function htmlToMarkdownish(value) {
  return decodeHtml(String(value || ""))
    .replace(/<h([1-3])[^>]*>/gi, (_, level) => `\n${"#".repeat(Number(level))} `)
    .replace(/<\/h[1-3]>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\u00a0/g, " ");
}

function stripHtml(value) {
  return decodeHtml(String(value || "").replace(/<[^>]+>/g, ""));
}

function stripMarkdown(value) {
  return decodeHtml(String(value || ""))
    .replace(/!\[[^\]]*]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)]\([^)]+\)/g, "$1")
    .replace(/[`*_>#]/g, "");
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function cleanText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function compactParagraphs(lines) {
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function looksLikeMedia(value) {
  return /\.(png|jpe?g|webp|gif|mp4|mov)(\?|$)/i.test(value);
}

function isVideoUrl(value) {
  return /\.(mp4|mov|webm)(\?|$)/i.test(String(value || ""));
}

function isPrivateYuqueAttachmentUrl(value) {
  return /^https:\/\/(?:www\.)?yuque\.com\/attachments\/yuque\//i.test(String(value || ""));
}

function proxiedYuqueImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value));
    if (
      url.protocol === "https:" &&
      url.hostname === "cdn.nlark.com" &&
      url.pathname.startsWith("/yuque/") &&
      /\.(png|jpe?g|webp|gif)$/i.test(url.pathname)
    ) {
      return `/api/media?url=${encodeURIComponent(url.toString())}`;
    }
  } catch {
    return value;
  }
  return value;
}

function isXUrl(value) {
  try {
    const hostname = new URL(value).hostname.replace(/^www\./, "");
    return hostname === "x.com" || hostname === "twitter.com";
  } catch {
    return false;
  }
}

function normalizeSource(value) {
  return cleanText(value)
    .replace(/^X(?=\s|\/|$)/, "𝕏")
    .replace(/^Twitter(?=\s|\/|$)/i, "𝕏");
}

function inferSize(cover, video, section) {
  if (section === "ux-bites") return "tall";
  if (video) return "wide";
  if (cover) return "standard";
  return "standard";
}

function dateOnly(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  const match = String(value).match(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/);
  return match ? match[0].replaceAll("/", "-") : new Date().toISOString().slice(0, 10);
}

function numberOrEmpty(value) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : "";
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function json(payload, status = 200, cacheControl = "no-store") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": cacheControl,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function optionsResponse() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
