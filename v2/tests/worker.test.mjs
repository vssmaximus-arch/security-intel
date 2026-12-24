// Run: node v2/tests/worker.test.mjs
import fs from 'fs'; import os from 'os'; import path from 'path';
const TMP = path.join(os.tmpdir(), 'infohub-worker-test.mjs');
fs.writeFileSync(TMP,fs.readFileSync(new URL('../../Worker.js', import.meta.url),'utf8')+'\nexport {extractCountryFromText as x,_isCountryCentre as c,_siteCityInText as s,_repairLocation as r};');
const l=console.log;console.log=()=>{};const W=await import('file://' + TMP.replace(/\\/g, '/'));console.log=l;let ok=0,n=0;const t=(a,b,m)=>{n++;JSON.stringify(a)===JSON.stringify(b)?ok++:l('FAIL',m,a,b)};
t(W.x('elderly woman attacked'),null,'woman');t(W.x('Riots in Nigeria'),'nigeria','nigeria');t(W.x('fire in it for us'),null,'in');t(W.x('US and UK agree'),'united states','US');t(W.s('Two shot in Sydney')?.country,'AU','sydney');t(W.s('Riyadh attacked')?.name,'Dell Riyadh','riyadh');
const m={title:'Australian bushfire in Australia',lat:-25.274398,lng:133.775136,distance_km:1749,nearest_site_name:'Dell Melbourne',region:'Global',country:'GLOBAL',category:'NATURAL_HAZARD'};W.r(m);t([m.distance_km,m.region,m.country],[undefined,'APJC','Australia'],'repair');
const w={title:'Woman wins award',lat:21.512583,lng:55.923255,region:'Global',country:'GLOBAL'};W.r(w);t([w.lat,w.region],[0,'Global'],'false Oman cleared');
l(`[WORKER-TEST] Results: ${ok}/${n} passed`);process.exit(ok===n?0:1)
