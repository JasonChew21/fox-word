import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

// Only ship the standalone pond. The old Vite project, API sources and game
// assets stay in the repository. Do not copy the old public/ tree to Vercel.
const here = new URL('./', import.meta.url);
const out = new URL('../dist/tide/', here);
const source = await readFile(new URL('tide.html',here),'utf8');
assert(source.includes('<title>潮生</title>') && source.includes('data-letter=""'));
assert(!source.includes('/Users/') && !source.includes('/private/tmp/'));
const assets = {};
await mkdir(new URL('textures/',out),{recursive:true});
for (const name of ['pool','lagoon','koi','pearl','mantle','plume','talon','dragon']) {
  const data = await readFile(new URL('textures/'+name+'.webp',here));
  const stamp = createHash('sha256').update(data).digest('hex').slice(0,12);
  const address = 'textures/'+name+'-'+stamp+'.webp';
  assets[name] = '/' + address;
  await writeFile(new URL(address,out),data);
}
const placeholder = async key => 'data:image/webp;base64,' +
  (await readFile(new URL('textures/'+key+'-preview.webp',here))).toString('base64');
const head = `<title>潮生 · BitFox</title>
<meta name="description" content="划水引鲤，画圆唤龙。写下一至四个字，让池里的游鱼替你落笔。">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BitFox">
<meta property="og:title" content="潮生 · 画圆唤龙">
<meta property="og:description" content="一池流光，两尾锦鲤。画个圈，看看水下藏着什么。">
<meta property="og:image" content="https://bitfox.me/tide-cover.jpg">
<meta property="og:image:width" content="1920">
<meta property="og:image:height" content="1080">
<meta property="og:image:alt" content="青碧莲塘中，朱白双鲤绕一颗明珠游动">
<meta property="og:url" content="https://bitfox.me/">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://bitfox.me/">
<link rel="icon" type="image/svg+xml" href="/koi.svg">`;
// The original inline script is preserved byte for byte. Keeping network
// metadata out of its embedded template keeps exported letters offline.
const page = source.replace('<script>', () => "<script data-textures='" + JSON.stringify(assets) + "'>").replace('<title>潮生</title>', () => head)
  .replace('</style>', `
.dawn{background:linear-gradient(#02172545,#02172545),url("${await placeholder('lagoon')}") center / 100% 100% no-repeat,#021725;transition-duration:.38s;pointer-events:auto}
@media(max-aspect-ratio:91/100){.dawn{background-image:linear-gradient(#02172545,#02172545),url("${await placeholder('pool')}")}}
.ready .dawn{pointer-events:none}
.dawn span{margin-top:-3vh}
@media(prefers-reduced-motion:no-preference){
  .dawn span::before{content:"";display:block;height:100%;border:1px solid #ffe0a4;
    border-radius:50%;animation:beckon 2s .45s ease-out infinite}
  .ready .dawn span::before{animation:none;display:none}
  @keyframes beckon{from{opacity:.66;transform:scale(1)}to{opacity:0;transform:scale(8)}}
}
</style>`);
assert(page.endsWith(source.slice(source.indexOf('<script>') + 8)));
assert(Buffer.byteLength(page) < 420000,'Initial HTML exceeded mobile budget');
await writeFile(new URL('index.html',out),page);
for (const name of ['koi.svg','tide-cover.jpg','404.html']) {
  await copyFile(new URL(name,here),new URL(name,out));
}
console.log('BitFox / 潮生 ·',Buffer.byteLength(page),'bytes');
