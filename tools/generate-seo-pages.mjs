// Generate SEO static pages, sitemap.xml and robots.txt for Inspo.design.
// Usage: node tools/generate-seo-pages.mjs [--offline]
// Re-run after adding entries. It reads repo data and, unless --offline,
// merges the live /api/content feed (Yuque-backed Inspo / UX Bites entries).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
const ROOT = process.cwd();
const SITE = 'https://inspo-design.pages.dev';
const OFFLINE = process.argv.includes('--offline');
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const clean = s => String(s ?? '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const hash = s => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0,8);
const slugify = s => clean(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80) || ('item-'+hash(s));
function loadWindow(file){
  const p = path.join(ROOT,file); if(!fs.existsSync(p)) return {};
  let code = fs.readFileSync(p,'utf8');
  code = code.replace(/^\s*export\s+(const|let|var|function|class)\s/gm,'$1 ').replace(/^\s*export\s*\{[^}]*\};?/gm,'').replace(/^\s*export\s+default\s+/gm,'');
  const sandbox = {window:{}, console}; sandbox.globalThis = sandbox.window;
  try{ vm.runInNewContext(code, sandbox, {timeout:5000}); }catch(e){ console.warn('parse',file,e.message); }
  return {...sandbox.window, ...sandbox};
}
function arr(v){ if(Array.isArray(v)) return v; if(v && Array.isArray(v.items)) return v.items; if(v && typeof v==='object') return Object.values(v).flatMap(arr); return []; }
function absUrl(u){
  if(!u) return '';
  u = String(u).trim(); if(!u) return '';
  if(/^https?:\/\//.test(u)) return u;
  if(u.startsWith('//')) return 'https:'+u;
  return SITE + '/' + u.replace(/^\.\//,'').replace(/^\//,'');
}
function relUrl(u){ const a=absUrl(u); return a.startsWith(SITE) ? a.slice(SITE.length) : a; }
const SECTIONS = {
  inspo:{key:'inspo',label:'Inspo',tab:'inspiration',title:'设计灵感 Inspo',desc:'Inspo.design 设计灵感收藏：动态、视觉系统与富有表现力的设计参考。'},
  'ux-bites':{key:'ux-bites',label:'UX Bites',tab:'ux-bites',title:'UX Bites',desc:'Inspo.design UX Bites：产品体验细节与交互观察。'},
  'app-recap':{key:'app-recap',label:'App Recap',tab:'app-recap',title:'App 年度回顾 App Recap',desc:'Inspo.design App Recap：2022–2026 年各产品年度回顾报告截图收藏。'},
  motion:{key:'motion',label:'Motion',tab:'motion',title:'Motion 交互动效',desc:'Inspo.design Motion：可交互的动效组件与实验。'}
};
const staticData = loadWindow('data/content.js');
let items = [];
const sd = staticData.INSPO_STATIC_DATA || {};
items.push(...arr(sd.items));
try{ const j=JSON.parse(fs.readFileSync(path.join(ROOT,'data/items.json'),'utf8')); items.push(...arr(j)); }catch{}
if(!OFFLINE){
  try{
    const r = await fetch(SITE+'/api/content');
    if(r.ok){ const j = await r.json(); const live = arr(j.items || j); console.log('live /api/content items:',live.length); items.push(...live); }
  }catch(e){ console.warn('live fetch failed, using repo data only:',e.message); }
}
const byKey = new Map();
for(const it of items){
  if(!it || !it.id || !it.title) continue;
  const sec = it.section==='inspiration' ? 'inspo' : it.section;
  if(sec!=='inspo' && sec!=='ux-bites') continue;
  byKey.set(sec+'|'+it.id, {...it, _section:sec});
}
const motionData = loadWindow('data/motion.js');
for(const it of arr((motionData.INSPO_MOTION_DATA || motionData.INSPO_MOTION)?.items || (motionData.INSPO_MOTION_DATA || motionData.INSPO_MOTION))){
  if(it && it.id && it.title) byKey.set('motion|'+it.id, {...it,_section:'motion'});
}
const recapData = loadWindow('data/app-recap-index.js');
for(const it of arr(recapData.INSPO_APP_RECAP_INDEX?.items || recapData.INSPO_APP_RECAP_INDEX)){
  if(it && it.id) byKey.set('app-recap|'+it.id, {...it,_section:'app-recap'});
}
const entries = [...byKey.values()];
const used = new Set();
for(const e of entries){
  let slug;
  if(e._section==='app-recap'){
    slug = slugify(String(e.id).replace(/^app-recap-\d{4}-/,''));
    e._path = `/app-recap/${e.appYear||'archive'}/${slug}/`;
  }else{
    slug = slugify(e.id);
    e._path = `/${e._section}/${slug}/`;
  }
  if(used.has(e._path)){ e._path = e._path.replace(/\/$/,'')+'-'+hash(e._section+e.id)+'/'; }
  used.add(e._path);
  e._url = SITE + e._path;
}
const parent = new Map(entries.map(e=>[e.id,e.id]));
const find = x => { while(parent.get(x)!==x){ parent.set(x,parent.get(parent.get(x))); x=parent.get(x);} return x; };
const union = (a,b)=>{ if(parent.has(a)&&parent.has(b)) parent.set(find(a),find(b)); };
const byName = new Map();
for(const e of entries.filter(x=>x._section==='app-recap')){
  const n = clean(e.productName||e.title).toLowerCase();
  if(byName.has(n)) union(byName.get(n), e.id); else byName.set(n,e.id);
}
(function scan(v,depth){
  if(!v || depth>6) return;
  if(Array.isArray(v)){
    const ids = v.filter(x=>typeof x==='string' && parent.has(x));
    for(let i=1;i<ids.length;i++) union(ids[0],ids[i]);
    v.forEach(x=>scan(x,depth+1));
  }else if(typeof v==='object'){ Object.values(v).forEach(x=>scan(x,depth+1)); }
})(loadWindow('app-recap-products.js'),0);
const CSS = `body{margin:0;font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;background:#f7f5f0;color:#191919;line-height:1.7}header,main,footer{max-width:880px;margin:0 auto;padding:20px}header{display:flex;gap:18px;flex-wrap:wrap;border-bottom:1px solid #ddd6c9}header a,footer a{color:#191919;font-weight:600;text-decoration:none}h1{font-size:32px;line-height:1.3;margin:18px 0 8px}.meta{color:#666}img.cover{width:100%;max-height:720px;object-fit:contain;background:#fff;border-radius:16px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}.grid img{width:100%;border-radius:12px;background:#fff}table{border-collapse:collapse;margin:16px 0}td{border:1px solid #ddd6c9;padding:6px 14px;background:#fff}nav.links{display:flex;gap:16px;flex-wrap:wrap;margin:24px 0}nav.links a{color:#0b57d0}ul.entries{line-height:2}footer{border-top:1px solid #ddd6c9;color:#666;font-size:14px}`;
function page({title,desc,url,image,body,jsonld}){
  return `<!doctype html>\n<!-- generated-seo: do not edit; run node tools/generate-seo-pages.mjs -->\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">\n<meta property="og:type" content="article"><meta property="og:site_name" content="Inspo.design"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">${image?`<meta property="og:image" content="${esc(image)}">`:''}\n<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">${image?`<meta name="twitter:image" content="${esc(image)}">`:''}\n${jsonld?`<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`:''}<style>${CSS}</style></head><body>\n<header><a href="/">Inspo.design</a><a href="/inspo/">Inspo</a><a href="/ux-bites/">UX Bites</a><a href="/app-recap/">App Recap</a><a href="/motion/">Motion</a></header>\n<main>${body}</main>\n<footer>来源：Inspo.design 收藏整理。 <a href="/">返回 Inspo.design 主站</a></footer></body></html>\n`;
}
function detailImages(e){
  const out=[]; const seen=new Set();
  const push=u=>{ const r=relUrl(u); if(r && /\.(webp|png|jpe?g|gif)(\?|$)/i.test(r) && !/\.(preview|loading|thumb|thumbnail|blur)\./i.test(r) && !/[-_](preview|loading|thumb|thumbnail)\./i.test(r) && !seen.has(r)){seen.add(r);out.push(r);} };
  push(e.cover); push(e.preview);
  for(const m of arr(e.materials)) push(typeof m==='string'?m:(m.url||m.src||m.cover));
  const mf = e.materialsUrl && String(e.materialsUrl).replace(/^\.\//,'').replace(/^\//,'');
  if(mf && fs.existsSync(path.join(ROOT,mf))){
    try{ (function walk(v){ if(typeof v==='string') push(v); else if(Array.isArray(v)) v.forEach(walk); else if(v&&typeof v==='object') Object.values(v).forEach(walk); })(JSON.parse(fs.readFileSync(path.join(ROOT,mf),'utf8'))); }catch{}
  }
  let pool=out; if(pool.some(r=>r.startsWith('/assets/'))) pool=pool.filter(r=>!r.startsWith('/')||r.startsWith('/assets/')); const groups=new Map(); for(const r of pool){ const base=decodeURIComponent(r.split('?')[0].split('/').pop()||'').replace(/\.(preview|loading|thumb|thumbnail|blur)\.[a-z0-9]+$/i,'').replace(/\.[a-z0-9]+$/i,'').toLowerCase().replace(/[^a-z0-9]+/g,''); const cur=groups.get(base); const score=x=>/\.webp(\?|$)/i.test(x)?0:/\.png(\?|$)/i.test(x)?2:1; if(!cur||score(r)<score(cur)) groups.set(base,r); } let imgs=[...groups.values()]; if(e._section==='app-recap'&&e.imageCount&&imgs.length>e.imageCount){ const webps=imgs.filter(r=>/\.webp(\?|$)/i.test(r)); imgs=(webps.length>=e.imageCount?webps:imgs).slice(0,e.imageCount); } return imgs.slice(0,200);
}
function writePage(p, html){ const dir=path.join(ROOT,p); fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,'index.html'),html); }
for(const d of ['inspo','ux-bites','app-recap']) fs.rmSync(path.join(ROOT,d),{recursive:true,force:true});
const motionDir = path.join(ROOT,'motion');
if(fs.existsSync(motionDir)) for(const name of fs.readdirSync(motionDir)){
  const sub=path.join(motionDir,name); const idx=path.join(sub,'index.html');
  if(fs.statSync(sub).isDirectory() && fs.existsSync(idx) && fs.readFileSync(idx,'utf8').includes('generated-seo')) fs.rmSync(sub,{recursive:true,force:true});
}
function entryTitle(e){
  if(e._section==='app-recap') return `${e.productName||e.title} ${e.appYear||''} 年度回顾`.trim();
  return clean(e.title);
}
const counts={}; const sitemap=[{url:SITE+'/',lastmod:''}];
for(const key of Object.keys(SECTIONS)){
  const sec=SECTIONS[key]; const list=entries.filter(e=>e._section===key);
  counts[key]=list.length;
  const lis=list.map(e=>`<li><a href="${e._path}">${esc(entryTitle(e))}</a></li>`).join('\n');
  writePage(key, page({title:`${sec.title}｜Inspo.design`,desc:sec.desc,url:`${SITE}/${key}/`,image:SITE+'/assets/inspo-bites-logo.png',
    body:`<h1>${esc(sec.title)}</h1><p>${esc(sec.desc)}</p><p class="meta">共 ${list.length} 条 · <a href="/?tab=${sec.tab}">在主站打开 ${esc(sec.label)}</a></p><ul class="entries">${lis}</ul>`}));
  sitemap.push({url:`${SITE}/${key}/`,lastmod:''});
}
for(const key of Object.keys(SECTIONS)){
  const sec=SECTIONS[key]; const list=entries.filter(e=>e._section===key);
  list.forEach((e,i)=>{
    const title=`${entryTitle(e)}｜Inspo.design ${sec.label}`;
    const desc=clean(e.description||e.longDescription||e.summary||[entryTitle(e),e.type,e.author,(e.tags||[]).join('、')].filter(Boolean).join(' · ')).slice(0,180);
    const imgs=detailImages(e); const og=absUrl(e.cover||e.preview||imgs[0]||'/assets/inspo-bites-logo.png');
    const rows=[];
    const add=(k,v)=>{ if(v) rows.push(`<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`); };
    if(e._section==='app-recap'){ add('产品',e.productName); add('年份',e.appYear); add('类别',e.type); add('截图数量',e.imageCount); }
    add('作者',e.author); add('来源',e.source); add('标签',(e.tags||[]).join('、')); add('日期',e.dateAdded||e.createdAt);
    for(const d of arr(e.details)) if(d&&d.label&&d.value) add(d.label,d.value);
    const same=entries.filter(x=>x.id!==e.id && find(x.id)===find(e.id));
    const prev=list[i-1], next=list[i+1];
    const body=`<p class="meta"><a href="/">首页</a> / <a href="/${key}/">${esc(sec.label)}</a></p><h1>${esc(entryTitle(e))}</h1>`
      +(desc?`<p>${esc(desc)}</p>`:'')
      +(e.longDescription&&clean(e.longDescription)!==desc?`<p>${esc(clean(e.longDescription))}</p>`:'')
      +(imgs.length?`<img class="cover" src="${esc(imgs[0])}" alt="${esc(entryTitle(e))} 封面图">`:'')
      +(rows.length?`<table>${rows.join('')}</table>`:'')
      +(imgs.length>1?`<div class="grid">${imgs.slice(1).map((src,n)=>`<img loading="lazy" src="${esc(src)}" alt="${esc(entryTitle(e))} 图片 ${n+2}">`).join('')}</div>`:'')
      +(e.url?`<p><a href="${esc(e.url)}" rel="noopener">查看原始来源 ↗</a></p>`:'')
      +(same.length?`<h2>同产品其他年份</h2><ul>${same.map(x=>`<li><a href="${x._path}">${esc(entryTitle(x))}</a></li>`).join('')}</ul>`:'')
      +`<nav class="links"><a href="/?tab=${sec.tab}">在主站打开 ${esc(sec.label)}</a><a href="/${key}/">${esc(sec.label)} 全部条目</a>${prev?`<a href="${prev._path}">← 上一条：${esc(entryTitle(prev))}</a>`:''}${next?`<a href="${next._path}">下一条：${esc(entryTitle(next))} →</a>`:''}</nav>`;
    writePage(e._path.replace(/^\/|\/$/g,''), page({title,desc,url:e._url,image:og,body,
      jsonld:{'@context':'https://schema.org','@type':'CreativeWork',name:entryTitle(e),description:desc,url:e._url,image:og}}));
    const lm=String(e.updatedAt||e.dateAdded||e.createdAt||e.date||'').slice(0,10);
    sitemap.push({url:e._url,lastmod:/^\d{4}-\d{2}-\d{2}$/.test(lm)?lm:''});
  });
}
fs.writeFileSync(path.join(ROOT,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(ROOT,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map(u=>`<url><loc>${esc(u.url)}</loc>${u.lastmod?`<lastmod>${u.lastmod}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`);
const indexPath=path.join(ROOT,'index.html'); let index=fs.readFileSync(indexPath,'utf8');
index=index.replace(/<!-- seo-head:start -->[\s\S]*?<!-- seo-head:end -->\n?/,'').replace(/<!-- seo-links:start -->[\s\S]*?<!-- seo-links:end -->\n?/,'');
const homeDesc='Inspo.design 是一个收集设计灵感与 UX 观察的精选内容库，包含设计灵感、UX Bites、App 年度回顾与 Motion 交互动效。';
const head=`<!-- seo-head:start --><meta name="description" content="${homeDesc}"><link rel="canonical" href="${SITE}/"><meta property="og:type" content="website"><meta property="og:site_name" content="Inspo.design"><meta property="og:title" content="Inspo.design - 设计与 UX 收藏"><meta property="og:description" content="${homeDesc}"><meta property="og:url" content="${SITE}/"><meta property="og:image" content="${SITE}/assets/inspo-bites-logo.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Inspo.design - 设计与 UX 收藏"><meta name="twitter:description" content="${homeDesc}"><meta name="twitter:image" content="${SITE}/assets/inspo-bites-logo.png"><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebSite',name:'Inspo.design',url:SITE+'/',description:homeDesc})}</script><!-- seo-head:end -->\n`;
index=index.replace('</head>',head+'</head>');
const links=`<!-- seo-links:start --><nav aria-label="栏目索引" style="padding:14px 20px;font-size:13px;color:#666;display:flex;gap:16px;flex-wrap:wrap"><span>Inspo.design 栏目索引：</span><a href="/inspo/">Inspo（${counts.inspo}）</a><a href="/ux-bites/">UX Bites（${counts['ux-bites']}）</a><a href="/app-recap/">App Recap（${counts['app-recap']}）</a><a href="/motion/">Motion（${counts.motion}）</a></nav><!-- seo-links:end -->\n`;
index=index.replace('</body>',links+'</body>');
fs.writeFileSync(indexPath,index);
const readmePath=path.join(ROOT,'README.md'); let readme=fs.existsSync(readmePath)?fs.readFileSync(readmePath,'utf8'):'';
readme=readme.replace(/<!-- seo-readme:start -->[\s\S]*?<!-- seo-readme:end -->\n?/,'');
readme+=`\n<!-- seo-readme:start -->\n## SEO 静态页\n\n每个条目都有独立静态页（/inspo/、/ux-bites/、/app-recap/<年份>/、/motion/），另有 robots.txt 与 sitemap.xml。新增条目后重新生成：运行 \`node tools/generate-seo-pages.mjs\`（会合并线上 /api/content 的最新 Inspo / UX Bites 条目；离线加 \`--offline\`），然后提交生成的文件。推送生成脚本或在 Actions 里手动运行 “Generate SEO pages” 工作流也会自动生成并提交。\n<!-- seo-readme:end -->\n`;
fs.writeFileSync(readmePath,readme);
console.log('counts',counts,'total entries',entries.length,'sitemap urls',sitemap.length);
