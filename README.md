# Inspo.design

A lightweight static collection site for design inspiration and UX notes.

## Motion

The Motion tab is available at `?tab=motion`. Its starter collection is in
`data/motion.js`. The gallery loads `motion.js` when the tab is opened.
The two local HTML files in `motion/` each include their styles and script
and run independently. Share a preview and its source using
`?tab=motion&component=password-strength` or `?tab=motion&component=checkbox-list`.

Copy code copies that complete HTML file. Codex copies an integration prompt
with the same source. Neither action sends visitor input to a service.
Automatic demonstrations pause off screen and stop on manual interaction.
Keyboard controls, reduced motion and Chinese/English text are included.

The [Codex logo](https://openai.com/brand/) belongs to OpenAI. The button uses
the original black SVG from the Codex product logo package.

## Language

The gallery starts in Chinese. The sidebar switch saves the visitor’s choice
under `inspo-language` when browser storage is available. English mode and
Latin-letter searches load the same versioned `data/en.json` dictionary.
The original item IDs, source text, app groupings and media stay intact.

For new or edited Yuque content, add the original wording and its English
translation to `data/en.json` and bump the English data URL in `index.html`.
Untranslated entries continue to display their original text. Run
`node scripts/test-language.mjs` to check the bundled collection and UI.

## Preview delivery and cache checks

Inspo gallery videos use hashed, silent H.264 previews from
`assets/inspiration-previews/`; the detail viewer keeps the original videos.
The preview builder preserves the full presentation duration, moves MP4
metadata ahead of the video payload, optimizes covers, and emits matching
browser/server manifests. Existing content cached in a browser is remapped to
the same assets. Visible videos play automatically, pause outside the viewport
or behind a detail dialog, and resume without seeking back to zero.

New public X sources without a local mirror use `/api/video` as a same-origin
fallback instead of a private Yuque attachment. The endpoint only accepts X
post IDs, validates the upstream video host, caches metadata for an hour and
preserves byte-range responses. Images and versioned App Recap detail lists use
long browser caching; fresh Yuque metadata is reused for one minute.

To refresh the local inspiration media, save a current `/api/content` response,
mirror its source videos, then run:

```bash
python3 scripts/build-inspiration-previews.py --source-json content.json --ffmpeg /path/to/ffmpeg
node scripts/validate-media-cache.mjs
node scripts/test-media-loading.mjs
node scripts/validate-app-recap-archive.mjs
```

Publish the generated assets and both manifests together, and bump the
`inspiration-media.js`, `content.js` and `script.js` query strings in
`index.html`. The validator checks missing files, H.264/fast-start packaging,
unchanged duration and preservation of the other tabs' content. Do not preload
the entire archive: gallery images are viewport-limited, and App Recap shares
one in-flight detail request between intent prefetch and opening the dialog.

## Edit Content

You can manage content in two ways:

- Use Yuque as the CMS source. This is the recommended production workflow.
- Edit `data/items.json` and `data/sections.json` directly.
- Open the admin UI at `/admin/` and manage content visually.

The admin is intended for the site owner only.

Local editing uses the included local server:

```bash
node local-server.mjs
```

Then open:

- Front-end: `http://127.0.0.1:4174/`
- Local admin: `http://127.0.0.1:4174/admin/`

The local admin can edit JSON content and upload media into `assets/uploads`.

In production, `/admin/` falls back to Decap CMS and writes changes back to the Git repository after GitHub authentication is configured.

## App Recap media

The 2022–2026 archive uses a lightweight `data/app-recap-index.js` catalog.
Cards in all sections show `new` for 48 hours after the latest valid creation or
item-level update time. A section tab shows the same mark in pink while any
card in that section is new, regardless of search or filters. Both marks expire
automatically without reloading media.
Yuque document timestamps do not mark every record as updated. Incremental archive
imports preserve creation dates and update timestamps only for editorial changes;
regenerating thumbnails or caches does not restart the badge window.
Each card identifies its product and report year; year groups are displayed
newest first. Screenshot metadata lives in `data/app-recap-details/<id>.json`
and is fetched only when that product is opened. The gallery loads small WebP
covers; the detail strip keeps only nearby screenshots loaded, with a maximum
of three simultaneous image downloads and explicit retry controls.
Visible detail images start together without waiting for the first full image;
2026 screenshots also have small loading previews, requested only near the viewport.
Moving away releases image requests and decoded images so large collections stay light.

The HTML entry always revalidates. Versioned scripts/catalogs can be reused for an
hour and revalidate in the background; fallback content uses a five-minute cache.
Publish new query versions with each script/catalog change. Hashed image assets and
versioned per-App JSON keep their long-lived cache.

The two-row App icon wall opens a product modal directly. Its icon-only rows
loop in opposite directions and pause on hover or keyboard focus; reduced-motion
preferences keep the rows static and scrollable. Year filters sit in the page
header next to the filtered screenshot total. A selected year includes that
year's report; All Years combines that product's reports newest first, with
screenshot year labels and direct year jumps. Search/category filters and gallery
card sizes stay the same. Icons use the newest catalog
icon or the local overrides in `data/app-recap-icons.js`; verified source URLs
are recorded in `assets/app-recap-icons/sources.json`. Rebuild those small WebP
icons with `python3 scripts/cache-app-recap-icons.py --selection assets/app-recap-icons/sources.json`.

To add or refresh the reviewed 2026 screenshot folders without rebuilding other years:

```bash
python3 scripts/import-app-recap-year.py --manifest data/app-recap-imports/2026.json --source-year '/path/to/年度报告素材/2026'
node scripts/validate-app-recap-archive.mjs
```

The 2026 manifest records product names, category, cover, screenshot count and local
icon. Screenshots use natural filename order (including Spotify's numbered card
backs); logos and videos are excluded. Source mappings and dimensions are recorded
in the import report. Original screenshots remain untouched. Current 2026 icon
provenance is in `assets/app-recap-icons/2026/sources.json`; publish all generated
assets and detail JSON with the versioned index/icons/static data in `index.html`.

The original 2022–2025 bootstrap importer is retained for reference:

```bash
python3 scripts/import-app-recap-archive.py --source-root ../年度报告素材
node scripts/validate-app-recap-archive.mjs
```

The importer preserves the existing 2025 images and IDs, creates year-specific
WebP assets in `assets/app-recap-archive/`, and records all source mappings in
`data/app-recap-details/import-report.json`. Keep the PNG/video originals in
the local source archive. Publish the generated image assets, catalog and
per-product JSON together, then bump their page cache version when changing
the archive. Product variants are combined within each year; separate years
remain separate collections. Original videos are not uploaded.

The preserved 2025 WebP screenshots remain in `assets/app-recap-cache/` so
readers do not depend on the original image host. `data/app-recap-media.js`
retains the original cover/icon aliases for compatibility with cached pages.
New archive imports use the incremental year importer; screenshot order, captions and
dimensions are saved in each product's detail JSON.

## Yuque CMS

The production site can read content from Yuque through the Cloudflare Pages Function at `/api/content`.

Recommended flow:

```text
Yuque table/docs -> Cloudflare Pages Function -> /api/content -> front-end gallery
```

For the design inspiration table, the site reads Yuque's public table endpoint directly, so no Yuque account password is needed. Keep any Yuque token on Cloudflare only. Do not put it in front-end code.

### Cloudflare Environment Variables

Set this in Cloudflare Pages -> Settings -> Environment variables when reading private Yuque docs:

```text
YUQUE_TOKEN=your_yuque_token
```

Optional custom sources:

```json
[
  {
    "section": "inspiration",
    "repo": "zhanglaosan-bz7nq/gmzg15",
    "slug": "wv0ye00q7degi1zp",
    "docId": 275023108,
    "sheetId": "dzc40vyctnvwkye53i06uxotu7kghrgh",
    "reference": "https://www.yuque.com/zhanglaosan-bz7nq/gmzg15/wv0ye00q7degi1zp?singleDoc#"
  },
  {
    "section": "ux-bites",
    "repo": "zhanglaosan-bz7nq/blot0b",
    "slug": "gknnx9dn7fs4pa3p",
    "reference": "https://www.yuque.com/zhanglaosan-bz7nq/blot0b/gknnx9dn7fs4pa3p?singleDoc#"
  }
]
```

Put that JSON into:

```text
YUQUE_CMS_SOURCES=[...]
```

If `YUQUE_CMS_SOURCES` is not configured, the site reads the default Yuque sources above. The inspiration source uses the Yuque table view as the CMS; newly added table rows are merged into the local gallery on refresh.

### Yuque Changelog

The What's new module reads the published Inspo.design changelog from Yuque through `/api/changelog`:

```text
https://www.yuque.com/zhanglaosan-bz7nq/gmzg15/ga8hanhedvi0agcg?singleDoc#
```

Use this structure for each release, with the newest release first:

```markdown
v 1.01
更新时间：2026.08.13
- 更新内容一
- 更新内容二
```

After the Yuque document is published, the edge endpoint checks for updates about once per minute when Yuque is available. An open page also checks once per minute, so changelog-only updates normally do not require a Git commit or Cloudflare deployment. Requests share a cache key even when their query strings differ. During a timeout or rate limit, the endpoint keeps the latest cached release and retries after a short delay; a cold cache uses the bundled published snapshot instead of returning an empty log.

The browser snapshot is `data/changelog.js`; the API snapshot is `functions/_shared/changelog-snapshot.js`. Keep them consistent when updating the bundled fallback. Run `node scripts/test-changelog-cache.mjs` to check caching, version protection and outage recovery. Each browser stores its last-read version locally and only shows What's new when the version number increases.

### Yuque Content Format

The parser supports two formats.

Format 1: a JSON code block:

```json
{
  "items": [
    {
      "id": "pinckus-hydrangea",
      "section": "inspiration",
      "title": "09｜Pinckus：Motion Graphics「绣球」",
      "author": "Pinckus",
      "source": "𝕏 / Pinckus",
      "url": "https://x.com/Pinckus102xz/status/2059978237921644784",
      "video": "https://example.com/video.mp4",
      "cover": "https://example.com/cover.webp",
      "type": "Motion",
      "tags": ["Motion", "Graphic", "Culture", "𝕏"],
      "dateAdded": "2026-07-07",
      "details": [
        { "label": "Category", "value": "Motion" },
        { "label": "Style", "value": "Floral / Light 3D" }
      ]
    }
  ]
}
```

Format 2: regular Yuque headings and fields:

```markdown
## 09｜Pinckus：Motion Graphics「绣球」

作者：Pinckus
来源：𝕏 / Pinckus
链接：https://x.com/Pinckus102xz/status/2059978237921644784
视频：https://example.com/video.mp4
封面：https://example.com/cover.webp
分类：Motion
标签：Motion, Graphic, Culture, 𝕏
风格：Floral / Light 3D
色彩：Bright / Soft gradient
交互：Looping motion
收录时间：2026-07-07

这是详情描述正文，可以换行。
```

For UX Bites, a heading plus image is enough. If there is no detail text, the site will use the collected image and basic metadata.

The front-end always loads local JSON first, then lets Yuque replace the sections that were successfully fetched. If Yuque is unavailable or the token expires, the current static content still renders.

## Media Storage

The recommended production storage split is:

```text
Cloudflare R2 -> image/video files
Yuque table -> title, author, tags, detail text, original URL, and R2 media URLs
Cloudflare Pages -> static front-end and /api/content
```

This keeps large media out of GitHub/Pages and avoids relying on Yuque attachment hotlinks for public traffic.

Recommended R2 setup:

1. Create a Cloudflare R2 bucket, for example `inspo-media`.
2. Connect a public custom domain, for example `media.inspo.design`.
3. Create R2 S3 API credentials in Cloudflare. Keep them in your shell or Cloudflare settings only; do not commit them.
4. Upload media to R2, then paste the public R2 URL into the Yuque `cover` / `video` / `materials` fields.

The front-end and `/api/content` already understand a shared media base URL and URL map:

```text
R2_PUBLIC_BASE_URL=https://media.inspo.design
MEDIA_BASE_URL=https://media.inspo.design
MEDIA_URL_MAP={"https://www.yuque.com/attachments/...mp4":"https://media.inspo.design/yuque/...mp4"}
```

For local fallback content, `data/media-config.js` can also provide the same public base URL and URL map:

```js
window.INSPO_MEDIA_BASE_URL = "https://media.inspo.design";
window.INSPO_MEDIA_URL_MAP = {
  "https://www.yuque.com/attachments/yuque/0/2026/mp4/example.mp4":
    "https://media.inspo.design/yuque/example.mp4",
};
```

There is a helper script for one-time migration:

```bash
R2_ACCOUNT_ID=... \
R2_ACCESS_KEY_ID=... \
R2_SECRET_ACCESS_KEY=... \
R2_BUCKET=inspo-media \
R2_PUBLIC_BASE_URL=https://media.inspo.design \
node tools/r2-media-migrate.mjs --upload --write-config
```

Without `--upload`, the script is a dry run. It scans `data/items.json`, plans uploads for referenced `./assets/...` files and Yuque attachment URLs, and can generate `data/media-map.json` plus `data/media-config.js`.

After migration, the shortest ongoing workflow is: upload the new image/video to R2, paste the R2 URL in Yuque, then let `/api/content` refresh from Yuque.

### Admin Setup

`admin/config.yml` is already pointed at:

```yaml
backend:
  name: github
  repo: zhanglaosanexd-hub/inspo-bites
  branch: main
```

For local CMS testing, Decap CMS uses `local_backend: true`. For production, use GitHub authentication or a small OAuth proxy. The front-end remains static and free to host.

### Sections

Left sidebar tabs are managed in `data/sections.json`.

Each section supports:

- `id`: stable section key, used by content items
- `label`: left sidebar English label
- `title`: left sidebar Chinese label and page title
- `eyebrow`, `description`
- `filters`: filter chips shown in that section

### Items

Each item supports:

- `section`: must match a section `id`
- `title`, `description`, `longDescription`, `source`, `url`
- `author`, `avatar`
- `tags`: used by the filter chips
- `cover`: optional image path
- `video`: optional MP4 preview path
- `materials`: optional extra image/video assets
- `details`: custom detail rows, such as category, style, color, interaction
- `size`: `wide`, `tall`, `square`, or `standard`

Media files are currently planned at **10MB or less**. Cloudflare Pages has a larger per-file asset limit, but keeping files around 10MB makes uploads and page loading more predictable.

## Deploy Free

GitHub Pages free setup:

- Go to the repository `Settings` -> `Pages`
- Source: `Deploy from a branch`
- Branch: `main`
- Folder: `/ (root)`
- The published URL will be `https://inspo-design.pages.dev/`

Cloudflare Pages is still a free alternative:

- Framework preset: None
- Build command: leave empty
- Build output directory: `.`
















































<!-- seo-readme:start -->
## SEO 静态页

每个条目都有独立静态页（/inspo/、/ux-bites/、/app-recap/<年份>/、/motion/），另有 robots.txt 与 sitemap.xml。新增条目后重新生成：运行 `node tools/generate-seo-pages.mjs`（会合并线上 /api/content 的最新 Inspo / UX Bites 条目；离线加 `--offline`），然后提交生成的文件。推送生成脚本或在 Actions 里手动运行 “Generate SEO pages” 工作流也会自动生成并提交。
<!-- seo-readme:end -->
