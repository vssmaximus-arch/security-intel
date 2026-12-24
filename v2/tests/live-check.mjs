// Runs the whole Worker with real AI and real feeds. Storage is in memory and emails are blocked, so nothing live changes.
// Run: GEMINI_API_KEY=... GROQ_API_KEY=... node v2/tests/live-check.mjs
import fs from 'fs'; import os from 'os'; import path from 'path';
const say = console.log, rows = [], LIVE = 'https://osinfohub.vssmaximus.workers.dev/api';
const check = (name, ok, note = '') => { rows.push([name, ok, note]); say(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${String(note).replace(/\s+/g, ' ').slice(0, 230)}`); };
const real = globalThis.fetch; let ext = [], ai = {}, mails = 0, puts = 0;
const G = process.env.GEMINI_API_KEY, Q = process.env.GROQ_API_KEY;
// 1. What do these keys allow?
if (G) { const r = await real('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': G } }); const d = await r.json().catch(() => ({})); const m = (d.models || []).filter(x => (x.supportedGenerationMethods || []).includes('generateContent')).map(x => x.name.replace('models/', '')); check('Gemini key works', r.ok, 'HTTP ' + r.status); say('GEMINI MODELS: ' + m.filter(x => /flash|gemini-4/.test(x) && !/image|tts|live|audio/.test(x)).join(', ')); } else check('Gemini key present', false);
if (Q) { const r = await real('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + Q } }); const d = await r.json().catch(() => ({})); check('Groq key works', r.ok, 'HTTP ' + r.status); say('GROQ MODELS: ' + (d.data || []).map(x => x.id).join(', ')); } else check('Groq key present', false);
if (G) for (const m of (process.env.TRY_MODELS || 'gemini-3.5-flash-lite,gemini-3.8-flash,gemini-4-hydrogen').split(',')) { const t = Date.now(); try { const r = await real(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': G }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with the single word working.' }] }], generationConfig: { maxOutputTokens: 1000 } }), signal: AbortSignal.timeout(30000) }); const d = await r.json().catch(() => ({})); say(`TRY ${m}: HTTP ${r.status} in ${Date.now() - t} ms, ${d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || d.error?.message?.slice(0, 140) || 'no text'}`); } catch (e) { say(`TRY ${m}: no answer in 30 seconds`); } }
if (Q) for (const m of ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']) { const r = await real('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Q }, body: JSON.stringify({ model: m, reasoning_effort: 'low', max_tokens: 500, messages: [{ role: 'user', content: 'Reply with the single word working.' }] }) }); const d = await r.json().catch(() => ({})); say(`TRY ${m}: HTTP ${r.status}, ${d.choices?.[0]?.message?.content?.trim() || d.error?.message?.slice(0, 140)}, requests left ${r.headers.get('x-ratelimit-remaining-requests')} of ${r.headers.get('x-ratelimit-limit-requests')}`); }

// 2. Worker with in-memory storage
const store = new Map(), edge = new Map();
globalThis.caches = { default: { async match(r) { const h = edge.get(r.url); return h ? new Response(h) : undefined; }, async put(r, x) { edge.set(r.url, await x.text()); }, async delete(r) { return edge.delete(r.url); } } };
const KV = { async get(k, o) { const v = store.get(k); if (v === undefined) return null; return (typeof o === 'string' ? o : o?.type) === 'json' ? JSON.parse(v) : v; }, async put(k, v) { puts++; store.set(k, String(v)); }, async delete(k) { store.delete(k); }, async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; }, async getWithMetadata() { return { value: null, metadata: null }; } };
const seed = await (await real(LIVE + '/incidents')).json(); store.set('incidents', JSON.stringify(seed));
globalThis.fetch = async (u, o = {}) => {
  u = String(u.url || u); ext.push(new URL(u).hostname);
  if (u.includes('api.resend.com')) { mails++; return Response.json({ id: 'blocked' }); }
  if (u.includes('stream.aisstream.io')) return new Response('', { status: 403 }); // needs Cloudflare's own socket client
  const r = await real(u, { ...o, signal: AbortSignal.timeout(45000) });
  if (/generativelanguage|api\.groq/.test(u)) { const k = (u.match(/models\/([^:]+)/) || [])[1] || JSON.parse(o.body).model; (ai[k] = ai[k] || {})[r.status] = (ai[k][r.status] || 0) + 1; }
  return r;
};
const tmp = path.join(os.tmpdir(), 'infohub-live-check.mjs'); fs.writeFileSync(tmp, fs.readFileSync(new URL('../../Worker.js', import.meta.url), 'utf8'));
const errs = []; console.log = () => {}; console.error = (...a) => errs.push(a.join(' '));
const W = (await import('file://' + tmp)).default;
const env = { INTEL_KV: KV, GEMINI_API_KEY: G, GROQ_API_KEY: Q, RESEND_API_KEY: 'blocked', ALERT_EMAIL_TO: 'test@example.com', INGEST_SECRET: 'local-test', LOG_LEVEL: 'warn' };
const jobs = [], ctx = { waitUntil: p => jobs.push(Promise.resolve(p).catch(e => errs.push('background: ' + e.message))) }; const settle = async () => { while (jobs.length) await jobs.shift(); };
const now = Date.now, base = Math.floor(now() / 36e5) * 36e5 + 36e5;
for (const min of [0, 10, 20, 30, 40, 50]) {
  ext = []; puts = 0; const m0 = mails, off = base + min * 6e4 - now(); Date.now = () => now() + off;
  await W.scheduled({ scheduledTime: base + min * 6e4 }, env, ctx); await settle(); Date.now = now;
  check(`Schedule, minute ${min}`, ext.length > 5 && ext.length <= 1000 && mails - m0 <= 3 + 7, `${ext.length} outside requests (limit 1,000), ${puts} storage writes, ${mails - m0} emails`);
}
const inc = JSON.parse(store.get('incidents')), sorted = inc.filter(i => i.ai);
check('AI sorting', sorted.length >= 60, `${sorted.length} stories sorted in 6 runs`);
sorted.slice(0, 14).forEach(i => say(`   ${i.category} ${i.severity} ${i.region} ${i.country} | ${i.title.slice(0, 90)}`));
check('Regions filled in', inc.filter(i => i.region && i.region !== 'Global').length / inc.length > .35, inc.filter(i => i.region && i.region !== 'Global').length + ' of ' + inc.length);

// 3. Every endpoint
const J = async (name, p, ok, init) => { let r, s = '', d; const t = now(); try { r = await W.fetch(new Request('https://x/api/' + p, init), env, ctx); s = await r.text(); await settle(); try { d = JSON.parse(s); } catch { d = null; } let good = false; try { good = !!ok(d, r, s); } catch {} check(name, good, `HTTP ${r.status}, ${now() - t} ms, ${s.slice(0, 170)}`); } catch (e) { check(name, false, e.message); } return d; };
const post = b => ({ method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': 'tester' }, body: JSON.stringify(b) }), has = k => d => Array.isArray(d[k]) && d[k].length > 0, arr = k => d => Array.isArray(d[k]);
const today = new Date().toISOString().slice(0, 10), id = inc[0].id;
await J('Incidents', 'incidents', d => d.length > 100); await J('Proximity', 'proximity', arr('incidents')); await J('Status page', 'diag', d => d.ok);
await J('Ask AI', 'ai/chat', d => d.reply && !d.error && /\d|sydney|incident|report/i.test(d.reply), post({ messages: [{ role: 'user', content: 'In two sentences, what is the most serious incident in the feed right now?' }] }));
const t0 = now(), slow = () => now() - t0 < 45000; const br = await J('AI briefing', 'ai/briefing?window=24', d => d.briefing.length > 900 && ['What matters now', 'Near our sites', 'By region', 'Watch next'].every(x => d.briefing.includes(x)) && slow()); say('BRIEFING MODEL: ' + br?.model + ' in ' + (now() - t0) + ' ms'); say('BRIEFING: ' + String(br?.briefing || '').slice(0, 1500));
await J('AI briefing, APJC', 'ai/briefing?window=24&region=APJC', d => d.briefing.includes('Watch next'));
await J('AI country view', 'ai/country-risk?country=Ukraine', d => d.risk_level && d.risk_level !== 'UNKNOWN'); for (const c of ['Australia', 'India', 'Iran']) await J('AI country view: ' + c, 'ai/country-risk?country=' + c, d => d.risk_level && d.risk_level !== 'UNKNOWN'); await J('AI ranking', 'ai/rank?limit=5', has('items'));
await J('AI links between incidents', 'ai/correlate', (d, r) => r.status === 200 && !d.error); await J('AI escalation view', 'ai/escalation?country=Ukraine', (d, r) => r.status === 200 && !d.error); await J('AI regional mood', 'ai/sentiment', d => d.regions && Object.values(d.regions).some(x => x.count > 0)); await J('AI executive report', 'ai/exec-report', (d, r) => r.status === 200 && !d.error && !d.building);
await J('Travel advice', 'traveladvisories', d => d.advisories.length > 100); await J('Travel advice for one country', 'traveladvisories?country=Japan', d => d.advisory); await J('Airports', 'aviation/disruptions', has('disruptions')); await J('Aviation news', 'aviation/news', has('articles')); await J('Flight cancellations', 'aviation/cancellations', (d, r) => r.status === 200 && !d.error); await J('Aviation weather', 'weather/aviation', (d, r) => r.status === 200 && !d.error); await J('Airport status', 'airport-live?iata=SYD', (d, r) => r.status === 200);
let ac = []; try { ac = (await (await real('https://api.adsb.lol/v2/lat/-33.9/lon/151.2/dist/200')).json()).ac.filter(a => /^[A-Z]{3}\d/.test(a.flight || '')); } catch {} if (ac[0]) await J('Flight finder', 'logistics/track?icao24=' + ac[0].flight.trim(), d => d.states?.[0]?.latitude); else say('SKIP | Flight finder | no aircraft list available here');
await J('Shipping lanes', 'port-disruptions', d => d.chokepoints.length === 12 && d.chokepoints[0].traffic.ships_a_day > 5 && typeof d.chokepoints[0].reports_7d === 'number'); await J('Monitored ships', 'vessel/monitored', d => d.vessels.length && !JSON.stringify(d).includes('_mock')); await J('Ship posture admits no data', 'vessel/posture', d => d.posture.level === 'Unknown' || d.posture.total > 0); await J('Ship finder', 'vessel/lookup?name=EVER ACE', d => d.vesselName || d.vessel);
await J('Exploited vulnerabilities', 'threat-intel', has('kev')); await J('Dell mentions', 'threats-leaks', arr('cases')); await J('Country index', 'cii', has('items')); await J('Country signals', 'convergence', arr('alerts')); await J('Conflict events', 'conflict/events', arr('events')); await J('Disaster alerts', 'gdacs/rss', has('items')); await J('Weather and quakes', 'weather/disasters', arr('events')); await J('Israel alerts', 'oref/alerts', d => Array.isArray(d.active) && !d.error); await J('Radiation', 'radiation/sensors', d => Array.isArray(d.observations) && d.observations.every(o => /^sc-\d/.test(o.id))); await J('Public debt', 'debt/countries', has('countries')); await J('Live news list', 'live-news', has('items'));
for (const c of ['global', 'shares', 'currencies', 'commodities']) await J('Markets: ' + c, 'markets?cat=' + c, d => d.tiles.length > 2 && d.tiles.every(t => t.price > 0));
await J('Past days list', 'archive', d => d.includes(today) || d.length > 0); const day = [...store.keys()].filter(k => k.startsWith('archive_')).sort().pop()?.slice(8); await J('Past day', 'dailybrief?date=' + day, has('incidents')); await J('Webcams answer cleanly', 'webcams/list?country=AU', arr('webcams')); await J('Live stream', 'stream', (d, r, s) => s.includes('event: incidents'));
await J('Mark not useful', 'thumb/public', (d, r) => r.status === 200, post({ id, vote: 'down', title: inc[0].title })); await J('Hidden after marking', 'incidents', d => !d.some(i => i.id === id), { headers: { 'X-User-Id': 'tester' } }); await J('Still shown to others', 'incidents', d => d.some(i => i.id === id), { headers: { 'X-User-Id': 'someone' } }); await J('Mark useful', 'thumb/public', (d, r) => r.status === 200, post({ id: inc[1].id, vote: 'up', title: inc[1].title }));
await J('Acknowledge', 'acknowledge', (d, r) => r.status === 200, post({ id, user_name: 'Test', note: 'seen' })); await J('Admin refuses strangers', 'admin/ingest', (d, r) => r.status === 403 || r.status === 401, post({})); await J('Bad input handled', 'ai/chat', (d, r) => r.status === 400, { method: 'POST', body: 'not json' });
// 4. Backup AI
store.forEach((v, k) => { if (k.startsWith('briefing_')) store.delete(k); });
const save = globalThis.fetch; globalThis.fetch = async (u, o) => String(u.url || u).includes('generativelanguage') ? new Response('{}', { status: 429 }) : save(u, o);
await J('Backup AI takes over when Gemini is busy', 'ai/chat', d => d.reply && !d.error && /gpt-oss/.test(d.model), post({ messages: [{ role: 'user', content: 'Say hello.' }] }));
const b2 = await J('Backup AI writes the briefing', 'ai/briefing?window=8', d => d.briefing.includes('Watch next') && /gpt-oss/.test(d.model)); say('AI CALLS BY MODEL AND STATUS: ' + JSON.stringify(ai)); say('WARNINGS: ' + [...new Set(errs)].slice(0, 12).join(' || ').slice(0, 900));
const bad = rows.filter(r => !r[1]); say(`[LIVE-CHECK] Results: ${rows.length - bad.length}/${rows.length} passed${bad.length ? '. Failed: ' + bad.map(r => r[0]).join('; ') : ''}`); process.exit(bad.length ? 1 : 0);
