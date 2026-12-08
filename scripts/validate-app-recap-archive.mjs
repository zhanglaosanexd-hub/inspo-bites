import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=async relative=>JSON.parse(await readFile(path.join(root,relative),'utf8'));
const script=await readFile(path.join(root,'data/app-recap-index.js'),'utf8');
const index=JSON.parse(script.slice(script.indexOf('=')+1).trim().replace(/;$/,''));
const report=await read('data/app-recap-details/import-report.json');
assert.equal(index.version,report.version);
assert.equal(index.items.length,Object.values(report.years).reduce((sum,year)=>sum+year.products,0));
// Existing annual collections must survive incremental imports unchanged.
for(const [year,counts]of Object.entries({2022:[46,988],2023:[48,978],2024:[37,1008],2025:[58,833]})){
  assert.deepEqual([report.years[year].products,report.years[year].images],counts);
}
const ids=new Set(),materials=new Set(),assetPaths=new Set();
const years={};
async function verifyAsset(url){
  assert.ok(url.startsWith('./assets/'),`Non-local production asset: ${url}`);
  const filename=path.resolve(root,url);
  assert.ok(filename.startsWith(root+path.sep),'Asset path escaped site');
  if(assetPaths.has(filename))return;
  const info=await stat(filename);
  assert.ok(info.isFile()&&info.size>0&&info.size<=25*1024*1024,`Invalid Pages asset: ${url}`);
  assetPaths.add(filename);
}
for(const item of index.items){
  assert.ok(!ids.has(item.id),`Duplicate card id: ${item.id}`);ids.add(item.id);
  assert.ok(item.productName&&item.title&&item.coverWidth>0&&item.coverHeight>0,'Missing product/aspect data');
  assert.ok(!item.materials,'Images must stay outside the initial catalog');
  assert.ok(/^20\d{2}$/.test(String(item.appYear))&&report.years[item.appYear],'Missing report year');
  assert.ok(item.tags.includes(String(item.appYear)),'Missing year filter');
  await verifyAsset(item.cover);await verifyAsset(item.preview);
  if(item.appIcon)await verifyAsset(item.appIcon);
  const detailsPath=path.resolve(root,item.materialsUrl);
  assert.ok(detailsPath.startsWith(path.join(root,'data/app-recap-details')+path.sep));
  const data=JSON.parse(await readFile(detailsPath,'utf8'));
  assert.equal(data.id,item.id);assert.equal(String(data.appYear),String(item.appYear));
  assert.equal(data.materials.length,item.imageCount);
  assert.ok((await stat(detailsPath)).size<100*1024,'Oversized per-app metadata');
  for(const material of data.materials){
    assert.equal(material.kind,'image');
    assert.ok(material.width>0&&material.height>0&&material.caption.includes(String(item.appYear)),'Missing image metadata');
    assert.ok(!materials.has(material.file),`Repeated image across app/year groups: ${material.file}`);materials.add(material.file);
    await verifyAsset(material.file);
    if(material.preview)await verifyAsset(material.preview);
  }
  years[item.appYear]??={products:0,images:0};
  years[item.appYear].products++;years[item.appYear].images+=item.imageCount;
}
for(const [year,counts]of Object.entries(years)){
  assert.equal(counts.products,report.years[year].products);
  assert.equal(counts.images,report.years[year].images);
}
assert.equal(materials.size,Object.values(report.years).reduce((sum,year)=>sum+year.images,0));
assert.equal(report.missingFiles.length,0);
const sources=report.sourceMapping;
assert.equal(sources.length,report.sourceImagesMapped);assert.equal(new Set(sources.map(i=>i.source)).size,sources.length);
console.log(JSON.stringify({cards:ids.size,images:materials.size,checkedAssets:assetPaths.size,years,missing:0,externalImageDependencies:0},null,2));
