/* InfoHub v2 panels: crisis watch, cyber attacks, airports, shipping, live TV, markets, assistant. */
(function () {
  'use strict';
  var I = window.IH2, S = I.S, C = I.C, $ = I.$, h = I.h, link = I.link, table = I.table, page = I.page, fill = I.fill, cached = I.cached, ago = I.ago;
  var names; try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { names = null; }
  function cname(iso) { try { return names ? names.of(iso) : iso; } catch (e) { return iso; } }
  function sec(title, note, body) { return '<section><h2>' + title + '</h2>' + (note ? '<p class="hint">' + note + '</p>' : '') + body + '</section>'; }
  function slot(id, title, note) { return sec(title, note, '<div id="' + id + '"><p class="empty">Loading</p></div>'); }
  function put(id, html) { var e = document.getElementById(id); if (e) e.innerHTML = html; }
  function bad(id, what) { return function () { put(id, '<div class="note"><b>' + what + ' did not load.</b> Select Refresh to try again.</div>'); }; }
  function sev(n) { return '<span class="chip sev' + n + '"><i class="dot"></i>' + I.SEV[n] + '</span>'; }
  function stack(html) { return '<div class="stack">' + html + '</div>'; }

  // Small maps inside pages. Old ones are removed before a page is drawn again.
  var minis = []; function clearMinis() { minis.forEach(function (m) { try { m.remove(); } catch (e) { /* already gone */ } }); minis = []; }
  function mini(id, pts) {
    if (!window.L || !document.getElementById(id)) return; var m = I.worldMap(id, { position: 'topleft', wheel: false, region: I.place() }); minis.push(m);
    pts.forEach(function (p) { L.circleMarker([p.lat, p.lon], { radius: p.r || 9, color: p.ship ? I.css('--accent') : I.css('--s' + (p.sev || 3)), weight: 2, fillOpacity: p.ship ? 1 : .4 }).bindTooltip(p.tip).addTo(m); });
    m.setTaken(pts.map(function (p) { return { lat: p.lat, lon: p.lon, r: p.r || 9 }; }));
  }

  /* Crisis watch */
  function pressure() {
    var by = {}, W = { conflict: 3, violence: 3, unrest: 2, hazard: 2, infra: 1, transport: 1, labour: 1, supply: 1, health: 1 };
    S.data.shown.forEach(function (i) { if (!W[i.cat] || i.sev < 3 || !i.loc.country || !I.inRegion(i) || Date.now() - i.ts > 48 * 36e5) return; var b = by[i.loc.country] = by[i.loc.country] || { c: i.loc.country, n: 0, s: 0, max: 0, cats: {}, top: i }; b.n += 1 + i.also.length; b.s += W[i.cat] * i.sev; b.cats[i.cat] = 1; if (i.sev > b.max) { b.max = i.sev; b.top = i; } });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 15);
  }
  /* Pattern map: groups of related reports, and how they grow day by day */
  var T = { back: 0, sel: 0, timer: null }, TREND = { rising: ['Rising', '--s5'], 'new': ['New in 24 hours', '--s4'], steady: ['Steady', '--s3'], easing: ['Easing', '--s2'] };
  function stopPlay() { clearInterval(T.timer); T.timer = null; var b = document.getElementById('pplay'); if (b) b.textContent = 'Play 7 days'; }
  function patternAt() { var at = Date.now() - T.back * 864e5; return C.patterns(S.data.shown.filter(I.inRegion), I.sites, at); }
  function pname(p) { return p.kind + ' in ' + (p.places.slice(0, 2).join(' and ') || 'one area') + (p.places.length > 2 ? ' and ' + (p.places.length - 2) + ' more' : ''); }
  function drawPatterns() {
    var el = document.getElementById('pmap'); if (!el || !window.L) return; var P = patternAt(), at = Date.now() - T.back * 864e5;
    if (!T.map || T.map.getContainer() !== el) { T.map = I.worldMap('pmap', { position: 'bottomright', wheel: false, region: I.place() }); minis.push(T.map); T.layer = L.layerGroup().addTo(T.map); }
    T.layer.clearLayers(); var used = [];
    // Faint dots: single reports that do not form a pattern yet
    S.data.shown.filter(function (i) { return I.inRegion(i) && i.loc.lat !== null && i.cat !== 'cyber' && i.cat !== 'political' && i.ts <= at && at - i.ts < 168 * 36e5; }).forEach(function (i) { L.circleMarker([i.loc.lat, i.loc.lon], { radius: 3.5, stroke: false, fillColor: I.css('--soft'), fillOpacity: .75 }).bindTooltip(h(i.title) + '<br>' + I.when(i)).addTo(T.layer); });
    P.slice(0, 12).forEach(function (p, n) {
      var c = I.css(TREND[p.trend][1]), sel = n === T.sel;
      L.circle([p.lat, p.lon], { radius: p.radius * 1000, color: c, weight: sel ? 3 : 1.5, fillColor: c, fillOpacity: sel ? .26 : .15 }).bindTooltip('<b>' + h(pname(p)) + '</b><br>' + p.reports + ' reports, ' + TREND[p.trend][0].toLowerCase()).on('click', function () { T.sel = n; drawPatterns(); }).addTo(T.layer);
      if (p.trend === 'rising' || p.trend === 'new') L.circle([p.lat, p.lon], { radius: p.radius * 1450, color: c, weight: 1, dashArray: '3 7', fill: false, interactive: false }).addTo(T.layer);
      var seq = p.items.slice().sort(function (a, b) { return a.ts - b.ts; }); L.polyline(seq.map(function (i) { return [i.loc.lat, i.loc.lon]; }), { color: c, weight: 1.4, dashArray: '2 5', interactive: false }).addTo(T.layer);
      seq.forEach(function (i) { L.circleMarker([i.loc.lat, i.loc.lon], { radius: 5, color: c, weight: 2, fillColor: I.css('--panel'), fillOpacity: 1 }).bindTooltip(h(i.title) + '<br>' + I.when(i)).addTo(T.layer); });
      L.marker([p.lat, p.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'pnum', iconSize: [28, 28], html: '<b style="background:' + c + '">' + (n + 1) + '</b>' }) }).addTo(T.layer); used.push({ lat: p.lat, lon: p.lon, r: 15 });
    });
    I.sites.forEach(function (s) { L.circleMarker([s.lat, s.lon], { radius: 2.6, color: I.css('--accent'), weight: 1.5, fill: false, interactive: false }).addTo(T.layer); }); T.map.setTaken(used);
    var day = new Date(at); put('pday', T.back ? day.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Now'); var rg = document.getElementById('prange'); if (rg) rg.value = 6 - T.back;
    put('plist', P.length ? P.slice(0, 12).map(function (p, n) {
      var c = TREND[p.trend], ne = p.near; return '<li><button type="button" data-pat="' + n + '" aria-pressed="' + (n === T.sel) + '"><b class="pn" style="background:var(' + c[1] + ')">' + (n + 1) + '</b><span><strong>' + h(pname(p)) + '</strong><em style="color:var(' + c[1] + ')">' + c[0] + '</em><small>' + p.reports + ' reports from ' + p.sources + ' sources. ' + p.day + ' in the last day, ' + p.before + ' the day before.</small>' + (ne && (ne.wide || ne.km < 1000) ? '<small>Dell ' + h(ne.site.name) + (ne.wide ? ' is in the same country' : ' is ' + ne.km + ' km from the nearest report') + '.</small>' : '') + '</span></button>' +
        (n === T.sel ? '<ul>' + p.items.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, 6).map(function (i) { return '<li>' + link(i.link, i.title) + ' <small>' + h(i.source) + ', ' + I.when(i) + '</small></li>'; }).join('') + '</ul>' : '') + '</li>'; }).join('') : '<li class="empty">No pattern for this day and region. A pattern needs at least 3 related reports from 2 sources.</li>');
  }
  function crisis() {
    clearMinis(); T.map = null; T.sel = 0; T.back = 0; stopPlay();
    page('Crisis watch', 'Where separate reports are starting to form a pattern, and which Dell sites are close.');
    var p = pressure(), top = p.length ? p[0].s : 1;
    fill('crisis', stack(
      '<section class="pat"><div class="pmapw"><div id="pmap" role="img" aria-label="Map of patterns forming"></div><div class="pctl"><button class="btn" type="button" id="pplay">Play 7 days</button><input type="range" id="prange" min="0" max="6" step="1" value="6" aria-label="Day"><b id="pday">Now</b></div><div class="pkey">' + ['rising', 'new', 'steady', 'easing'].map(function (k) { return '<span><i style="background:var(' + TREND[k][1] + ')"></i>' + TREND[k][0] + '</span>'; }).join('') + '<span><i class="one"></i>Single report</span></div></div><div class="plw"><h2>Patterns forming</h2><ol id="plist"></ol></div></section>' +
      '<p class="hint">A pattern is 3 or more related reports, from at least 2 sources, close together within 7 days. More news coverage can make a place look busier. The history started on 24 December 2026, so the trend becomes more reliable over the following week.</p>' +
      sec('Countries under most pressure', 'Scored from the last 48 hours of reports: how many, how severe and what kind. More reporting raises a score, so treat it as a prompt to look closer.',
        table(['Country', 'Pressure', 'Reports', 'Most serious report', 'AI view'], p.map(function (b) { var k = Object.keys(b.cats).map(function (c) { return C.CATEGORIES[c].toLowerCase(); }); return '<tr><td><b>' + h(b.c) + '</b><div class="meta">' + h(k.join(', ')) + '</div></td><td><span class="meter sev' + b.max + '"><i style="width:' + Math.max(4, Math.round(b.s / top * 100)) + '%"></i></span></td><td class="n">' + b.n + '</td><td>' + link(b.top.link, b.top.title) + '</td><td><button class="btn" type="button" data-risk="' + h(b.c) + '">Assess</button></td></tr>'; }), 'No reports for this region.')) +
      slot('p-conv', 'Several sources agree', 'Countries where independent sources are reporting at the same time.') +
      slot('p-mood', 'Regional mood', 'An AI score of each region\u2019s reports. Higher means more serious.') +
      slot('p-conf', 'Conflict and humanitarian reports', 'From ReliefWeb, run by the United Nations.') +
      slot('p-gdacs', 'Disaster alerts', 'Orange and red alerts from GDACS. Green alerts have little expected impact and are left out.') +
      slot('p-oref', 'Israel civil defence alerts', 'Rocket and missile warnings from Home Front Command. Not a replacement for the official app.') +
      slot('p-rad', 'Radiation readings', 'Volunteer sensors from Safecast in the last 30 days. Not an official safety warning.') +
      slot('p-debt', 'Public debt', 'Reference figures for 2024, not live.')));
    drawPatterns();
    cached('/convergence').then(function (d) { put('p-conv', table(['Country', 'Sources', 'Reports', 'Latest'], (d.alerts || []).slice(0, 12).map(function (x) { return '<tr><td><b>' + h(String(x.country).replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); })) + '</b></td><td class="n">' + h(x.sourceCount) + '</td><td class="n">' + h(x.incidentCount) + '</td><td>' + h(x.latestTitle) + '</td></tr>'; }), 'No country is being reported by several sources right now.')); }).catch(bad('p-conv', 'Source agreement'));
    cached('/ai/sentiment').then(function (d) { put('p-mood', table(['Region', 'Score', 'Level', 'Direction', 'Reports'], Object.keys(d.regions || {}).map(function (k) { var x = d.regions[k]; return '<tr><td><b>' + h(k) + '</b></td><td class="n">' + h(x.score) + ' of 100</td><td>' + h(I.cut(String(x.label).charAt(0) + String(x.label).slice(1).toLowerCase(), 20)) + '</td><td>' + h(x.trend) + '</td><td class="n">' + h(x.count) + '</td></tr>'; }), 'No scores right now.')); }).catch(bad('p-mood', 'Regional mood'));
    cached('/conflict/events').then(function (d) { put('p-conf', table(['Report', 'Source'], (d.events || []).slice(0, 15).map(function (x) { return '<tr><td>' + link(x.url, x.title) + '</td><td>' + h(x.source) + '</td></tr>'; }), 'No reports.')); }).catch(bad('p-conf', 'Conflict reports'));
    cached('/gdacs/rss').then(function (d) { var a = (d.items || []).filter(function (x) { return /orange|red/i.test(x.severity || x.title); }).slice(0, 15); put('p-gdacs', table(['Level', 'Alert', 'Country', 'Updated'], a.map(function (x) { var r = /red/i.test(x.severity); return '<tr><td class="n">' + '<span class="chip sev' + (r ? 5 : 4) + '"><i class="dot"></i>' + (r ? 'Red' : 'Orange') + '</span></td><td>' + link(x.url, x.title) + '</td><td>' + h(x.country) + '</td><td class="n">' + ago(Date.parse(x.timestamp)) + '</td></tr>'; }), 'No orange or red alerts right now.')); }).catch(bad('p-gdacs', 'Disaster alerts'));
    cached('/oref/alerts').then(function (d) { var a = d.active || []; put('p-oref', d.error ? '<div class="note"><b>The alert service did not answer.</b> Do not read this as all clear.</div>' : a.length ? table(['Alert', 'Areas'], a.map(function (x) { return '<tr><td><b>' + h(x.title || 'Alert') + '</b></td><td>' + h((x.data || []).join(', ')) + '</td></tr>'; }), '') : '<div class="sheet"><p class="empty"><b>No active alerts</b>Checked ' + ago(Date.parse(d.ts)) + '.</p></div>'); }).catch(bad('p-oref', 'Israel alerts'));
    cached('/radiation/sensors').then(function (d) { var a = (d.observations || []).filter(function (x) { return Date.parse(x.observedAt) > Date.now() - 30 * 864e5 && x.source === 'Safecast' && /^sc-\d/.test(x.id); }); put('p-rad', table(['Place', 'Reading', 'Measured'], a.map(function (x) { return '<tr><td>' + h(x.location) + '</td><td class="n">' + h(x.value) + ' ' + h(x.unit) + '</td><td class="n">' + h(String(x.observedAt).slice(0, 10)) + '</td></tr>'; }), 'No readings from the last 30 days.')); }).catch(bad('p-rad', 'Radiation readings'));
    cached('/debt/countries').then(function (d) { put('p-debt', table(['Country', 'Debt as a share of GDP', 'Debt'], (d.countries || []).slice().sort(function (a, b) { return b.debtToGdp - a.debtToGdp; }).slice(0, 12).map(function (x) { return '<tr><td>' + h(x.country) + '</td><td>' + h(x.debtToGdp) + '%</td><td class="n">US$' + (x.debtUsd / 1e12).toFixed(1) + ' trillion</td></tr>'; }), 'No figures.')); }).catch(bad('p-debt', 'Public debt'));
  }
  function risk(btn) {
    var c = btn.dataset.risk; btn.disabled = true; btn.textContent = 'Working';
    I.get('/ai/country-risk?country=' + encodeURIComponent(c)).then(function (d) {
      var ok = d.risk_level && d.risk_level !== 'UNKNOWN'; btn.closest('td').innerHTML = ok ? '<b>' + h(d.risk_level) + '</b><div class="meta">' + h(I.cut((d.bullets || []).join(' '), 260)) + '</div>' : 'AI is not available right now';
    }).catch(function () { btn.disabled = false; btn.textContent = 'Try again'; });
  }

  /* Cyber attacks by country */
  var A = { iso: '', major: false, d: null };
  function attackData() {
    if (A.d && Date.now() - A.at < 6e5) return Promise.resolve(A.d);
    var raw = 'https://raw.githubusercontent.com/vssmaximus-arch/security-intel/', urls = [raw + 'main/data/cyber_attacks.json', raw + 'redesign/v2/data/cyber_attacks.json'];
    if (location.protocol !== 'file:') urls.unshift('../data/cyber_attacks.json');
    var next = function (i) { return fetch(urls[i], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { if (i + 1 < urls.length) return next(i + 1); throw e; }); };
    return next(0).then(function (d) { A.d = d; A.at = Date.now(); return d; });
  }
  var amap;
  function attacks() {
    page('Cyber attacks', 'Organisations that ransomware and extortion groups say they attacked, by country.');
    attackData().then(function (d) { if (S.view === 'attacks') drawAttacks(d); }).catch(I.fail('attacks', 'Cyber attack data'));
  }
  function regionOf(iso) { var c = C.COUNTRIES.find(function (x) { return x.iso === iso; }); return c ? c.region : null; }
  function drawAttacks(d) {
    var list = d.countries.filter(function (c) { return S.region === 'ALL' || regionOf(c.country) === S.region; });
    if (A.iso && !list.some(function (c) { return c.country === A.iso; })) A.iso = '';
    var top = list.length ? list[0].count : 1, sel = list.find(function (c) { return c.country === A.iso; }), au = d.countries.find(function (c) { return c.country === 'AU'; });
    var pct = Math.round(d.identified / d.total * 100);
    fill('attacks', stack('<p class="lead">' + (sel || au ? '<b>' + h(cname((sel || au).country)) + ': ' + (sel || au).count + ' claimed attacks in ' + d.window_days + ' days</b>, compared with ' + (sel || au).previous + ' in the ' + d.window_days + ' days before.' : '') + ' Worldwide: ' + d.total.toLocaleString('en-AU') + '.</p>' +
      '<div class="split"><div class="sheet bars" role="group" aria-label="Countries">' + list.slice(0, 40).map(function (c) { return '<button type="button" data-iso="' + c.country + '" aria-pressed="' + (A.iso === c.country) + '"><span>' + h(cname(c.country)) + '</span><i style="width:' + Math.max(3, c.count / top * 100) + '%"></i><b>' + c.count + '</b><small>' + (c.count === c.previous ? 'same' : (c.count > c.previous ? 'up from ' : 'down from ') + c.previous) + '</small></button>'; }).join('') + '</div><div id="amap" role="img" aria-label="Map of claimed attacks by country"></div></div>' +
      '<section><div class="head"><h2>' + (A.iso ? h(cname(A.iso)) : 'All countries') + '</h2><div style="display:flex;gap:8px"><button class="btn" id="amajor" type="button" aria-pressed="' + A.major + '">Major only</button>' + (A.iso ? '<button class="btn" id="aclear" type="button">Show all countries</button>' : '') + '</div></div><div id="alist" style="margin-top:12px"></div></section>' +
      '<div class="note"><b>What this counts.</b> Claims made on criminal leak sites, not confirmed breaches. Attacks nobody announces are missing, and groups sometimes lie or repost old data. A country was found for ' + pct + '% of claims, so country totals are minimums. \u201cMajor\u201d means government, health, energy or transport, or a very large claim. Source: ' + link(d.source.url, d.source.name) + ', ' + h(d.source.licence) + ', updated ' + ago(Date.parse(d.updated_at)) + '.</div>' +
      slot('p-kev', 'Vulnerabilities being exploited now', 'Confirmed by the US agency CISA. Check whether you run these products.') + slot('p-cnews', 'Cyber news', '')));
    drawList(d); kev();
    if (amap) { amap.remove(); amap = null; }
    if (!window.L) return;
    amap = I.worldMap('amap', { position: 'topleft', wheel: false, region: I.place() }); var taken = [];
    list.forEach(function (c) { var g = C.COUNTRIES.find(function (x) { return x.iso === c.country; }); if (!g) return; var r = 4 + Math.sqrt(c.count / d.countries[0].count) * 24; taken.push({ lat: g.lat, lon: g.lon, r: r }); L.circleMarker([g.lat, g.lon], { radius: r, color: I.css('--accent'), weight: A.iso === c.country ? 3 : 1.5, fillOpacity: A.iso === c.country ? .6 : .28 }).bindTooltip('<b>' + h(cname(c.country)) + '</b><br>' + c.count + ' claims, ' + c.major + ' major').on('click', function () { A.iso = c.country; drawAttacks(d); }).addTo(amap); }); amap.setTaken(taken);
  }
  function drawList(d) {
    var a = d.attacks.filter(function (x) { return (A.iso ? x.country === A.iso : S.region === 'ALL' || regionOf(x.country) === S.region) && (!A.major || x.major); });
    put('alist', table(['Date', 'Organisation named', 'Country', 'Sector', 'Claimed by'], a.slice(0, 120).map(function (x) { return '<tr><td class="n">' + h(x.date) + '</td><td><b>' + h(x.title) + '</b></td><td>' + (x.country ? h(cname(x.country)) : 'Not identified') + '</td><td>' + h(x.sector) + (x.major ? '<div class="meta">Major</div>' : '') + '</td><td>' + h(x.group) + '</td></tr>'; }), 'No claims match.') + (a.length > 120 ? '<p class="hint">Showing the latest 120 of ' + a.length + '.</p>' : ''));
  }
  function kev() {
    cached('/threat-intel').then(function (d) { put('p-kev', table(['CVE', 'Product', 'Added'], (d.kev || []).map(function (k) { return '<tr><td class="n">' + link('https://nvd.nist.gov/vuln/detail/' + encodeURIComponent(k.cveID), k.cveID) + '</td><td><b>' + h(k.vendorProject === k.product ? k.product : k.vendorProject + ' ' + k.product) + '</b><div class="meta">' + h(I.cut(k.shortDescription, 190)) + '</div></td><td class="n">' + h(k.dateAdded) + '</td></tr>'; }), 'No recent additions.')); }).catch(bad('p-kev', 'The CISA list'));
    put('p-cnews', table(['Headline', 'Source', 'Published'], S.data.shown.filter(function (i) { return i.cat === 'cyber'; }).slice(0, 25).map(function (i) { return '<tr><td>' + link(i.link, i.title) + '</td><td>' + h(i.source) + '</td><td class="n">' + I.when(i) + '</td></tr>'; }), 'No cyber news in the feed.'));
  }

  /* Threats to Dell */
  var M = { cat: '', d: null }, SCOPE = { dell: '', supplier: 'Supplier', sector: 'Other tech company' };
  function dellData() {
    if (M.d && Date.now() - M.at < 6e5) return Promise.resolve(M.d);
    var urls = ['../data/dell_threats.json', 'https://raw.githubusercontent.com/vssmaximus-arch/security-intel/main/data/dell_threats.json']; if (location.protocol === 'file:') urls.shift();
    var next = function (i) { return fetch(urls[i], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { if (i + 1 < urls.length) return next(i + 1); throw e; }); };
    return next(0).then(function (d) { M.d = d; M.at = Date.now(); return d; });
  }
  function dellThreats() {
    page('Dell threats', 'Public reports of threats to Dell from the last 90 days: leaks, executives, product flaws, scams, suppliers, insiders, theft, protests, legal action and warnings in online talk.');
    dellData().then(function (d) { if (S.view === 'mentions') drawDell(); }).catch(I.fail('mentions', 'Dell threats'));
  }
  function dday(x) { return new Date(x + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
  function drawDell() {
    var d = M.d, all = d.items || [], week = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), n = function (f) { return all.filter(f).length; }, a = all.filter(function (x) { return !M.cat || x.cat === M.cat; });
    var card = function (x) {
      var src = x.links || [], confirm = x.talk ? (x.reports > 1 ? x.reports + ' posts' : 'One post') + ', not verified' : x.reports > 1 ? 'Reported by ' + x.reports + ' outlets' : /^(CISA|NVD)$/.test((src[0] || {}).s) ? 'Official source' : 'One source only, check it';
      return '<article class="dt sev' + x.sev + '"><div class="dt-h"><span class="dot" role="img" aria-label="' + h(I.SEV[x.sev]) + '"></span><span>' + h(I.SEV[x.sev]) + '</span><span>' + h(d.categories[x.cat] || '') + '</span>' + (SCOPE[x.scope] ? '<span>' + SCOPE[x.scope] + '</span>' : '') + (x.last >= week ? '<b class="new">New this week</b>' : '') + '<time>' + dday(x.last) + '</time></div><h3>' + link((src[0] || {}).u, x.title) + '</h3>' + (x.why ? '<p>' + h(x.why) + '</p>' : '') +
        '<p class="meta">' + confirm + ': ' + src.map(function (s) { return link(s.u, x.talk ? 'Open on ' + s.s : s.s); }).join(', ') + (x.first !== x.last ? '. First seen ' + dday(x.first) : '') + '</p></article>'; };
    var sect = function (t, f) { var b = a.filter(f).sort(function (x, y) { return y.sev - x.sev || (y.last < x.last ? -1 : y.last > x.last ? 1 : 0); }); return b.length ? '<section><h2>' + t + ' (' + b.length + ')</h2><div class="dts">' + b.map(card).join('') + '</div></section>' : ''; };
    var talk = function (x) { return !!x.talk; }, own = function (x) { return x.scope === 'dell' && !x.talk; }, top = function (x) { return x.talk ? x.sev >= 4 : own(x) && (x.sev >= 5 || x.sev >= 4 && x.cat !== 'flaw'); };
    fill('mentions', stack('<div class="tcats" role="group" aria-label="Type of threat"><button type="button" data-dcat="" aria-pressed="' + !M.cat + '">All <b>' + all.length + '</b></button>' + Object.keys(d.categories).map(function (k) { return '<button type="button" data-dcat="' + k + '" aria-pressed="' + (M.cat === k) + '">' + h(d.categories[k]) + ' <b>' + n(function (x) { return x.cat === k; }) + '</b></button>'; }).join('') + '</div>' +
      (a.length ? sect('Act on or check', top) + sect('Online talk, not verified', function (x) { return talk(x) && !top(x); }) + sect('Watch', function (x) { return own(x) && !top(x) && x.cat !== 'flaw'; }) + sect('Dell product flaws, for the cyber team', function (x) { return own(x) && !top(x) && x.cat === 'flaw'; }) + sect('Suppliers and other tech companies', function (x) { return !own(x) && !x.talk; }) : '<div class="sheet"><p class="empty">Nothing found in the last 90 days.</p></div>') +
      '<div class="note"><b>What this covers.</b> News in ' + d.sources.news[1] + ' searches, official product flaw lists, public ransomware trackers and open online talk (TheLayoff.com, Bluesky, Hacker News and 4chan, last 30 days), read every 4 hours, last ' + ago(Date.parse(d.updated_at)) + '. Online talk is shown as a short AI summary; open the post to read it. AI sorts the reports and can be wrong, so check the source before acting. It cannot see Reddit, private forums, closed chat groups or the dark web: that needs a paid service or Dell\u2019s own cyber team.' + (d.flaws_30d && d.flaws_30d.all ? ' Dell published ' + d.flaws_30d.all + ' product flaws in the last 30 days; only the ' + d.flaws_30d.critical + ' critical ones are listed from that source.' : '') + '</div>'));
  }

  /* Airports and flights */
  var ICAO = { QF: 'QFA', VA: 'VOZ', JQ: 'JST', NZ: 'ANZ', SQ: 'SIA', EK: 'UAE', QR: 'QTR', EY: 'ETD', CX: 'CPA', MH: 'MAS', TG: 'THA', BA: 'BAW', AA: 'AAL', UA: 'UAL', DL: 'DAL', LH: 'DLH', AF: 'AFR', KL: 'KLM', EI: 'EIN', AI: 'AIC', JL: 'JAL', NH: 'ANA', KE: 'KAL', TK: 'THY', FX: 'FDX', '5X': 'UPS', WN: 'SWA', FR: 'RYR', AC: 'ACA', '6E': 'IGO' };
  function flights() {
    page('Airports', 'Closures, security restrictions and a flight finder.', finder('flight', 'Flight number, such as QF1', 'Find flight'));
    fill('flights', stack('<div id="found"></div><div id="p-watch"></div><div id="fmap" class="mini" role="img" aria-label="Map of restricted airports"></div>' + slot('p-air', 'Airports with restrictions', '') + slot('p-sig', 'Aviation weather warnings', 'Current international SIGMETs: storms, volcanic ash, turbulence and icing.') + '<section><h2>Cancellations and delays</h2><p class="hint">Live totals are on ' + link('https://www.flightaware.com/live/cancelled/', 'FlightAware') + '. The free data this service uses gives no reliable totals, so none are shown here.</p></section>' + slot('p-dis', 'Travel disruption in the news', '') + slot('p-avn', 'Aviation news', '')));
    watched(); cached('/weather/aviation').then(function (d) { var K = { VA: 'Volcanic ash', TS: 'Thunderstorms', TURB: 'Turbulence', ICE: 'Icing', TC: 'Tropical cyclone', MTW: 'Mountain waves', DS: 'Dust storm', SS: 'Sandstorm' }; put('p-sig', table(['Hazard', 'Area', 'Valid until'], (d.sigmets || []).filter(function (x) { return x.validTimeTo * 1000 > Date.now(); }).slice(0, 25).map(function (x) { return '<tr><td><b>' + h(K[x.hazard] || x.hazard) + '</b><div class="meta">' + h(x.qualifier) + '</div></td><td>' + h(x.area) + '</td><td class="n">' + h(new Date(x.validTimeTo * 1000).toISOString().slice(11, 16)) + ' UTC</td></tr>'; }), 'No current warnings.')); }).catch(bad('p-sig', 'Aviation weather'));
    cached('/aviation/disruptions').then(function (d) { mini('fmap', (d.disruptions || []).filter(function (x) { return x.lat != null; }).map(function (x) { return { lat: +x.lat, lon: +x.lng, sev: { CRITICAL: 5, HIGH: 4, MEDIUM: 3 }[x.severity] || 3, tip: '<b>' + h((x.iata ? x.iata + ' ' : '') + x.airport_name) + '</b><br>' + h(I.cut(x.ai_summary, 120)) }; })); return d; }).then(function (d) { put('p-air', table(['Code', 'Airport', 'Situation', 'Evidence'], (d.disruptions || []).map(function (x) { var standing = /ONGOING/.test(x.source_type || ''); return '<tr><td class="n"><b>' + h(x.iata) + '</b></td><td>' + h(x.airport_name) + '<div class="meta">' + h([x.city, x.country].filter(Boolean).join(', ')) + '</div></td><td>' + h(x.ai_summary) + '</td><td>' + (standing ? 'Standing entry. Confirm before relying on it' : link(x.link, 'Live report')) + '</td></tr>'; }), 'No restrictions listed.')); }).catch(bad('p-air', 'Airport information'));
    news('p-dis', 'transport');
    cached('/aviation/news').then(function (d) { put('p-avn', table(['Headline', 'Source'], (d.articles || []).slice(0, 10).map(function (x) { return '<tr><td>' + link(x.url, x.title) + '</td><td>' + h(C.host(x.url)) + '</td></tr>'; }), 'No aviation news.')); }).catch(bad('p-avn', 'Aviation news'));
  }
  function finder(kind, ph, label) { return '<form class="finder" data-kind="' + kind + '"><input class="ctl" name="q" required minlength="2" maxlength="40" autocomplete="off" placeholder="' + ph + '" aria-label="' + ph + '"><button class="btn main">' + label + '</button></form>'; }
  function news(id, cat) { put(id, table(['Severity', 'Report', 'Place'], S.data.shown.filter(function (i) { return i.cat === cat && I.inRegion(i); }).slice(0, 25).map(function (i) { return '<tr><td class="n">' + sev(i.sev) + '</td><td>' + link(i.link, i.title) + '<div class="meta">' + h(i.source) + ', ' + I.when(i) + '</div></td><td>' + h(I.where(i)) + '</td></tr>'; }), 'Nothing reported for this region.')); }
  // Flight watchlist, kept in this browser only.
  function saved() { try { var a = JSON.parse(I.store.get('ih2_flights', '[]')); return Array.isArray(a) ? a.slice(0, 8) : []; } catch (e) { return []; } }
  function watched() {
    var a = saved(); put('p-watch', a.length ? '<section><h2>Flights you are watching</h2><div id="wl">' + table(['Flight', 'Status', ''], a.map(function (q, i) { return '<tr><td><b>' + h(q) + '</b></td><td id="w' + i + '">Checking</td><td class="n"><button class="btn" type="button" data-unwatch="' + h(q) + '">Remove</button></td></tr>'; }), '') + '</div></section>' : '');
    a.forEach(function (q, i) { cached('/logistics/track?icao24=' + encodeURIComponent(fid(q))).then(function (d) { var s = d.states && d.states[0]; put('w' + i, s && s.latitude != null ? (s.on_ground ? 'On the ground' : 'In the air at ' + Math.round(s.baro_altitude * 3.28084).toLocaleString('en-AU') + ' ft') + ', ' + s.latitude.toFixed(1) + ', ' + s.longitude.toFixed(1) : 'Not in the air or out of coverage'); }).catch(function () { put('w' + i, 'Not available right now'); }); });
  }
  function fid(q) { var m = q.match(/^([A-Z]{2}|\d[A-Z]|[A-Z]\d)(\d{1,4}[A-Z]?)$/); return m && ICAO[m[1]] ? ICAO[m[1]] + m[2] : q; }
  function findFlight(q) {
    q = q.toUpperCase().replace(/[\s-]/g, ''); var id = fid(q), fr = 'https://www.flightradar24.com/data/flights/' + encodeURIComponent(q.toLowerCase());
    put('found', '<div class="sheet"><p class="empty">Looking for ' + h(q) + '</p></div>');
    I.get('/logistics/track?icao24=' + encodeURIComponent(id)).then(function (d) {
      var s = d.states && d.states[0]; if (!s || s.latitude == null) { put('found', '<div class="note"><b>' + (/unavailable|timeout/.test(d.reason || '') ? 'Flight positions are not available right now.' : h(q) + ' is not in the air or is out of coverage.') + '</b> ' + link(fr, 'Check the schedule on Flightradar24') + ' <button class="btn" type="button" data-watch="' + h(q) + '">Watch this flight</button></div>'); return; }
      put('found', '<div class="sheet pad"><h2>' + h(q) + ' is ' + (s.on_ground ? 'on the ground' : 'in the air') + '</h2><dl><dt>Position</dt><dd>' + s.latitude.toFixed(2) + ', ' + s.longitude.toFixed(2) + '</dd><dt>Altitude</dt><dd>' + Math.round(s.baro_altitude * 3.28084).toLocaleString('en-AU') + ' ft</dd><dt>Speed</dt><dd>' + (s.velocity == null ? 'Unknown' : Math.round(s.velocity * 3.6) + ' km/h') + '</dd></dl><p style="margin-top:12px">' + link(fr, 'Open on Flightradar24') + ' <button class="btn" type="button" data-watch="' + h(q) + '">Watch this flight</button></p><p class="hint">Position from ' + link('https://www.adsb.lol', 'adsb.lol') + ', Open Database Licence.</p></div>');
    }).catch(bad('found', 'Flight position'));
  }

  /* Shipping */
  var LANE = { 'Suez Canal': [30.5, 32.3], 'Red Sea and Bab-el-Mandeb': [13.5, 42.8], 'Strait of Hormuz': [26.5, 56.4], 'Strait of Malacca': [3, 100.8], 'Panama Canal': [9.1, -79.7], 'Bosphorus': [41.1, 29.1], 'Taiwan Strait': [24.5, 119.5], 'South China Sea': [13, 114], 'Black Sea': [43.3, 34.5], 'Cape of Good Hope': [-35, 18.5], 'Strait of Gibraltar': [35.95, -5.6], 'Baltic Sea': [57, 19.5], 'English Channel': [50.2, -.5] };
  // Ship positions come straight from Open Waters to this browser. Its terms do not allow passing them on through our own service.
  var SEA = 'https://ais.openwaters.io/v1/vessels?', FLEET = [['Ever Ace', 'Evergreen', 352986146], ['HMM Algeciras', 'HMM', 440326000], ['MSC Hamburg', 'MSC', 374886000], ['MSC G\u00fcls\u00fcn', 'MSC', 372003000], ['MSC Oscar', 'MSC', 355906000], ['ONE Apus', 'ONE', 431003000], ['CMA CGM Laperouse', 'CMA CGM', 215930000], ['COSCO Shipping Aries', 'COSCO', 477148800], ['Maersk Essex', 'Maersk', 219031000], ['YM World', 'Yang Ming', 563286900]], seaMemo = {};
  function sea(q) {
    var m = seaMemo[q]; if (m && Date.now() - m.at < 12e4) return m.p;
    var p = fetch(SEA + q, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
      return { credit: Object.keys(d.attribution || {}).map(function (k) { return String(d.attribution[k]).replace(/^Open Waters AIS \([^)]*\)\.\s*/, ''); }), ships: (d.features || []).map(function (f) { return C.ship(f, Date.now()); }).filter(Boolean) };
    });
    seaMemo[q] = { at: Date.now(), p: p }; p.catch(function () { delete seaMemo[q]; }); return p;
  }
  function nearLane(v) { var best = null; Object.keys(LANE).forEach(function (n) { var k = C.km(v.lat, v.lon, LANE[n][0], LANE[n][1]); if (k < 300 && (!best || k < best.k)) best = { n: n, k: k }; }); return best ? best.n : ''; }
  function seen(v) { return v.live ? 'Live, ' + ago(v.seen) : 'Last seen ' + ago(v.seen); }
  function shipRow(v, name, line) { return '<tr><td><b>' + h(name || v.name) + '</b><div class="meta">' + h(line || (v.length ? v.length + ' m' : '')) + '</div></td><td>' + (v.live ? '<span class="sig">' + seen(v) + '</span>' : seen(v)) + '</td><td>' + h(v.near || nearLane(v) || '') + '<div class="meta">' + v.lat.toFixed(2) + ', ' + v.lon.toFixed(2) + '</div></td><td class="n">' + (v.live ? v.speed.toFixed(1) + ' kn' : '') + '</td><td>' + h(v.dest) + '</td><td>' + link('https://www.vesselfinder.com/vessels?name=' + encodeURIComponent(v.name), 'Open') + '</td></tr>'; }
  var SHIPCOLS = ['Ship', 'Signal', 'Where', 'Speed', 'Going to', 'VesselFinder'];
  function credit(d) { return '<p class="meta">Ship positions: ' + link('https://openwaters.io/ais/', 'Open Waters AIS') + (d.credit.length ? '. ' + h(d.credit.join('; ')) : '') + '. Picked up by shore receivers, so ships in mid-ocean show their last position. Not for navigation.</p>'; }
  function change(n) { return n == null ? '<span class="meta">Too few ships</span>' : '<span class="' + (n <= -25 ? 'fall5' : n <= -10 ? 'fall4' : '') + '">' + (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n) + '%</span>'; }
  function ships() {
    page('Shipping', 'How busy the key shipping lanes are, freight disruption, and where the monitored ships are now.', finder('ship', 'Ship name or MMSI', 'Find ship'));
    fill('ships', stack('<div id="found"></div><div id="smap" class="mini" role="img" aria-label="Map of shipping lanes and monitored ships"></div><p class="meta">Blue dots are monitored ships. Larger circles are busier lanes. Orange means traffic is down at least 25%, red at least 50%, on the last 4 weeks or last year. Yellow means recent news reports.</p>' + slot('p-lane', 'Shipping lanes', '<span id="lane-n">Ships passing each day, and news reports from the last 7 days.</span>') + slot('p-ship', 'Monitored ships', '') + slot('p-sup', 'Shipping and supply disruption', '')));
    news('p-sup', 'supply');
    var lanes = cached('/port-disruptions').then(function (d) {
      var a = (d.chokepoints || []).filter(function (x) { return typeof x.reports_7d === 'number'; });
      put('p-lane', table(['Lane', 'Ships a day', 'Against last 4 weeks', 'Against last year', 'Reports', 'Latest report'], a.map(function (x) { var t = x.traffic; return '<tr><td><b>' + h(x.name) + '</b></td><td class="n">' + (t ? t.ships_a_day : '') + '</td><td class="n">' + (t ? change(t.vs_4_weeks) : '') + '</td><td class="n">' + (t ? change(t.vs_last_year) : '') + '</td><td class="n">' + x.reports_7d + '</td><td>' + (x.latest ? link(x.latest.link, x.latest.title) : 'None') + '</td></tr>'; }), 'No lane reports.') + (d.traffic_to ? '<p class="meta">Ship counts: average of the 7 days to ' + new Date(d.traffic_to + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + '. Sources: UN Global Platform; ' + link('https://portwatch.imf.org/', 'IMF PortWatch') + ', updated weekly. Averages and percentages worked out by InfoHub.</p>' : ''));
      return a;
    }).catch(function () { bad('p-lane', 'Shipping lanes')(); return []; });
    var fleet = sea('mmsi=' + FLEET.map(function (f) { return f[2]; }).join(',')).then(function (d) {
      var by = {}; d.ships.forEach(function (v) { by[v.mmsi] = v; });
      var rows = FLEET.map(function (f) { return { f: f, v: by[f[2]] }; }).sort(function (x, y) { return (y.v ? y.v.seen : 0) - (x.v ? x.v.seen : 0); });
      put('p-ship', table(SHIPCOLS, rows.map(function (r) { return r.v ? shipRow(r.v, r.f[0], r.f[1]) : '<tr><td><b>' + h(r.f[0]) + '</b><div class="meta">' + h(r.f[1]) + '</div></td><td>No signal</td><td></td><td></td><td></td><td></td></tr>'; }), 'No ships are being monitored.') + credit(d)); return d.ships;
    }).catch(function () { bad('p-ship', 'Ship positions')(); return []; });
    Promise.all([lanes, fleet]).then(function (r) {
      mini('smap', r[0].filter(function (x) { return LANE[x.name]; }).map(function (x) { var t = x.traffic, c = t ? Math.min(t.vs_4_weeks == null ? 0 : t.vs_4_weeks, t.vs_last_year == null ? 0 : t.vs_last_year) : 0; return { lat: LANE[x.name][0], lon: LANE[x.name][1], r: t ? 6 + Math.sqrt(t.ships_a_day) : 7, sev: c <= -50 ? 5 : c <= -25 ? 4 : x.reports_7d ? 3 : 2, tip: '<b>' + h(x.name) + '</b><br>' + (t ? t.ships_a_day + ' ships a day<br>' : '') + x.reports_7d + ' reports in 7 days' }; })
        .concat(r[1].map(function (v) { return { lat: v.lat, lon: v.lon, r: 5, ship: 1, tip: '<b>' + h(v.name) + '</b><br>' + seen(v) }; })));
    });
  }
  function findShip(q) {
    put('found', '<div class="sheet"><p class="empty">Looking for ' + h(q) + '</p></div>');
    sea((/^\d{9}$/.test(q) ? 'mmsi=' : 'q=') + encodeURIComponent(q)).then(function (d) {
      var a = d.ships.slice(0, 8); put('found', a.length ? '<section><h2>Ships matching ' + h(q) + '</h2>' + table(SHIPCOLS, a.map(function (v) { return shipRow(v); }), '') + credit(d) + '</section>' : '<div class="note"><b>No ship found for ' + h(q) + '.</b> Type the start of the name, as in Ever Given. ' + link('https://www.vesselfinder.com/vessels?name=' + encodeURIComponent(q), 'Search VesselFinder') + '</div>');
    }).catch(bad('found', 'Ship search'));
  }

  /* Live TV and webcams */
  var TV = [['Al Jazeera', 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8'], ['DW News', 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/stream01/streamPlaylist.m3u8'], ['France 24', 'https://live.france24.com/hls/live/2037218-b/F24_EN_HI_HLS/master_2300.m3u8'], ['CGTN (Chinese state media)', 'https://english-livebkali.cgtn.com/live/encgtn.m3u8'], ['Euronews', 'yt:pykpO5kQJ98'], ['CNA (Asia, from Singapore)', 'ytc:UC83jt4dlz1Gjl58fzQrrKZg']], players = [], FIXED = TV.length, tvEye = null;
  try { JSON.parse(I.store.get('ih2_tv', '[]')).slice(0, 6).forEach(function (c) { if (/^[\w-]{11}$/.test(c[1])) TV.push([String(c[0]).slice(0, 40), 'yt:' + c[1]]); }); } catch (e) { /* nothing saved */ }
  function saveTv() { I.store.set('ih2_tv', JSON.stringify(TV.slice(FIXED).map(function (c) { return [c[0], c[1].slice(3)]; }))); }
  function stopTv() { if (tvEye) { tvEye.disconnect(); tvEye = null; } document.querySelectorAll('.screen iframe').forEach(function (f) { f.remove(); }); players.forEach(function (p) { try { p.destroy(); } catch (e) { /* already gone */ } }); players = []; }
  function tv() {
    stopTv();
    page('Live TV', 'Live news channels and public webcams. Channels start by themselves without sound. Use the speaker button on a channel to hear it. Some may be blocked in your country.');
    fill('tv', stack('<div class="tv">' + TV.map(function (c, i) { return '<figure><div class="screen" id="tv' + i + '"><button class="btn main" type="button" data-tv="' + i + '">Play ' + h(c[0]) + '</button></div><figcaption>' + h(c[0]) + (i >= FIXED ? ' <button class="btn" type="button" data-tvx="' + i + '">Remove</button>' : '') + '</figcaption></figure>'; }).join('') + '</div><section><h2>Add a channel</h2><p class="hint">Paste the address of a YouTube live video. It is saved in this browser only.</p><form class="finder" data-kind="tv"><input class="ctl" name="n" required maxlength="40" placeholder="Channel name" aria-label="Channel name"><input class="ctl" name="q" required placeholder="YouTube address" aria-label="YouTube address"><button class="btn main">Add channel</button></form></section><section><div class="head"><h2>Webcams</h2><select class="ctl" id="camc" aria-label="Country">' + [['AU', 'Australia'], ['NZ', 'New Zealand'], ['SG', 'Singapore'], ['MY', 'Malaysia'], ['IN', 'India'], ['JP', 'Japan'], ['US', 'United States'], ['BR', 'Brazil'], ['IE', 'Ireland'], ['GB', 'United Kingdom'], ['PL', 'Poland'], ['IL', 'Israel'], ['AE', 'United Arab Emirates']].map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select></div><div id="cams" style="margin-top:12px"></div></section>')); cams('AU'); startTv();
  }
  // Each channel starts, muted, the first time it comes into view. On a phone that means one or two at a time, not all of them.
  function startTv() {
    if (!window.IntersectionObserver) { TV.forEach(function (c, i) { play(i); }); return; }
    tvEye = new IntersectionObserver(function (a) { a.forEach(function (x) { if (x.isIntersecting && tvEye) { tvEye.unobserve(x.target); play(+x.target.id.slice(2)); } }); }, { threshold: .25 });
    TV.forEach(function (c, i) { tvEye.observe(document.getElementById('tv' + i)); });
  }
  function play(i) {
    var c = TV[i], el = document.getElementById('tv' + i); if (/^ytc?:/.test(c[1])) { el.innerHTML = '<iframe title="' + h(c[0]) + ' live" allow="autoplay; encrypted-media; fullscreen" allowfullscreen src="https://www.youtube-nocookie.com/embed/' + (c[1].indexOf('ytc:') === 0 ? 'live_stream?channel=' + c[1].slice(4) + '&amp;' : c[1].slice(3) + '?') + 'autoplay=1&amp;mute=1"></iframe>'; return; }
    el.innerHTML = '<video controls muted autoplay playsinline aria-label="' + h(c[0]) + ' live"></video>'; var v = $('video', el); v.muted = true; var off = function () { el.innerHTML = '<p class="empty"><b>' + h(c[0]) + ' is not available</b>The channel may be blocked in your country.<br><button class="btn" type="button" data-tv="' + i + '">Try again</button></p>'; };
    if (window.Hls && Hls.isSupported()) { var p = new Hls({ maxBufferLength: 20, capLevelToPlayerSize: true }); players.push(p); p.on(Hls.Events.ERROR, function (e, x) { if (x.fatal) { p.destroy(); off(); } }); p.loadSource(c[1]); p.attachMedia(v); } else { v.src = c[1]; v.onerror = off; }
    var t = v.play(); if (t && t.catch) t.catch(function () { /* the person can press play */ });
  }
  function cams(cc) {
    put('cams', '<p class="empty">Loading</p>');
    cached('/webcams/list?country=' + cc).then(function (d) { if (d.webcams && d.webcams.length && !d.exact) { put('cams', '<div class="note"><b>Waiting for the service update.</b> The current service sends cameras from the wrong countries, so they are not shown.</div>'); return; }
      put('cams', d.webcams && d.webcams.length ? '<div class="tv">' + d.webcams.map(function (w) { return '<figure><div class="screen"><iframe loading="lazy" title="' + h(w.label) + '" src="https://webcams.windy.com/webcams/public/embed/player/' + encodeURIComponent(w.id) + '/day"></iframe></div><figcaption>' + h(w.label) + '</figcaption></figure>'; }).join('') + '</div><p class="hint">Webcams by ' + link('https://www.windy.com/webcams', 'Windy') + '. Most show still pictures from the last day.</p>' : '<div class="sheet"><p class="empty">No webcams available for this country.</p></div>'); }).catch(bad('cams', 'Webcams'));
  }

  /* Markets */
  function spark(p, up) { p = (p || []).filter(function (x) { return x.v != null; }); if (p.length < 2) return ''; var lo = Math.min.apply(null, p.map(function (x) { return x.v; })), hi = Math.max.apply(null, p.map(function (x) { return x.v; })), w = 120, H = 30; return '<svg viewBox="0 0 ' + w + ' ' + H + '" width="' + w + '" height="' + H + '" aria-hidden="true"><polyline fill="none" stroke="var(--' + (up ? 'ok' : 's5') + ')" stroke-width="1.6" points="' + p.map(function (x, i) { return (i / (p.length - 1) * w).toFixed(1) + ',' + (H - 2 - (x.v - lo) / ((hi - lo) || 1) * (H - 4)).toFixed(1); }).join(' ') + '"/></svg>'; }
  function markets() {
    page('Markets', 'Share indexes, technology shares, currencies and metals. Prices from Yahoo Finance may be delayed.');
    var g = [['global', 'Share indexes'], ['shares', 'Technology shares'], ['currencies', 'Currencies'], ['commodities', 'Metals and volatility']];
    fill('markets', '<div class="quad">' + g.map(function (x) { return slot('m-' + x[0], x[1], ''); }).join('') + '</div>');
    g.forEach(function (x) { cached('/markets?cat=' + x[0]).then(function (d) { put('m-' + x[0], table(['Name', 'Price', 'Change', 'Today'], (d.tiles || []).filter(function (t) { return !/^(CL|NG)=F$/.test(t.symbol); }).map(function (t) { var up = t.change >= 0; return '<tr><td><b>' + h(t.name) + '</b></td><td class="n">' + Number(t.price).toLocaleString('en-AU', { maximumFractionDigits: t.price < 10 ? 4 : 2 }) + '</td><td class="n ' + (up ? 'up' : 'down') + '">' + (up ? '+' : '') + Number(t.changePct).toFixed(2) + '%</td><td>' + spark(t.points, up) + '</td></tr>'; }), 'No prices available.')); }).catch(bad('m-' + x[0], x[1])); });
  }

  /* Assistant */
  var talk = [];
  function chat() { var d = $('#chat'); d.innerHTML = '<h2 id="chat-h">Ask AI</h2><p class="hint">Answers use the last 24 hours of incidents. Check anything important at the source. Do not enter confidential information.</p><div id="log" class="log" role="log" aria-live="polite"></div><form id="say"><input class="ctl" name="q" required maxlength="600" autocomplete="off" aria-label="Your question" placeholder="What happened near our Sydney site today?"><button class="btn main">Ask</button><button class="btn" type="button" id="chatx">Close</button></form>'; log(); d.showModal(); $('input', d).focus(); }
  function log() { var e = document.getElementById('log'); if (!e) return; e.innerHTML = talk.map(function (m) { return '<div class="' + m.role + '">' + (m.role === 'assistant' ? md(m.content) : h(m.content)) + '</div>'; }).join(''); e.scrollTop = e.scrollHeight; }
  // Small, safe Markdown: text is escaped first, then headings, bullets and bold are added.
  function md(s) { var ul = false, out = ''; h(s).split(/\n+/).forEach(function (l) { l = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); var b = l.match(/^\s*[-*\u2022]\s+(.*)/), t = l.match(/^#{1,4}\s+(.*)/); if (b) { out += (ul ? '' : '<ul>') + '<li>' + b[1] + '</li>'; ul = true; return; } if (ul) { out += '</ul>'; ul = false; } out += t ? '<h2>' + t[1] + '</h2>' : '<p>' + l + '</p>'; }); return out + (ul ? '</ul>' : ''); }
  function ask(q) {
    talk.push({ role: 'user', content: q }); var send = talk.slice(-8); talk.push({ role: 'assistant', content: 'Thinking' }); log();
    fetch(I.API + '/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: send }) }).then(function (r) { return r.json().then(function (d) { if (!r.ok || d.error) throw 0; return d.reply; }); }).then(function (t) { talk[talk.length - 1].content = t; log(); }, function () { talk.splice(-2); log(); I.toast('The assistant is not available right now. Try again in a minute.'); });
  }
  function aiBrief(btn) {
    btn.disabled = true; btn.textContent = 'Writing';
    I.get('/ai/briefing?window=' + ($('#aiwin') ? $('#aiwin').value : 24) + (S.region === 'ALL' ? '' : '&region=' + S.region)).then(function (d) { if (!d.briefing) throw 0; fill('briefing', '<article class="brief" id="paper"><header><h1>Security briefing</h1><p class="meta">' + h(new Date(d.generated_at).toLocaleString('en-AU', { dateStyle: 'long', timeStyle: 'short' })) + ', ' + h(S.region === 'ALL' ? 'all regions' : S.region) + '</p></header>' + md(d.briefing) + '<p class="meta">Written by AI from ' + d.incident_count + ' public news reports. Check facts before sharing.</p></article>'); })
      .catch(function () { I.toast('AI could not write the briefing. The standard version is shown.'); }).finally(function () { btn.disabled = false; btn.textContent = 'Write with AI'; });
  }

  function exec(btn) {
    btn.disabled = true; btn.textContent = 'Preparing'; var ul = function (a, f) { return a && a.length ? '<ul>' + a.map(function (x) { return '<li>' + f(x) + '</li>'; }).join('') + '</ul>' : '<p>Nothing reported.</p>'; };
    I.get('/ai/exec-report').then(function (d) { if (!d.key_takeaways) throw 0; var k = d.kpis || {};
      fill('briefing', '<article class="brief" id="paper"><header><h1>Executive security report</h1><p class="meta">' + h(new Date(d.generated_at).toLocaleString('en-AU', { dateStyle: 'long', timeStyle: 'short' })) + ', all regions, last 24 hours</p></header><p>' + h(k.total) + ' incidents: ' + h(k.critical) + ' critical, ' + h(k.high) + ' high, ' + h(k.medium) + ' medium, ' + h(k.low) + ' low.</p><section><h2>Key points</h2>' + ul(d.key_takeaways, h) + '</section><section><h2>Escalations</h2>' + ul(d.escalations, function (x) { return '<b>' + h(x.title) + '</b><div>' + h(x.narrative) + '</div><div class="meta">' + h(x.severity) + ', ' + h(x.location) + '</div>'; }) + '</section><section><h2>Near Dell sites</h2>' + ul(d.proximity_section, function (x) { return h(x.site) + ': ' + h(x.title); }) + '</section><section><h2>Effect on Dell</h2>' + ul(d.dell_impact, h) + '</section><section><h2>Outlook</h2>' + ul(d.outlook, h) + '</section><p class="meta">Written by AI from public news. Check facts before sharing.</p></article>');
    }).catch(function () { I.toast('The executive report is not available right now.'); }).finally(function () { btn.disabled = false; btn.textContent = 'Executive report'; });
  }

  var V = I.views; V.crisis = crisis; V.attacks = attacks; V.mentions = dellThreats; V.flights = flights; V.ships = ships; V.tv = tv; V.markets = markets;
  ['flights', 'ships'].forEach(function (k) { var f = V[k]; V[k] = function () { clearMinis(); f(); }; });
  window.addEventListener('hashchange', function () { if (location.hash !== '#tv') stopTv(); if (!/^#(flights|ships|crisis)$/.test(location.hash)) clearMinis(); if (amap && location.hash !== '#attacks') { amap.remove(); amap = null; } }, true);
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.iso) { A.iso = A.iso === t.dataset.iso ? '' : t.dataset.iso; drawAttacks(A.d); } else if (t.id === 'amajor') { A.major = !A.major; t.setAttribute('aria-pressed', A.major); drawList(A.d); } else if (t.id === 'aclear') { A.iso = ''; drawAttacks(A.d); }
    else if (t.dataset.dcat !== undefined) { M.cat = t.dataset.dcat; drawDell(); var tb = $('[data-dcat="' + M.cat + '"]'); if (tb) tb.focus(); }
    else if (t.dataset.pat) { T.sel = T.sel === +t.dataset.pat ? -1 : +t.dataset.pat; drawPatterns(); var pp = patternAt()[T.sel]; if (pp && T.map) T.map.fitBounds(L.latLng(pp.lat, pp.lon).toBounds(pp.radius * 3600), { animate: false }); else if (T.map) T.map.show(I.place()); }
    else if (t.id === 'pplay') { if (T.timer) { stopPlay(); return; } T.back = 6; T.sel = -1; drawPatterns(); t.textContent = 'Stop'; T.timer = setInterval(function () { if (!document.getElementById('pmap') || T.back <= 0) { stopPlay(); return; } T.back--; drawPatterns(); }, 1300); }
    else if (t.dataset.tv) play(+t.dataset.tv); else if (t.dataset.risk) risk(t); else if (t.id === 'ask') chat(); else if (t.id === 'chatx') $('#chat').close(); else if (t.id === 'aibrief') aiBrief(t); else if (t.id === 'exec') exec(t);
    else if (t.dataset.watch) { var a = saved(); if (a.indexOf(t.dataset.watch) < 0) a.unshift(t.dataset.watch); I.store.set('ih2_flights', JSON.stringify(a.slice(0, 8))); t.textContent = 'Watching'; t.disabled = true; watched(); }
    else if (t.dataset.unwatch) { I.store.set('ih2_flights', JSON.stringify(saved().filter(function (x) { return x !== t.dataset.unwatch; }))); watched(); }
    else if (t.dataset.tvx) { TV.splice(+t.dataset.tvx, 1); saveTv(); stopTv(); tv(); }
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'camc') cams(e.target.value); });
  document.addEventListener('input', function (e) { if (e.target.id === 'prange') { stopPlay(); T.back = 6 - e.target.value; T.sel = -1; drawPatterns(); } });
  document.addEventListener('submit', function (e) { e.preventDefault(); var f = e.target, q = f.elements.q.value.trim(); if (!q) return; if (f.id === 'say') { f.reset(); ask(q); } else if (f.dataset.kind === 'flight') findFlight(q); else if (f.dataset.kind === 'ship') findShip(q);
    else if (f.dataset.kind === 'tv') { var y = q.match(/(?:v=|youtu\.be\/|live\/|embed\/)([\w-]{11})/); if (!y) { I.toast('That is not a YouTube video address.'); return; } TV.push([f.elements.n.value.trim().slice(0, 40), 'yt:' + y[1]]); saveTv(); stopTv(); tv(); } });
  I.start();
})();
