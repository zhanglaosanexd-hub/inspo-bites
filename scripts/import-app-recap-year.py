#!/usr/bin/env python3
"""Incrementally publish reviewed screenshot folders, preserving every other report.

  python3 scripts/import-app-recap-year.py --manifest data/app-recap-imports/2026.json \
    --source-year '/path/to/年度报告素材/2026'

Uses the existing WebP/thumbnail encoder. Originals, logos and videos stay separate;
this command never changes the source folder or deploys anything.
"""
import argparse
import hashlib
import importlib.util
import json
import re
import sys
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("recap_archive", ROOT / "scripts/import-app-recap-archive.py")
archive = importlib.util.module_from_spec(spec)
spec.loader.exec_module(archive)


def natural_key(path):
    return [int(part) if part.isdigit() else part.casefold()
            for part in re.split(r"(\d+)", path.name)]


def save_json(path, value, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2 if pretty else None,
                               separators=None if pretty else (",", ":")) + "\n")


def add_loading_preview(asset):
    if asset.get("preview"):
        return asset
    original = ROOT / asset["file"]
    preview_path = original.with_name(f"{original.stem}.loading.webp")
    if not preview_path.exists():
        with Image.open(original) as image:
            image.thumbnail((240, 720), Image.Resampling.LANCZOS)
            image.save(preview_path, "WEBP", quality=60, method=4)
    with Image.open(preview_path) as preview:
        preview.load()
        if preview.width > 240 or preview.height > 720:
            raise ValueError(f"Oversized loading preview: {preview_path}")
    return {**asset, "preview": archive.local_url(preview_path)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--source-year", type=Path, required=True)
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text())
    year = str(manifest["year"])
    source_year = args.source_year.resolve()
    index = archive.read_assignment(ROOT / "data/app-recap-index.js")
    previous_items = {item["id"]: item for item in index["items"]}
    report_path = ROOT / "data/app-recap-details/import-report.json"
    report = json.loads(report_path.read_text())
    imported, mappings, tasks, seen_products = [], [], [], set()
    for product in manifest["products"]:
        name = product["product"]
        if name in seen_products:
            raise ValueError(f"Repeated product in manifest: {name}")
        seen_products.add(name)
        folder = (source_year / product["folder"]).resolve()
        if not folder.is_relative_to(source_year):
            raise ValueError("Source folder escaped source year")
        icon = ROOT / product["icon"].removeprefix("./")
        if not icon.is_file() or not icon.resolve().is_relative_to(ROOT):
            raise ValueError(f"Missing local icon: {name}")
        files = sorted((p for p in folder.iterdir() if p.is_file()
                        and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
                        and not re.search(r"logo|icon", p.stem, re.I)), key=natural_key)
        if len(files) != product["expectedImages"]:
            raise ValueError(f"Screenshot count changed for {name}: {len(files)}")
        slug = archive.product_slug(name)
        item_id = f"app-recap-{year}-{slug}"
        materials, seen_hashes = [], set()
        cover_index = None
        for number, path in enumerate(files):
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest in seen_hashes:
                raise ValueError(f"Duplicate screenshot within {year}/{name}: {path.name}")
            seen_hashes.add(digest)
            destination = ROOT / "assets/app-recap-archive" / year / slug / f"{digest[:20]}.webp"
            preview = destination.with_name(f"{destination.stem}.preview.webp") if path.name == product["cover"] else None
            if preview:
                cover_index = number
            task_index = len(tasks)
            tasks.append((path, destination, preview))
            materials.append({"task": task_index, "caption": f"{year} · {name} · {path.stem}",
                              "sourceFile": path.name, "kind": "image", "sourceKind": "original-image"})
            mappings.append({"year": int(year), "product": name, "variant": name,
                             "source": f"{year}/{product['folder']}/{path.name}", "sha256": digest, "sourceBytes": path.stat().st_size,
                             "file": archive.local_url(destination)})
        if cover_index is None:
            raise ValueError(f"Missing cover for {name}")
        imported.append((product, item_id, materials, cover_index))

    with ThreadPoolExecutor(max_workers=4) as pool:
        converted = list(pool.map(archive.convert_image, tasks))
        converted = list(pool.map(add_loading_preview, converted))
    new_items = []
    for product, item_id, materials, cover_index in imported:
        cover = converted[materials[cover_index]["task"]]
        for material in materials:
            asset = converted[material.pop("task")]
            material.update({key: asset[key] for key in ("file", "width", "height", "preview")})
        name, category = product["product"], product["category"]
        detail_path = ROOT / "data/app-recap-details" / f"{item_id}.json"
        previous = previous_items.get(item_id)
        previous_detail = json.loads(detail_path.read_text()) if detail_path.exists() else {}
        detail = {"id": item_id, "productName": name, "appYear": year, "materials": materials}
        save_json(detail_path, detail)
        published_at = product.get("publishedAt", manifest["publishedAt"])
        item = {"id": item_id, "section": "app-recap", "layout": "app-recap",
                          "title": name, "productName": name, "appYear": year, "type": category,
                          "tags": [category, year], "author": name, "source": "本地年度报告素材",
                          "url": "", "dateAdded": previous.get("dateAdded", published_at[:10]) if previous else published_at[:10],
                          "createdAt": previous.get("createdAt", published_at) if previous else published_at,
                          "description": f"{len(materials)} 张 {year} 年度回顾截图",
                          "cover": cover["file"], "coverWidth": cover["width"], "coverHeight": cover["height"],
                          "preview": cover["preview"], "imageCount": len(materials), "appIcon": product["icon"],
                          "materialsUrl": archive.local_url(detail_path),
                          "details": [{"label":"年份","value":year},{"label":"产品","value":name},{"label":"类别","value":category}],
                          "size": "portrait"}
        if previous:
            # Previews/cache rebuilds are technical changes, not editorial updates.
            changed = any(previous.get(field) != item.get(field)
                          for field in ("title", "type", "cover", "appIcon", "imageCount"))
            changed = changed or [m["file"] for m in previous_detail.get("materials", [])] != [m["file"] for m in materials]
            if changed:
                item["updatedAt"] = product.get("updatedAt") or datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
            elif previous.get("updatedAt"):
                item["updatedAt"] = previous["updatedAt"]
        elif product.get("updatedAt"):
            item["updatedAt"] = product["updatedAt"]
        new_items.append(item)
    replaced = {item["id"] for item in new_items}
    index["items"] = new_items + [item for item in index["items"] if item["id"] not in replaced]
    index["items"].sort(key=lambda item: -int(item["appYear"]))
    index["version"] = manifest["version"]
    (ROOT / "data/app-recap-index.js").write_text("window.INSPO_APP_RECAP_INDEX = " + json.dumps(index, ensure_ascii=False, separators=(",", ":")) + ";\n")

    report["sourceMapping"] = [m for m in report["sourceMapping"]
                               if not (str(m["year"]) == year and m["product"] in seen_products)] + mappings
    report["sourceImagesMapped"] = len(report["sourceMapping"])
    report["sourceCounts"][f"{year}:images"] = sum(1 for m in report["sourceMapping"] if str(m["year"]) == year)
    report["version"] = manifest["version"]
    year_items = [item for item in index["items"] if str(item["appYear"]) == year]
    year_materials = [m for item in year_items
                      for m in json.loads((ROOT / item["materialsUrl"]).read_text())["materials"]]
    files = {m["file"] for m in year_materials}
    previews = {item["preview"] for item in year_items} | {m["preview"] for m in year_materials if m.get("preview")}
    report["years"][year] = {"products": len(year_items), "images": sum(item["imageCount"] for item in year_items),
                             "uniqueImageFiles": len(files), "sourceBytes": sum(m.get("sourceBytes", 0) for m in report["sourceMapping"] if str(m["year"]) == year),
                             "imageBytes": sum((ROOT / file).stat().st_size for file in files),
                             "previewBytes": sum((ROOT / file).stat().st_size for file in previews)}
    report["years"] = dict(sorted(report["years"].items(), reverse=True))
    report["largestDetailBytes"] = max((ROOT / item["materialsUrl"]).stat().st_size for item in index["items"])
    report["dimensionSummary"]["maxWidth"] = max(report["dimensionSummary"]["maxWidth"], max(a["width"] for a in converted))
    report["dimensionSummary"]["maxHeight"] = max(report["dimensionSummary"]["maxHeight"], max(a["height"] for a in converted))
    save_json(report_path, report, pretty=True)

    icons_path = ROOT / "data/app-recap-icons.js"
    icons = archive.read_assignment(icons_path)
    icons.update({p["product"]: p["icon"] for p in manifest["products"]})
    icons_path.write_text("window.INSPO_APP_RECAP_ICONS = " + json.dumps(icons, ensure_ascii=False, indent=2) + ";\n")
    years = [int(item["appYear"]) for item in index["items"]]
    description = f"收集 {min(years)}–{max(years)} 年 App 年度回顾、数据叙事和个性化总结体验。"
    for filename in ("data/content.js", "data/sections.json"):
        path = ROOT / filename
        text = path.read_text()
        text = re.sub(r"收集 20\d{2}–20\d{2} 年 App 年度回顾、数据叙事和个性化总结体验。", description, text)
        path.write_text(text)
    print(json.dumps({"addedProducts": len(new_items), "addedImages": len(mappings),
                      "year": year, "totalProducts": len(index["items"]),
                      "totalImages": sum(item["imageCount"] for item in index["items"]),
                      "webpBytes": sum(a["bytes"] for a in converted)}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
