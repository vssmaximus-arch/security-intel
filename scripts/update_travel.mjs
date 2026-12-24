// Reads the Australian Government's Smartraveller export once a day and saves it for the Worker. Free, no key.
// Run: node scripts/update_travel.mjs
import fs from 'fs';
const URL_ = 'https://www.smartraveller.gov.au/destinations-export', OUT = 'data/travel_official.json';
const KEEP = ['title', 'field_overall_advice_level', 'field_last_update', 'field_last_update_notes', 'field_url', 'changed'];
let rows;
for (let i = 1; i <= 3 && !rows; i++) {
  try {
    const r = await fetch(URL_, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; InfoHub)', Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json(), good = Array.isArray(d) ? d.filter(x => x && x.title && /precautions|caution|Reconsider|Do not travel/.test(x.field_overall_advice_level)) : [];
    if (good.length < 150) throw new Error('only ' + good.length + ' countries');
    rows = good.map(x => Object.fromEntries(KEEP.map(k => [k, String(x[k] ?? '')])));
  } catch (e) { console.log(`Try ${i} failed: ${e.message}`); if (i < 3) await new Promise(r => setTimeout(r, 20000)); }
}
if (!rows) { console.log('[TRAVEL] Kept the saved copy.'); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify({ source: URL_, fetched_at: new Date().toISOString(), rows }, null, 1) + '\n');
console.log(`[TRAVEL] Saved ${rows.length} countries.`);
