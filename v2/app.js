/* InfoHub v2 interface. Reads the existing Worker API; sends only the user's own useful / not useful votes. */
(function () {
  'use strict';
  var API = 'https://osinfohub.vssmaximus.workers.dev/api', C = window.InfoHubCore, SITES = window.INFOHUB_SITES;
  var REGIONS = [['ALL', 'Global', 'UTC', 'UTC'], ['AMER', 'AMER', 'Austin', 'America/Chicago'], ['EMEA', 'EMEA', 'Dublin', 'Europe/Dublin'], ['APJC', 'APJC', 'Sydney', 'Australia/Sydney'], ['LATAM', 'LATAM', 'São Paulo', 'America/Sao_Paulo']];
  var SEV = { 5: 'Critical', 4: 'High', 3: 'Medium', 2: 'Low' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var store = { get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  var S = { region: store.get('ih2_region', 'ALL'), view: 'overview', q: '', cat: '', sort: 'rel', sel: null, data: { shown: [], hidden: [], raw: 0 }, loaded: false, err: null, hiddenOpen: false, src: {}, brief: '' };
  var map, layer, cache = {}, rawFeed = [];

  // Every value from the network goes through h() before it reaches the page.
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function link(u, t) { u = safe(u); return u ? '<a href="' + h(u) + '" target="_blank" rel="noopener noreferrer">' + h(t) + '</a>' : h(t); }
  function ago(ts) { if (!ts) return 'time unknown'; var m = Math.round((Date.now() - ts) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; m = Math.round(m / 60); return m < 48 ? m + ' h ago' : Math.round(m / 24) + ' days ago'; }
  function cut(s, n) { s = String(s || ''); return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '\u2026'; }
  function dislikes() { try { var a = JSON.parse(store.get('osinfohub_disliked_ids', '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function uid() { var u = store.get('osinfohub_user_id', ''); if (!u) { u = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); store.set('osinfohub_user_id', u); } return u; }

  function get(path) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 30000);
    return fetch(API + path, { signal: ctl.signal }).then(function (r) { if (!r.ok) throw new Error('The service answered with error ' + r.status); return r.json(); })
      .then(function (d) { S.src[path.split('?')[0]] = { ok: true, at: Date.now() }; return d; }, function (e) { S.src[path.split('?')[0]] = { ok: false, at: Date.now(), msg: e.name === 'AbortError' ? 'No answer within 30 seconds' : (e.message || 'Could not connect') }; throw e; })
      .finally(function () { clearTimeout(t); status(); });
  }
  function cached(path) { var c = cache[path]; if (c && Date.now() - c.at < 3e5) return c.p; var p = get(path); cache[path] = { at: Date.now(), p: p }; p.catch(function () { delete cache[path]; }); return p; }

  function load() {
    return get('/incidents').then(function (d) { rawFeed = Array.isArray(d) ? d : []; S.err = null; S.loaded = true; rebuild(); }, function (e) { S.err = e; S.loaded = true; })
      .then(function () { status(); regions(); if (S.view === 'overview') { list(); pins(); } else if (S.view === 'cyber') render(); });
  }
  function rebuild() { S.data = C.process(rawFeed, SITES, { disliked: dislikes() }); }
  function newest() { return S.data.shown.concat(S.data.hidden).reduce(function (m, i) { return Math.max(m, i.ts); }, 0); }
  function physical() { return S.data.shown.filter(function (i) { return i.cat !== 'cyber'; }); }
  function inRegion(i) { return S.region === 'ALL' || i.loc.region === S.region; }
  function filtered() {
    var q = S.q.toLowerCase(), a = physical().filter(function (i) { return inRegion(i) && (!S.cat || i.cat === S.cat) && (!q || (i.title + ' ' + i.source + ' ' + (i.loc.country || '') + ' ' + i.loc.sites.map(function (s) { return s.name; }).join(' ')).toLowerCase().indexOf(q) >= 0); });
    return S.sort === 'new' ? a.sort(function (x, y) { return y.ts - x.ts; }) : a;
  }

  function status() {
    var b = $('#status'), bad = Object.keys(S.src).filter(function (k) { return !S.src[k].ok; }).length, n = newest(), old = n && Date.now() - n > 2 * 36e5;
    var s = !S.loaded ? '' : S.err ? 'bad' : (bad || old) ? 'warn' : 'ok';
    b.dataset.s = s; var t = !S.loaded ? 'Connecting' : S.err ? 'Feed unavailable' : 'Updated ' + ago(n); $('span', b).textContent = t; b.setAttribute('aria-label', 'Data status: ' + t);
  }
  function regions() {
    var p = physical();
    $('#regions').innerHTML = REGIONS.map(function (r) {
      var n = p.filter(function (i) { return r[0] === 'ALL' || i.loc.region === r[0]; }).length;
      return '<button type="button" data-r="' + r[0] + '" aria-pressed="' + (S.region === r[0]) + '"><b>' + r[1] + '</b><small data-tz="' + r[3] + '" data-c="' + r[2] + '"></small><em aria-label="' + n + ' incidents">' + (S.loaded && !S.err ? n : '') + '</em></button>';
    }).join(''); clocks();
  }
  function clocks() { document.querySelectorAll('[data-tz]').forEach(function (e) { e.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: e.dataset.tz }) + ' ' + e.dataset.c; }); }

  function where(i) {
    if (i.loc.basis === 'exact') return i.loc.km + ' km from ' + i.loc.sites.map(function (s) { return s.name; }).join('') ;
    if (i.loc.sites.length) return i.loc.sites.map(function (s) { return s.name; }).slice(0, 2).join(', ');
    return i.loc.country || 'Location not stated';
  }
  function row(i) {
    var place = i.loc.sites.length ? '<span class="near">' + h(where(i)) + '</span>' : h(i.loc.country || 'Location not stated');
    return '<li><button class="item sev' + i.sev + '" type="button" data-id="' + h(i.id) + '" aria-current="' + (S.sel === i.id) + '"><span class="dot" role="img" aria-label="' + SEV[i.sev] + '"></span><span><strong>' + h(i.title) + '</strong><span class="meta">' + place + ', ' + h(C.CATEGORIES[i.cat].toLowerCase()) + '. ' + h(i.source) + (i.also.length ? ' and ' + i.also.length + ' more' : '') + ', ' + ago(i.ts) + '</span></span></button></li>';
  }
  function list() {
    var el = $('#list'); if (!el) return; var top = el.scrollTop;
    if (!S.loaded) { el.innerHTML = '<li class="empty"><b>Loading incidents</b>The feed is large, so this can take a few seconds.</li>'; return; }
    if (S.err) { el.innerHTML = '<li class="empty"><b>The incident feed did not load</b>Check your connection, then select Refresh.</li>'; return; }
    var a = filtered(), near = a.filter(function (i) { return i.loc.sites.length; }), rest = a.filter(function (i) { return !i.loc.sites.length; }), out = '';
    out += '<li class="group">In a city with a Dell site <span>' + near.length + '</span></li>' + (near.length ? near.map(row).join('') : '<li class="empty">Nothing reported in a site city for this selection.</li>');
    out += '<li class="group">Elsewhere <span>' + rest.length + '</span></li>' + (rest.length ? rest.slice(0, 150).map(row).join('') : '<li class="empty">No other incidents match. Clear the search or choose another region.</li>');
    var hid = S.data.hidden;
    out += '<li class="group">Filtered out <span><button class="btn" type="button" id="tog" aria-expanded="' + S.hiddenOpen + '">' + (S.hiddenOpen ? 'Hide' : 'Show') + ' ' + hid.length + '</button></span></li>';
    if (S.hiddenOpen) out += hid.slice(0, 200).map(function (i) { return '<li class="item" style="cursor:default"><span></span><span>' + link(i.link, i.title) + '<span class="meta" style="display:block">' + h(i.why) + '. ' + h(i.source) + '</span></span></li>'; }).join('');
    el.innerHTML = out; el.scrollTop = top;
  }

  function overview() {
    $('#main').innerHTML = '<div class="desk"><section class="col" aria-label="Incidents"><div class="bar"><input id="q" type="search" placeholder="Search incidents, places or sources" aria-label="Search incidents" value="' + h(S.q) + '"><select id="cat" aria-label="Type"><option value="">All types</option>' +
      Object.keys(C.CATEGORIES).filter(function (k) { return k !== 'cyber'; }).map(function (k) { return '<option value="' + k + '"' + (S.cat === k ? ' selected' : '') + '>' + C.CATEGORIES[k] + '</option>'; }).join('') +
      '</select><select id="sort" aria-label="Order"><option value="rel">Most relevant</option><option value="new"' + (S.sort === 'new' ? ' selected' : '') + '>Newest</option></select></div><ul class="list" id="list"></ul></section><section class="stage" aria-label="Map"><div id="map"></div><div class="key">' +
      [5, 4, 3, 2].map(function (s) { return '<span class="sev' + s + '"><i class="dot"></i>' + SEV[s] + '</span>'; }).join('') + '<span><i class="sq"></i>Dell site</span></div><div id="detail"></div></section></div>';
    mapInit(); list(); pins(); detail();
  }
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function mapInit() {
    map = null; if (!window.L) { $('#map').innerHTML = '<p class="empty"><b>The map did not load</b>Incidents are still listed.</p>'; return; }
    map = L.map('map', { center: [22, 20], zoom: 2, minZoom: 2, worldCopyJump: true, zoomControl: false }); L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_' + (document.documentElement.dataset.theme === 'light' ? 'Light' : 'Dark') + '_Gray_Base/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 12 }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }
  function pins() {
    if (!map) return; layer.clearLayers(); var ac = css('--accent'), groups = {};
    SITES.filter(function (s) { return S.region === 'ALL' || s.region === S.region; }).forEach(function (s) {
      L.marker([s.lat, s.lon], { keyboard: false, icon: L.divIcon({ className: '', iconSize: [9, 9], html: '<div style="width:9px;height:9px;border:2px solid ' + ac + '"></div>' }) }).bindTooltip(h(s.name) + (s.n > 1 ? ', ' + s.n + ' buildings' : '')).addTo(layer);
    });
    filtered().forEach(function (i) { if (i.loc.lat === null) return; var k = i.loc.lat + ',' + i.loc.lon; (groups[k] = groups[k] || []).push(i); });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k], mx = g.reduce(function (m, i) { return Math.max(m, i.sev); }, 0), first = g.filter(function (i) { return i.sev === mx; })[0], country = first.loc.basis === 'country';
      var m = L.circleMarker([first.loc.lat, first.loc.lon], { radius: Math.min(22, 7 + Math.sqrt(g.length) * 2.4), color: css('--s' + mx), weight: 2, dashArray: country ? '4 4' : null, fillColor: css('--s' + mx), fillOpacity: country ? .22 : .65 });
      m.bindTooltip('<b>' + h(country ? first.loc.country + ' (country level)' : where(first)) + '</b><br>' + (g.length > 1 ? g.length + ' incidents. Most severe: ' : '') + h(first.title)).on('click', function () { pick(first.id); }).addTo(layer);
    });
  }
  function find(id) { return S.data.shown.find(function (i) { return i.id === id; }); }
  function pick(id) { S.sel = id; document.querySelectorAll('.item[data-id]').forEach(function (b) { b.setAttribute('aria-current', b.dataset.id === id); }); detail(); var i = find(id); if (map && i && i.loc.lat !== null) map.setView([i.loc.lat, i.loc.lon], i.loc.basis === 'country' ? 4 : 8, { animate: !matchMedia('(prefers-reduced-motion: reduce)').matches }); }
  function detail() {
    var el = $('#detail'), i = S.sel && find(S.sel); if (!el) return; if (!i) { el.innerHTML = ''; return; }
    var basis = { exact: 'Position published by the source', city: 'City named in the headline', country: 'Country only. No distance to a site can be given', none: 'No place named in the headline' }[i.loc.basis];
    el.innerHTML = '<article class="detail" aria-labelledby="dh"><button class="btn x" type="button" id="close">Close</button><div class="in"><span class="chip sev' + i.sev + '"><i class="dot"></i>' + SEV[i.sev] + ', ' + h(C.CATEGORIES[i.cat].toLowerCase()) + '</span><h2 id="dh" tabindex="-1">' + h(i.title) + '</h2>' + (i.summary && i.summary !== i.title ? '<p>' + h(cut(i.summary, 500)) + '</p>' : '') +
      '<dl><dt>Where</dt><dd>' + h(where(i)) + '</dd><dt>Basis</dt><dd>' + basis + '</dd><dt>Source</dt><dd>' + h(i.source) + '</dd><dt>Received</dt><dd>' + h(i.ts ? new Date(i.ts).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : 'Unknown') + '</dd><dt>Why shown</dt><dd>' + h(i.why) + '</dd></dl>' +
      (i.also.length ? '<div><h3>Also reported by</h3><ul>' + i.also.slice(0, 6).map(function (a) { return '<li>' + link(a.link, a.source || 'Source') + '</li>'; }).join('') + '</ul></div>' : '') + '</div><footer>' + (i.link ? '<a class="btn main" style="text-decoration:none" target="_blank" rel="noopener noreferrer" href="' + h(i.link) + '">Open source</a>' : '') + '<button class="btn" type="button" data-vote="up">Useful</button><button class="btn" type="button" data-vote="down">Not useful</button></footer></article>';
    $('#dh').focus({ preventScroll: true });
  }
  var tt; function toast(t, undo) { var e = $('#toast'); e.textContent = t; if (undo) { var b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = function () { undo(); e.textContent = ''; }; e.appendChild(b); } clearTimeout(tt); tt = setTimeout(function () { e.textContent = ''; }, 6000); }
  function vote(dir) {
    var i = find(S.sel); if (!i) return;
    var send = function () { return fetch(API + '/thumb/public', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': uid() }, body: JSON.stringify({ id: i.id, vote: dir, title: i.title, summary: i.summary, source: i.source, link: i.link }) }).then(function (r) { if (!r.ok) throw 0; }).catch(function () { toast('Your vote was not sent. It still applies on this device.'); }); };
    if (dir === 'up') { send(); toast('Marked useful'); return; }
    // The vote is sent once the undo window closes, so Undo is a real undo.
    var timer = setTimeout(send, 6000); store.set('osinfohub_disliked_ids', JSON.stringify([i.id].concat(dislikes()).slice(0, 500))); S.sel = null; rebuild(); regions(); list(); pins(); detail();
    toast('Marked not useful and hidden', function () { clearTimeout(timer); store.set('osinfohub_disliked_ids', JSON.stringify(dislikes().filter(function (x) { return String(x) !== i.id; }))); rebuild(); regions(); list(); pins(); });
  }

  function page(title, intro, extra) { $('#main').innerHTML = '<div class="page"><div class="head"><div><h1>' + title + '</h1><p>' + intro + '</p></div>' + (extra || '') + '</div><div id="body"><p class="empty">Loading</p></div></div>'; }
  function fill(view, html) { if (S.view === view && $('#body')) $('#body').innerHTML = html; }
  function fail(view, what) { return function () { fill(view, '<div class="note"><b>' + what + ' did not load.</b> Select Refresh to try again.</div>'); }; }
  function table(heads, rows, none) { return rows.length ? '<div class="sheet"><table><thead><tr>' + heads.map(function (x) { return '<th scope="col">' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : '<div class="sheet"><p class="empty">' + none + '</p></div>'; }

  function travel() {
    page('Travel advisories', 'Australian Government Smartraveller levels, highest first. Always confirm on smartraveller.gov.au before approving travel.', '<input class="ctl" id="tq" type="search" placeholder="Find a country" aria-label="Find a country">');
    cached('/traveladvisories').then(function (d) {
      var L4 = { 1: 'Normal precautions', 2: 'High degree of caution', 3: 'Reconsider travel', 4: 'Do not travel' }, isos = {}; SITES.forEach(function (s) { isos[s.country] = 1; });
      var a = (d.advisories || []).filter(function (x) { return x.country; }).sort(function (x, y) { return (y.level || 0) - (x.level || 0) || String(x.country).localeCompare(y.country); });
      var draw = function (q) { fill('travel', table(['Country', 'Level', 'Dell site', 'Advice'], a.filter(function (x) { return String(x.country).toLowerCase().indexOf(q) >= 0; }).map(function (x) { return '<tr><td><b>' + h(x.country) + '</b></td><td><span class="lvl lvl' + (+x.level || 0) + '">' + (+x.level || '') + ' ' + h(L4[x.level] || 'Not stated') + '</span></td><td>' + (isos[x.country_code] ? 'Yes' : '') + '</td><td>' + h(cut(x.text, 260)) + '</td></tr>'; }), 'No country matches that search.')); };
      draw(''); var t = $('#tq'); if (t) t.oninput = function () { draw(t.value.trim().toLowerCase()); };
    }).catch(fail('travel', 'Travel advisories'));
  }
  function transport() {
    page('Airports and ports', 'Known airport closures and security restrictions, plus shipping and freight disruption from the incident feed.');
    cached('/aviation/disruptions').then(function (d) {
      var air = (d.disruptions || []).map(function (x) { var standing = /ONGOING/.test(x.source_type || ''); return '<tr><td class="n"><b>' + h(x.iata) + '</b></td><td>' + h(x.airport_name) + '<div class="meta">' + h([x.city, x.country].filter(Boolean).join(', ')) + '</div></td><td>' + h(x.ai_summary) + '</td><td>' + (standing ? 'Standing entry. Confirm before relying on it' : link(x.link, 'Live report')) + '</td></tr>'; });
      var sup = S.data.shown.filter(function (i) { return (i.cat === 'supply' || i.cat === 'transport') && inRegion(i); }).map(function (i) { return '<tr><td class="n"><span class="chip sev' + i.sev + '"><i class="dot"></i>' + SEV[i.sev] + '</span></td><td>' + link(i.link, i.title) + '<div class="meta">' + h(i.source) + ', ' + ago(i.ts) + '</div></td><td>' + h(where(i)) + '</td></tr>'; });
      fill('transport', '<div style="display:grid;gap:24px"><div class="note"><b>Vessel tracking is switched off here.</b> The current service returns sample ships, not live positions, so they are not shown.</div><section><h2 style="margin-bottom:10px">Shipping, freight and travel disruption</h2>' + table(['Severity', 'Report', 'Place'], sup, 'No disruption reported for this region.') + '</section><section><h2 style="margin-bottom:10px">Airports</h2>' + table(['Code', 'Airport', 'Situation', 'Evidence'], air, 'No airport restrictions listed.') + '</section></div>');
    }).catch(fail('transport', 'Airport information'));
  }
  function cyber() {
    page('Cyber', 'Vulnerabilities confirmed as exploited by CISA, and cyber news kept apart from physical security.');
    cached('/threat-intel').catch(function () { return null; }).then(function (d) {
      var kev = ((d && d.kev) || []).map(function (k) { return '<tr><td class="n">' + link('https://nvd.nist.gov/vuln/detail/' + encodeURIComponent(k.cveID), k.cveID) + '</td><td><b>' + h(k.vendorProject + ' ' + k.product) + '</b><div class="meta">' + h(cut(k.shortDescription, 190)) + '</div></td><td class="n">' + h(k.dateAdded) + '</td></tr>'; });
      var news = S.data.shown.filter(function (i) { return i.cat === 'cyber'; }).map(function (i) { return '<tr><td>' + link(i.link, i.title) + '</td><td>' + h(i.source) + '</td><td class="n">' + ago(i.ts) + '</td></tr>'; });
      fill('cyber', '<div style="display:grid;gap:24px"><section><h2 style="margin-bottom:10px">Known exploited vulnerabilities</h2>' + (d ? table(['CVE', 'Product', 'Added'], kev, 'No recent additions.') : '<div class="note"><b>The CISA list did not load.</b> Select Refresh to try again.</div>') + '</section><section><h2 style="margin-bottom:10px">News</h2>' + table(['Headline', 'Source', 'Received'], news, 'No cyber news in the feed.') + '</section></div>');
    });
  }
  function mentions() {
    page('Dell mentions', 'Public web reports that name Dell: layoffs, leaks and breaches. These are unverified and need checking at the source.');
    cached('/threats-leaks').then(function (d) { fill('mentions', table(['Report', 'Type', 'First seen'], (d.cases || []).map(function (c) { return '<tr><td>' + link((c.source_links || [])[0], c.title) + '</td><td>' + h(c.category) + '</td><td class="n">' + h(String(c.first_seen || '').slice(0, 10)) + '</td></tr>'; }), 'No reports naming Dell at the moment.')); }).catch(fail('mentions', 'Dell mentions'));
  }
  function briefing() {
    page('Briefing', 'A one-page summary built from the filtered incidents. Print it, or save it as a PDF from the print window.', '<div style="display:flex;gap:8px;flex-wrap:wrap"><select class="ctl" id="day" aria-label="Day"><option value="">Latest 48 hours</option></select><button class="btn" id="copy" type="button">Copy text</button><button class="btn main" id="print" type="button">Print</button></div>');
    cached('/archive').then(function (a) { var s = $('#day'); if (!s || !Array.isArray(a)) return; a.slice().sort().reverse().forEach(function (d) { if (/^\d{4}-\d\d-\d\d$/.test(d)) { var o = document.createElement('option'); o.value = d; o.textContent = d; s.appendChild(o); } }); s.value = S.brief; }).catch(function () { toast('Past days could not be listed'); });
    var draw = function (items, label) {
      var a = items.filter(function (i) { return i.cat !== 'cyber' && inRegion(i); }), near = a.filter(function (i) { return i.loc.sites.length; }).slice(0, 10), rest = a.filter(function (i) { return !i.loc.sites.length && i.sev >= 4; }).slice(0, 12);
      var li = function (i) { return '<li>' + link(i.link, i.title) + '<div class="meta">' + SEV[i.sev] + '. ' + h(where(i)) + '. ' + h(i.source) + '</div></li>'; };
      fill('briefing', '<article class="brief" id="paper"><header><h1>Security briefing</h1><p class="meta">' + h(label) + ', ' + h(S.region === 'ALL' ? 'all regions' : S.region) + '</p></header><p>' + a.length + ' relevant incidents, ' + a.filter(function (i) { return i.loc.sites.length; }).length + ' in a city with a Dell site.</p><section><h2>In site cities</h2>' + (near.length ? '<ul>' + near.map(li).join('') + '</ul>' : '<p>Nothing reported.</p>') + '</section><section><h2>High and critical elsewhere</h2>' + (rest.length ? '<ul>' + rest.map(li).join('') + '</ul>' : '<p>Nothing reported.</p>') + '</section><p class="meta">Selected by keyword rules from public news. Not verified by an analyst.</p></article>');
    };
    if (!S.brief) { if (S.loaded && !S.err) draw(S.data.shown, new Date().toLocaleDateString('en-AU', { dateStyle: 'long' })); else if (S.err) fail('briefing', 'The incident feed')(); return; }
    var day = S.brief; cached('/dailybrief?date=' + day).then(function (d) { if (S.brief !== day) return; draw(C.process(d.incidents || [], SITES, { disliked: dislikes(), now: Date.parse(day + 'T23:59:59Z') }).shown, day); }).catch(fail('briefing', 'That day'));
  }
  function health() {
    var c = S.data, names = { '/incidents': 'Incident feed', '/traveladvisories': 'Travel advisories', '/aviation/disruptions': 'Airports', '/threat-intel': 'Exploited vulnerabilities', '/threats-leaks': 'Dell mentions', '/archive': 'Archive', '/dailybrief': 'Past briefings' }, unk = rawFeed.filter(function (i) { return i.category === 'UNKNOWN'; }).length;
    $('#health').innerHTML = '<h2 id="health-h">Data status</h2><table><tbody>' + Object.keys(S.src).map(function (k) { var s = S.src[k]; return '<tr><td>' + h(names[k] || k) + '</td><td>' + (s.ok ? 'Working' : h(s.msg)) + '</td><td>' + ago(s.at) + '</td></tr>'; }).join('') + '</tbody></table><p>' + c.raw + ' items received, ' + c.hidden.length + ' filtered out, ' + c.shown.length + ' shown after merging duplicates.</p>' + (rawFeed.length && unk / rawFeed.length > .3 ? '<p class="note" style="margin-top:14px"><b>AI sorting is not keeping up.</b> The service left ' + Math.round(unk / rawFeed.length * 100) + '% of items uncategorised. This page sorts them with keyword rules instead.</p>' : '') + '<p style="margin-top:16px"><button class="btn main" type="button" id="hclose">Close</button></p>';
    $('#health').showModal();
  }

  var VIEWS = { overview: overview, travel: travel, transport: transport, cyber: cyber, mentions: mentions, briefing: briefing };
  function render() { if (map) { map.remove(); map = null; } document.querySelectorAll('#nav a').forEach(function (a) { if (a.hash === '#' + S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); VIEWS[S.view](); }
  function route() { var v = location.hash.slice(1); if (v === 'main') return; S.view = VIEWS[v] ? v : 'overview'; render(); $('#main').scrollTop = 0; }
  function theme(t) { document.documentElement.dataset.theme = t; $('#theme').textContent = t === 'light' ? 'Dark' : 'Light'; store.set('ih2_theme', t); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.r) { S.region = t.dataset.r; store.set('ih2_region', S.region); regions(); if (S.view === 'overview') { list(); pins(); } else render(); }
    else if (t.dataset.id) pick(t.dataset.id);
    else if (t.dataset.vote) vote(t.dataset.vote);
    else if (t.id === 'close') { var id = S.sel; S.sel = null; detail(); document.querySelectorAll('.item[data-id]').forEach(function (b) { if (b.dataset.id === id) { b.setAttribute('aria-current', 'false'); b.focus(); } }); }
    else if (t.id === 'tog') { S.hiddenOpen = !S.hiddenOpen; list(); }
    else if (t.id === 'theme') { theme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'); if (S.view === 'overview') render(); }
    else if (t.id === 'refresh') { cache = {}; t.disabled = true; t.textContent = 'Refreshing'; load().then(function () { if (S.view !== 'overview') render(); }).finally(function () { t.disabled = false; t.textContent = 'Refresh'; }); }
    else if (t.id === 'status') health(); else if (t.id === 'hclose') $('#health').close();
    else if (t.id === 'print') window.print();
    else if (t.id === 'copy') { var p = $('#paper'); if (p) navigator.clipboard.writeText(p.innerText).then(function () { toast('Briefing copied'); }, function () { toast('Copying is blocked in this browser'); }); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'q') { S.q = e.target.value.trim(); list(); pins(); } });
  document.addEventListener('change', function (e) { var t = e.target; if (t.id === 'cat') { S.cat = t.value; list(); pins(); } else if (t.id === 'sort') { S.sort = t.value; list(); } else if (t.id === 'day') { S.brief = t.value; render(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.sel && $('#close')) $('#close').click(); });
  window.addEventListener('hashchange', route);
  theme(store.get('ih2_theme', 'dark')); regions(); route();
  load().then(function () { if (S.view === 'briefing' || S.view === 'transport') render(); });
  setInterval(function () { clocks(); status(); }, 15000); setInterval(function () { if (!document.hidden) load(); }, 10 * 6e4);
})();
