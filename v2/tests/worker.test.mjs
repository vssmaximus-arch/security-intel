// Run: node v2/tests/worker.test.mjs
import fs from 'fs'; import os from 'os'; import path from 'path';
const TMP = path.join(os.tmpdir(), 'infohub-worker-test.mjs');
fs.writeFileSync(TMP,fs.readFileSync(new URL('../../Worker.js', import.meta.url),'utf8')+'\nexport {extractCountryFromText as x,_isCountryCentre as c,_siteCityInText as s,_repairLocation as r,parseRssAtom as p,_tooOld as o,_travelDue as d,_aiClassifyBatch as b};');
const l=console.log;console.log=()=>{};const W=await import('file://' + TMP.replace(/\\/g, '/'));console.log=l;let ok=0,n=0;const t=(a,b,m)=>{n++;JSON.stringify(a)===JSON.stringify(b)?ok++:l('FAIL',m,a,b)};
t(W.x('elderly woman attacked'),null,'woman');t(W.x('Riots in Nigeria'),'nigeria','nigeria');t(W.x('fire in it for us'),null,'in');t(W.x('US and UK agree'),'united states','US');t(W.s('Two shot in Sydney')?.country,'AU','sydney');t(W.s('Riyadh attacked')?.name,'Dell Riyadh','riyadh');
const m={title:'Australian bushfire in Australia',lat:-25.274398,lng:133.775136,distance_km:1749,nearest_site_name:'Dell Melbourne',region:'Global',country:'GLOBAL',category:'NATURAL_HAZARD'};W.r(m);t([m.distance_km,m.region,m.country],[undefined,'APJC','Australia'],'repair');
const w={title:'Woman wins award',lat:21.512583,lng:55.923255,region:'Global',country:'GLOBAL'};W.r(w);t([w.lat,w.region],[0,'Global'],'false Oman cleared');
const feed=d=>`<item><title>A</title><link>https://a.b/c</link>${d}</item>`,when=d=>W.p(feed(d))[0].time;
t(when('<pubDate>Wed, 08 Apr 2026 07:00:00 GMT</pubDate>'),'2026-04-08T07:00:00.000Z','publish date kept');t(when('<pubDate><![CDATA[Tue, 22 Dec 26 12:00:00 +0000]]></pubDate>'),'2026-12-22T12:00:00.000Z','short year');t(when('<dc:date>2026-12-01T00:00:00Z</dc:date>'),'2026-12-01T00:00:00.000Z','dc:date');t(when(''),null,'no date is not today');
const ago=d=>new Date(Date.now()-d*864e5).toISOString();t([W.o(ago(8),'https://x.com/rss'),W.o(ago(2),'https://x.com/rss'),W.o(ago(20),'https://news.google.com/rss/search?q=Dell'),W.o(ago(40),'https://news.google.com/rss/search?q=Dell')],[true,false,false,true],'age limits');
const kv=v=>({INTEL_KV:{get:async(k,o)=>o&&(o==='json'||o.type==='json')?v:JSON.stringify(v)}});
t([await W.d(kv({updated_at:ago(0.5),source:'x'})),await W.d(kv({updated_at:ago(1),source:'x'})),await W.d(kv(null)),await W.d(kv({updated_at:ago(0),source:'fallback_static'}))],[false,true,true,true],'travel once a day');
const jp={title:'\u6771\u4eac\u3067\u7206\u767a',summary:''};const real=globalThis.fetch;let en=null;globalThis.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({r:[{i:0,category:'CYBER_SECURITY',severity:3,title:en}]})}]}}]}),{status:200,headers:{'content-type':'application/json'}});
const e2={GEMINI_API_KEY:'test',...kv(null)};await W.b(e2,[jp]);const first=jp.ai;en='Explosion reported in Tokyo';await W.b(e2,[jp]);globalThis.fetch=real;t([first,jp.title,jp.ai>0],[undefined,en,true],'asks again for the English headline');
l(`[WORKER-TEST] Results: ${ok}/${n} passed`);process.exit(ok===n?0:1)
