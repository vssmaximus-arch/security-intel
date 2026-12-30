/* InfoHub v2 interface. Reads the existing Worker API; sends only the user's own useful / not useful votes. */
(function () {
  'use strict';
  var API = 'https://osinfohub.vssmaximus.workers.dev/api', C = window.InfoHubCore, SITES = window.INFOHUB_SITES;
  var REGIONS = [['ALL', 'Global'], ['AMER', 'AMER'], ['EMEA', 'EMEA'], ['APJC', 'APJC'], ['LATAM', 'LATAM']];
  var CLOCKS = [['Austin', 'America/Chicago'], ['S\u00e3o Paulo', 'America/Sao_Paulo'], ['Ireland', 'Europe/Dublin'], ['India', 'Asia/Kolkata'], ['Singapore', 'Asia/Singapore'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney'], ['UTC', 'UTC']];
  // Parts of APJC: name, countries, map view
  var SUBS = { ANZ: ['ANZ', 'AU NZ PG FJ TO', [[-47, 111], [-8, 179]]], CN: ['Greater China', 'CN HK TW', [[17, 74], [53, 135]]], IN: ['India', 'IN', [[6, 67], [36, 98]]], JP: ['Japan', 'JP', [[29, 127], [46, 147]]], KR: ['South Korea', 'KR', [[32.5, 123], [40, 132]]], MS: ['Malaysia and Singapore', 'MY SG', [[-1, 98], [8, 120]]], EM: ['South Asia and emerging', 'BD PK LK NP MM VN TH PH ID KH AF KP', [[-11, 60], [38, 142]]] };
  var SEV = { 5: 'Critical', 4: 'High', 3: 'Medium', 2: 'Low' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var store = { get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  var S = { region: store.get('ih2_region', 'ALL'), view: 'overview', q: '', cat: '', sub: '', win: '', heat: false, nature: false, sort: 'rel', sel: null, data: { shown: [], hidden: [], raw: 0 }, loaded: false, err: null, hiddenOpen: false, src: {}, brief: '' };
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
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, path.indexOf('/ai/') === 0 ? 90000 : 30000);
    return fetch(API + path, { signal: ctl.signal }).then(function (r) { if (!r.ok) throw new Error('The service answered with error ' + r.status); return r.json(); })
      .then(function (d) { S.src[path.split('?')[0]] = { ok: true, at: Date.now() }; return d; }, function (e) { S.src[path.split('?')[0]] = { ok: false, at: Date.now(), msg: e.name === 'AbortError' ? 'No answer in time' : (e.message || 'Could not connect') }; throw e; })
      .finally(function () { clearTimeout(t); status(); });
  }
  function cached(path) { var c = cache[path]; if (c && Date.now() - c.at < 3e5) return c.p; var p = get(path); cache[path] = { at: Date.now(), p: p }; p.catch(function () { delete cache[path]; }); return p; }

  function load() {
    return get('/incidents').then(function (d) { rawFeed = Array.isArray(d) ? d : []; S.err = null; S.loaded = true; rebuild(); }, function (e) { S.err = e; S.loaded = true; })
      .then(function () { status(); regions(); if (S.view === 'overview') { list(); pins(); } ticker(); });
  }
  function rebuild() { S.data = S.hist ? C.process(S.hist, SITES, { disliked: dislikes(), now: Date.parse(S.day + 'T23:59:59Z') }) : C.process(rawFeed, SITES, { disliked: dislikes() }); }
  function newest() { return rawFeed.reduce(function (m, i) { var t = Date.parse(i.time); return t > m && t < Date.now() + 36e5 ? t : m; }, 0); }
  function pickDay(d) {
    S.sel = null; S.win = /^w/.test(d) ? d : ''; if (S.win) d = ''; S.day = d; if (!d) { S.hist = null; rebuild(); regions(); list(); pins(); detail(); return; }
    $('#list').innerHTML = '<li class="empty"><b>Loading ' + h(d) + '</b></li>';
    cached('/dailybrief?date=' + d).then(function (r) { if (S.day !== d) return; S.hist = r.incidents || []; rebuild(); regions(); list(); pins(); detail(); }, function () { toast('That day did not load'); S.day = ''; $('#hday').value = ''; list(); });
  }
  function days(sel, value) { cached('/archive').then(function (a) { var s = $(sel); if (!s || !Array.isArray(a) || s.dataset.done) return; s.dataset.done = 1; a.slice().sort().reverse().forEach(function (d) { if (/^\d{4}-\d\d-\d\d$/.test(d)) { var o = document.createElement('option'); o.value = d; o.textContent = d; s.appendChild(o); } }); s.value = value || ''; }).catch(function () { toast('Past days could not be listed'); }); }
  function physical() { var from = S.hist ? 0 : Date.now() - ({ w1: 1, w6: 6, w24: 24, w168: 168 }[S.win] || 48) * 36e5; return S.data.shown.filter(function (i) { return i.ts >= from; }); }
  function inSub(iso) { return S.region !== 'APJC' || !S.sub || SUBS[S.sub][1].split(' ').indexOf(iso) >= 0; }
  function inRegion(i) { return S.region === 'ALL' || i.loc.region === S.region && inSub(i.loc.iso); }
  function filtered(any) {
    var q = S.q.toLowerCase(), a = physical().filter(function (i) { return inRegion(i) && (any || !S.cat || i.cat === S.cat) && (!q || (i.title + ' ' + i.source + ' ' + (i.loc.country || '') + ' ' + i.loc.sites.map(function (s) { return s.name; }).join(' ')).toLowerCase().indexOf(q) >= 0); });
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
      return '<button type="button" data-r="' + r[0] + '" aria-pressed="' + (S.region === r[0]) + '"><b>' + r[1] + '</b><em aria-label="' + n + ' incidents">' + (S.loaded && !S.err ? n : '') + '</em></button>';
    }).join('');
    var sb = $('#subs'); sb.hidden = S.region !== 'APJC';
    sb.innerHTML = '<button type="button" data-sub="" aria-pressed="' + !S.sub + '">All APJC</button>' + Object.keys(SUBS).map(function (k) { return '<button type="button" data-sub="' + k + '" aria-pressed="' + (S.sub === k) + '">' + SUBS[k][0] + '</button>'; }).join('');
    breaking(); clocks(); siteAlerts();
  }
  // The running lines. The text is repeated once so the loop has no gap; the copy is hidden from screen readers.
  function run(id, html) { var e = document.getElementById(id); if (!e || e.dataset.v === html) return; e.dataset.v = html; e.innerHTML = '<span>' + html + '</span><span aria-hidden="true">' + html.replace(/<(button|a) /g, '<$1 tabindex="-1" ') + '</span>'; e.style.animationDuration = Math.max(30, Math.round(e.scrollWidth / 2 / 55)) + 's'; }
  function breaking() {
    var a = S.data.shown.filter(function (i) { return i.dated && i.sev >= 4 && i.cat !== 'cyber' && Date.now() - i.ts < 24 * 36e5; }).sort(function (x, y) { return y.ts - x.ts; }).slice(0, 25);
    run('brun', a.length ? a.map(function (i) { return '<button type="button" class="tick sev' + i.sev + '" data-go="' + h(i.id) + '"><i class="dot"></i>' + h(i.title) + '<small>' + h((i.loc.country ? i.loc.country + ', ' : '') + ago(i.ts)) + '</small></button>'; }).join('') : '<span class="tick">' + (S.loaded ? 'No high or critical reports in the last 24 hours' : 'Loading') + '</span>');
  }
  var MONEY = /\b(shares|stocks?|wall street|nasdaq|earnings|quarterly|profits?|interest rates?|inflation|central bank|layoffs?|job cuts|ipo|acquisition|merger|tariffs?|chipmakers?|nvidia|dell technologies)\b/i;
  function ticker() {
    var cats = ['global', 'shares', 'currencies', 'commodities'];
    Promise.all(cats.map(function (c) { return cached('/markets?cat=' + c).then(function (d) { return d.tiles || []; }, function () { return []; }); })).then(function (r) {
      var t = [].concat.apply([], r).filter(function (x) { return x.price != null && !/^(CL|NG|BZ|RB|HO)=F$/.test(x.symbol); });
      var news = rawFeed.filter(function (i) { return i.dated === true && MONEY.test(i.title) && !/\b(oil|fuel|gas|petrol)\b/i.test(i.title) && Date.now() - Date.parse(i.time) < 24 * 36e5; }).sort(function (a, b) { return Date.parse(b.time) - Date.parse(a.time); }).slice(0, 12);
      if (!t.length && !news.length) { run('mrun', '<span class="tick">' + (S.loaded ? 'Prices are not available right now' : 'Loading') + '</span>'); return; }
      run('mrun', t.map(function (x) { var p = Number(x.changePct), up = p >= 0; return '<span class="tick"><b>' + h(x.name) + '</b> ' + Number(x.price).toLocaleString('en-AU', { maximumFractionDigits: x.price < 10 ? 4 : 2 }) + (isFinite(p) ? ' <span class="' + (up ? 'up' : 'down') + '">' + (up ? '\u25b2 ' : '\u25bc ') + Math.abs(p).toFixed(2) + '%</span>' : '') + '</span>'; }).join('') + news.map(function (i) { return '<span class="tick">' + link(i.link, i.title) + ' <small>' + ago(Date.parse(i.time)) + '</small></span>'; }).join(''));
    });
  }
  function clocks() { document.querySelectorAll('[data-tz]').forEach(function (e) { e.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: e.dataset.tz }); }); }

  function when(i) { return i.dated ? ago(i.ts) : 'no publish date'; }
  function where(i) {
    if (i.loc.basis === 'place') return i.loc.place + (i.loc.country && i.loc.country !== i.loc.place ? ', ' + i.loc.country : '');
    if (i.loc.basis === 'exact') return i.loc.km + ' km from ' + i.loc.sites.map(function (s) { return s.name; }).join('') ;
    if (i.loc.sites.length) return i.loc.sites.map(function (s) { return s.name; }).slice(0, 2).join(', ');
    return i.loc.country || 'Location not stated';
  }
  function row(i) {
    var place = i.loc.sites.length ? '<span class="near">' + h(where(i)) + '</span>' : h(where(i));
    return '<li><button class="item sev' + i.sev + '" type="button" data-id="' + h(i.id) + '" aria-current="' + (S.sel === i.id) + '"><span class="dot" role="img" aria-label="' + SEV[i.sev] + '"></span><span><strong>' + h(i.title) + '</strong><span class="meta">' + place + ', ' + h(C.CATEGORIES[i.cat].toLowerCase()) + '. ' + h(i.source) + (i.also.length ? ' and ' + i.also.length + ' more' : '') + ', ' + when(i) + '</span></span></button></li>';
  }
  function list() {
    var el = $('#list'); if (!el) return; var top = el.scrollTop;
    if (!S.loaded) { el.innerHTML = '<li class="empty"><b>Loading incidents</b>The feed is large, so this can take a few seconds.</li>'; return; }
    if (S.err) { el.innerHTML = '<li class="empty"><b>The incident feed did not load</b>Check your connection, then select Refresh.</li>'; return; }
    var a = filtered(), site = function (i) { return i.loc.sites.length && i.cat !== 'cyber'; }, near = a.filter(site), rest = a.filter(function (i) { return !site(i) && i.loc.region; }), none = a.filter(function (i) { return !i.loc.region; }), out = '';
    out += '<li class="group">In a city with a Dell site <span>' + near.length + '</span></li>' + (near.length ? near.map(row).join('') : '<li class="empty">Nothing reported in a site city for this selection.</li>');
    out += '<li class="group">Elsewhere <span>' + rest.length + '</span></li>' + (rest.length ? rest.slice(0, 150).map(row).join('') : '<li class="empty">No other incidents match. Clear the search or choose another region.</li>');
    if (none.length) out += '<li class="group">No single country <span>' + none.length + '</span></li>' + none.map(row).join('');
    chips(); siteAlerts(); var hid = S.data.hidden;
    out += '<li class="group">Filtered out <span><button class="btn" type="button" id="tog" aria-expanded="' + S.hiddenOpen + '">' + (S.hiddenOpen ? 'Hide' : 'Show') + ' ' + hid.length + '</button></span></li>';
    if (S.hiddenOpen) out += hid.slice(0, 200).map(function (i) { return '<li class="item" style="cursor:default"><span></span><span>' + link(i.link, i.title) + '<span class="meta" style="display:block">' + h(i.why) + '. ' + h(i.source) + '</span></span></li>'; }).join('');
    el.innerHTML = out; el.scrollTop = top;
  }

  /* Dell site alerts: what is happening at or near a site, nearest and most serious first */
  function radius() { return +store.get('ih2_radius', '100') || 100; }
  function hiddenAlerts() { try { return JSON.parse(sessionStorage.getItem('ih2_alerts_hidden') || '[]'); } catch (e) { return []; } }
  var PHYS = { conflict: 1, violence: 1, unrest: 1, hazard: 1, transport: 1, labour: 1, infra: 1, health: 1, supply: 1 };
  function action(sev, k, wide) {
    if (wide) return sev >= 5 ? ['Notify regional lead', 4] : ['Monitor closely', 3];
    if (sev >= 4 && k < 30) return ['Alert security team', 5]; if (sev >= 4 && k < 100) return ['Notify regional lead', 4];
    return sev >= 3 && k < 50 ? ['Monitor closely', 3] : ['For awareness', 2];
  }
  // Every alert for the chosen region: threats first, then things to watch, then minor items nearby.
  function collect(R) {
    var soft = function (p) { return p.catch(function () { return {}; }); };
    return Promise.all([soft(cached('/weather/disasters')), soft(cached('/gdacs/rss')), soft(cached('/aviation/disruptions'))]).then(function (d) {
      var out = [], seen = {}, gone = hiddenAlerts();
      var ok = function (s) { return S.region === 'ALL' || s.region === S.region && inSub(s.country); };
      var near = function (la, lo) { var b = null, n = 0; SITES.forEach(function (s) { if (!ok(s)) return; var k = C.km(la, lo, s.lat, s.lon); if (k <= R) n++; if (!b || k < b.k) b = { k: k, s: s }; }); return b && { k: b.k, s: b.s, n: n }; };
      var add = function (id, x) { if (seen[x.title] || gone.indexOf(id) >= 0) return; seen[x.title] = 1; x.id = id; out.push(x); };
      S.data.shown.forEach(function (i) {
        if (!PHYS[i.cat] || !inRegion(i) || !S.hist && Date.now() - i.ts > 48 * 36e5) return;
        var x = { cat: i.cat, sev: i.sev, title: i.title, go: i.id, src: i.source, when: when(i), ts: i.ts, impact: i.impact, lat: i.loc.lat, lon: i.loc.lon }, b;
        if (i.loc.basis === 'city') { x.k = 0; x.s = i.loc.sites[0]; add(i.id, x); }
        else if (i.loc.basis === 'place' || i.loc.basis === 'exact') { b = near(i.loc.lat, i.loc.lon); if (b && b.k <= R) { x.k = b.k; x.s = b.s; x.at = i.loc.place; add(i.id, x); } }
        // Only when it is not already listed by distance: an attack 13 km away must never be shown as 'whole country'.
        if (x.k === undefined && i.sev >= 4 && i.loc.iso && /^(conflict|hazard|unrest|infra|violence)$/.test(i.cat)) { var c = SITES.filter(function (s) { return s.country === i.loc.iso && ok(s); }); if (c.length) { x.wide = true; x.k = 9999; x.s = c[0]; x.n = c.length; x.country = i.loc.country; add(i.id, x); } }
      });
      (d[0].events || []).concat(d[1].items || []).forEach(function (e) { var la = parseFloat(e.lat), lo = parseFloat(e.lng == null ? e.lon : e.lng), ts = Date.parse(e.time || e.timestamp); if (!isFinite(la) || !isFinite(lo) || !la && !lo || !(Date.now() - ts < 3 * 864e5)) return; var b = near(la, lo); if (b && b.k <= R) add('n' + e.title, { cat: 'hazard', k: b.k, s: b.s, sev: /red|critical/i.test(e.severity) ? 5 : /orange|high/i.test(e.severity) ? 4 : /green|low/i.test(e.severity) ? 2 : 3, title: e.title, link: e.link || e.url, src: e.source || 'GDACS', when: ago(ts), ts: ts, lat: la, lon: lo }); });
      (d[2].disruptions || []).forEach(function (e) { if (e.lat == null) return; var b = near(+e.lat, +e.lng); if (b && b.k <= R) add('a' + e.airport_name, { cat: 'transport', k: b.k, s: b.s, sev: 2, title: e.airport_name + ': restricted', link: e.link, src: /ONGOING/.test(e.source_type || '') ? 'Standing entry, confirm before travel' : 'Live report', when: '', ts: 0, lat: +e.lat, lon: +e.lng }); });
      out.forEach(function (x) {
        var threat = /^(violence|conflict|unrest|hazard|infra)$/.test(x.cat); x.act = action(x.sev, x.k, x.wide);
        if (!threat && x.sev < 4) x.act = ['For awareness', 2];
        x.tier = x.act[1] >= 5 || x.act[1] === 4 && !x.wide ? 0 : x.act[1] >= 3 ? 1 : 2;
      });
      return out.sort(function (a, b) { return a.tier - b.tier || b.act[1] - a.act[1] || b.sev - a.sev || a.k - b.k; });
    });
  }
  function placeText(x) { return x.wide ? h(x.country) + ', whole country' : 'Dell ' + h(x.s.name); }
  function distText(x) { return x.wide ? x.n + (x.n > 1 ? ' Dell sites' : ' Dell site') : x.k < 1 ? 'Same city' : Math.round(x.k) + ' km away' + (x.at ? ', ' + h(x.at) : ''); }
  var alerts = [];
  function siteAlerts() {
    if (!S.loaded) return; var R = radius();
    collect(R).then(function (out) {
      alerts = out; banner(); var el = $('#alerts'); if (!el) return;
      var card = function (x) {
        return '<article class="alert sev' + x.act[1] + '"><div class="act"><i class="dot"></i>' + x.act[0] + '<button type="button" class="hide" data-hide="' + h(x.id) + '" aria-label="Hide this alert">Hide</button></div><b>' + placeText(x) + '</b><span class="km">' + distText(x) + '</span>' +
          '<button type="button" class="ttl" data-alert="' + h(x.id) + '">' + h(x.title) + '</button>' + (x.impact ? '<p>' + h(x.impact) + '</p>' : '') + '<div class="meta">' + h(x.src) + (x.when ? ', ' + x.when : '') + '</div></article>';
      };
      var sect = function (t, tier, none) { var a = out.filter(function (x) { return x.tier === tier; }); return a.length || none ? '<h3 class="tier t' + tier + '">' + t + ' <span>' + a.length + '</span></h3>' + (a.map(card).join('') || '<p class="empty">' + none + '</p>') : ''; };
      var low = out.filter(function (x) { return x.tier === 2; });
      el.innerHTML = sect('Threat near a site', 0, 'No serious threat reported within ' + R + ' km of a Dell site in the last 48 hours.') + sect('Watch', 1) + (low.length ? '<details class="lowd"><summary>Minor, for awareness (' + low.length + ')</summary>' + low.map(card).join('') + '</details>' : '');
      rings();
    });
  }
  // The strip at the top of every page, so a threat near a site is seen at once.
  function banner() {
    var b = $('#threat'), a = alerts.filter(function (x) { return x.tier === 0; }); if (!b) return; b.className = 'threat' + (a.length ? ' on' : '');
    if (a.length < 2) S.more = false;
    b.innerHTML = a.length ? '<b>Threat near ' + placeText(a[0]) + ', ' + distText(a[0]) + '</b><button type="button" data-alert="' + h(a[0].id) + '">' + h(a[0].title) + '</button><span>' + a[0].when + '</span>' + (a.length > 1 ? '<button type="button" class="more" id="tmoreb" aria-controls="tmore" aria-expanded="' + !!S.more + '">' + (S.more ? 'Close list' : (a.length - 1) + ' more') + '</button>' : '') : '<span>No serious threat reported within ' + radius() + ' km of a Dell site in the last 48 hours' + (S.region === 'ALL' ? '' : ' in this region') + '.</span>';
    moreThreats();
  }
  // The other threats, listed under the strip. It lies over the page, so the map does not jump.
  function moreThreats() {
    var e = $('#tmore'), b = $('#threat'), a = alerts.filter(function (x) { return x.tier === 0; }).slice(1); if (!e || !b) return;
    if (!a.length) S.more = false; e.hidden = !S.more; if (e.hidden) { e.innerHTML = ''; return; }
    e.style.top = b.getBoundingClientRect().bottom + 'px';
    e.innerHTML = '<ul>' + a.map(function (x) { return '<li><b>' + placeText(x) + '</b><span class="km">' + distText(x) + '</span><button type="button" data-alert="' + h(x.id) + '">' + h(x.title) + '</button><span class="meta">' + h(x.src) + (x.when ? ', ' + x.when : '') + '</span></li>'; }).join('') + '</ul>';
  }
  // Red rings on the map around threats, with a line to the site when one is opened.
  function rings() {
    if (!map) return; if (map.rings) map.rings.remove(); map.rings = L.layerGroup().addTo(map);
    alerts.filter(function (x) { return x.tier === 0; }).forEach(function (x) { L.marker([x.lat, x.lon], { icon: L.divIcon({ className: 'ring', iconSize: [44, 44], html: '<i></i>' }), interactive: false, keyboard: false }).addTo(map.rings); });
  }
  function openAlert(id) {
    var x = alerts.find(function (y) { return y.id === id; }); if (!x) return; if (S.more) { S.more = false; banner(); }
    var show = function () {
      if (x.go) pick(x.go); else if (safe(x.link)) window.open(safe(x.link), '_blank', 'noopener');
      if (!map || x.wide || x.lat == null) return; rings(); var line = [[x.s.lat, x.s.lon], [x.lat, x.lon]];
      [10, 30].forEach(function (k) { L.circle(line[0], { radius: k * 1000, color: css('--accent'), weight: 1.2, dashArray: '4 5', fill: false, interactive: false }).addTo(map.rings); L.marker([x.s.lat + k / 111, x.s.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'ringt', iconSize: [60, 18], html: k + ' km' }) }).addTo(map.rings); });
      if (x.k >= 1) L.polyline(line, { color: css('--s5'), weight: 3, interactive: false }).addTo(map.rings);
      L.circleMarker(line[0], { radius: 7, color: css('--accent'), weight: 3, fillOpacity: 1, fillColor: css('--panel') }).addTo(map.rings).bindTooltip('Dell ' + h(x.s.name) + (x.k >= 1 ? ': ' + Math.round(x.k) + ' km' : ''), { permanent: true, direction: 'bottom', className: 'sitet' });
      map.fitBounds(L.latLngBounds(line).pad(.6), { maxZoom: 11, paddingTopLeft: [20, 60], paddingBottomRight: [innerWidth > 900 ? 420 : 20, 20], animate: false });
    };
    if (S.view !== 'overview') { location.hash = 'overview'; setTimeout(show, 250); } else show();
  }
  function chips() {
    var e = $('#chips'); if (!e) return; var a = filtered(true), n = {}; a.forEach(function (i) { n[i.cat] = (n[i.cat] || 0) + 1; });
    e.innerHTML = '<button type="button" data-cat="" aria-pressed="' + !S.cat + '">All <em>' + a.length + '</em></button>' + Object.keys(C.CATEGORIES).map(function (k) { return '<button type="button" data-cat="' + k + '" aria-pressed="' + (S.cat === k) + '">' + C.CATEGORIES[k] + ' <em>' + (n[k] || 0) + '</em></button>'; }).join('');
  }
  function overview() {
    $('#main').innerHTML = '<div class="over"><div class="chips" id="chips" role="group" aria-label="Type of incident"></div><div class="desk"><section class="alerts" aria-labelledby="al-h"><div class="group"><h2 id="al-h">Dell site alerts</h2><select class="ctl" id="radius" aria-label="Distance from a Dell site">' + [25, 50, 100, 200, 500].map(function (k) { return '<option value="' + k + '"' + (radius() === k ? ' selected' : '') + '>Within ' + k + ' km</option>'; }).join('') + '</select></div><div id="alerts"><p class="empty">Loading</p></div></section><section class="col" aria-label="Incidents"><div class="bar"><input id="q" type="search" placeholder="Search incidents, places or sources" aria-label="Search incidents" value="' + h(S.q) + '"><select id="sort" aria-label="Order"><option value="rel">Most relevant</option><option value="new"' + (S.sort === 'new' ? ' selected' : '') + '>Newest</option></select><select id="hday" aria-label="Period">' + [['w1', 'Last hour'], ['w6', 'Last 6 hours'], ['w24', 'Last 24 hours'], ['', 'Latest 48 hours'], ['w168', 'Last 7 days']].map(function (o) { return '<option value="' + o[0] + '"' + (S.win === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><ul class="list" id="list"></ul></section><section class="stage" aria-label="Map"><div id="map"></div><div class="layers"><button class="btn" type="button" data-layer="heat" aria-pressed="' + S.heat + '">Heatmap</button><button class="btn" type="button" data-layer="nature" aria-pressed="' + S.nature + '">Nature events</button></div><div class="key">' +
      [5, 4, 3, 2].map(function (s) { return '<span class="sev' + s + '"><i class="dot"></i>' + SEV[s] + '</span>'; }).join('') + '<span><i class="sq"></i>Dell site</span></div><div id="detail"></div></section></div></div>';
    mapInit(); list(); pins(); detail(); days('#hday', S.day || S.win);
  }
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function mapInit() {
    map = null; if (!window.L) { $('#map').innerHTML = '<p class="empty"><b>The map did not load</b>Incidents are still listed.</p>'; return; }
    map = worldMap('map', { position: 'bottomright', region: place() }); layer = L.layerGroup().addTo(map);
  }
  // One world at any screen width, with country names. Used by Overview and Cyber attacks.
  var VIEW = { ALL: [[-56, -170], [74, 178]], AMER: [[24, -130], [60, -60]], EMEA: [[-35, -18], [66, 62]], APJC: [[-45, 62], [50, 179]], LATAM: [[-55, -112], [31, -36]] };
  Object.keys(SUBS).forEach(function (k) { VIEW[k] = SUBS[k][2]; });
  function place() { return S.region === 'APJC' && S.sub || S.region; }
  function worldMap(id, o) {
    var m = L.map(id, { minZoom: 0, maxZoom: 12, zoomSnap: .25, zoomControl: false, maxBounds: [[-85, -180], [85, 180]], maxBoundsViscosity: 1, scrollWheelZoom: o.wheel !== false, center: [25, 10], zoom: 2 });
    L.control.zoom({ position: o.position }).addTo(m);
    var base = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_' + (document.documentElement.dataset.theme === 'light' ? 'Light' : 'Dark') + '_Gray_', world = [[-85.06, -180], [85.06, 180]];
    L.tileLayer(base + 'Base/MapServer/tile/{z}/{y}/{x}', { attribution: 'Natural Earth, Esri, HERE, Garmin, OpenStreetMap contributors', noWrap: true, bounds: world, minZoom: 7, maxZoom: 12 }).addTo(m);
    // World and region views use a built-in outline, sharp at any size. Esri street maps take over close up.
    var W = window.INFOHUB_WORLD, pane = m.createPane('land'); pane.style.zIndex = 210; pane.style.pointerEvents = 'none';
    var ink = L.canvas({ pane: 'land', padding: .4 }), shape = function (x, st, line) { L[line ? 'polyline' : 'polygon'](x, Object.assign({ renderer: ink, interactive: false, smoothFactor: .6, weight: 0 }, st)).addTo(m); };
    shape(W.land, { fillColor: css('--land'), fillOpacity: 1 }); shape(W.lakes, { fillColor: css('--sea'), fillOpacity: 1 });
    shape(W.lines, { color: css('--border'), weight: .9 }, true); shape(W.open, { color: css('--border'), weight: .9, dashArray: '3 3' }, true);
    function near() { var close = m.getZoom() >= 7; pane.style.display = close ? 'none' : ''; m.getPane('tilePane').style.display = close ? '' : 'none'; } m.on('zoomend', near);
    // Leaflet can try to redraw a canvas after its map has gone.
    m.on('unload', function () { ink._redraw = ink._draw = ink._clear = function () {}; });
    // City and road names from Esri once zoomed in; country names are drawn here so they stay sharp.
    L.tileLayer(base + 'Reference/MapServer/tile/{z}/{y}/{x}', { noWrap: true, bounds: world, minZoom: 7, maxZoom: 12 }).addTo(m);
    m.createPane('names').style.zIndex = 350; m.getPane('names').style.pointerEvents = 'none';
    var names = L.layerGroup().addTo(m), taken = [], pen = document.createElement('canvas').getContext('2d');
    function draw() {
      names.clearLayers(); var z = m.getZoom(); if (z >= 7) return;
      var size = z < 2.5 ? 11 : z < 4 ? 12 : 13, boxes = [], pinned = {}; pen.font = '500 ' + size + 'px Archivo, "Segoe UI", sans-serif';
      taken.forEach(function (t) { var p = m.project([t.lat, t.lon]); boxes.push([p.x - t.r, p.y - t.r, p.x + t.r, p.y + t.r, t.r <= 5]); });
      window.INFOHUB_NAMES.map(function (n, k) { return { n: n, k: k }; }).filter(function (x) { return x.k < 45 || z >= 2.6 && x.k < 100 || z >= 3.4; }).forEach(function (x) {
        var n = x.n, c = m.project([n[1], n[2]]), w = pen.measureText(n[0]).width / 2 + 3, hh = size / 2 + 2;
        // Try the centre first, then below and above any incident marker. Large countries may sit over a site square.
        [0, 1, -1, 1.8, -1.8].concat(x.k < 60 ? [100, 101, 99, 101.8, 98.2] : []).some(function (s) {
          var over = s > 50; if (over) s -= 100;
          var y = c.y + s * 20, b = [c.x - w, y - hh, c.x + w, y + hh];
          if (boxes.some(function (o) { return !(over && o[4]) && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; })) return false;
          boxes.push(b); L.marker(m.unproject([c.x, y]), { pane: 'names', interactive: false, keyboard: false, icon: L.divIcon({ className: 'cname', iconSize: [w * 2, hh * 2], html: '<span style="font-size:' + size + 'px">' + h(n[0]) + '</span>' }) }).addTo(names); return true;
        });
      });
    }
    m.setTaken = function (t) { taken = t; draw(); };
    m.show = function (r) { m.fitBounds(VIEW[r] || VIEW.ALL, { animate: false }); if (!VIEW[r] || r === 'ALL') m.setView([o.lat || 24, 8], m.getMinZoom(), { animate: false }); };
    function fit() { var s = m.getSize(); if (!s.x) return; var z = Math.max(1, Math.ceil(Math.log2(Math.max(s.x, s.y) / 256) * 100) / 100), atMin = m.getZoom() <= m.getMinZoom() + .01; m.setMinZoom(z); if (atMin && m._ready) m.setView(m.getCenter(), z, { animate: false }); }
    fit(); m._ready = true; m.show(o.region); m.on('resize', fit); m.on('zoomend', draw); near(); draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (m.getContainer().isConnected) draw(); });
    return m;
  }
  function pins() {
    if (!map) return; layer.clearLayers(); var ac = css('--accent'), groups = {}, taken = [];
    if (!map.getPane('heat')) { map.createPane('heat').style.zIndex = 340; map.getPane('heat').style.filter = 'blur(12px)'; map.getPane('heat').style.pointerEvents = 'none'; map.hot = L.svg({ pane: 'heat', padding: .4 }); }
    SITES.filter(function (s) { return S.region === 'ALL' || s.region === S.region && inSub(s.country); }).forEach(function (s) {
      taken.push({ lat: s.lat, lon: s.lon, r: 5 });
      L.marker([s.lat, s.lon], { keyboard: false, icon: L.divIcon({ className: '', iconSize: [9, 9], html: '<div style="width:9px;height:9px;border:2px solid ' + ac + '"></div>' }) }).bindTooltip(h(s.name) + (s.n > 1 ? ', ' + s.n + ' buildings' : '')).addTo(layer);
    });
    filtered().forEach(function (i) { if (i.loc.lat === null) return; var k = i.loc.lat + ',' + i.loc.lon; (groups[k] = groups[k] || []).push(i); });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k], mx = g.reduce(function (m, i) { return Math.max(m, i.sev); }, 0), first = g.filter(function (i) { return i.sev === mx; })[0], country = first.loc.basis === 'country'; taken.push({ lat: first.loc.lat, lon: first.loc.lon, r: Math.min(22, 7 + Math.sqrt(g.length) * 2.4) });
      var m = L.circleMarker([first.loc.lat, first.loc.lon], { radius: Math.min(22, 7 + Math.sqrt(g.length) * 2.4), color: css('--s' + mx), weight: 2, dashArray: country ? '4 4' : null, fillColor: css('--s' + mx), fillOpacity: country ? .22 : .65 });
      m.bindTooltip('<b>' + h(country ? first.loc.country + ' (country level)' : where(first)) + '</b><br>' + (g.length > 1 ? g.length + ' incidents. Most severe: ' : '') + h(first.title)).on('click', function () { pick(first.id); }).addTo(layer);
      if (S.heat) L.circleMarker([first.loc.lat, first.loc.lon], { pane: 'heat', renderer: map.hot, interactive: false, stroke: false, radius: 26 + Math.sqrt(g.length) * 11, fillColor: css('--s' + mx), fillOpacity: .5 }).addTo(layer);
    }); map.setTaken(taken);
    if (S.nature) cached('/weather/disasters').then(function (d) { if (!map || S.view !== 'overview') return; (d.events || []).filter(function (e) { return e.lat != null && Date.now() - Date.parse(e.time) < 10 * 864e5; }).forEach(function (e) { L.marker([+e.lat, +(e.lng == null ? e.lon : e.lng)], { icon: L.divIcon({ className: 'nat', iconSize: [16, 15], html: '<svg viewBox="0 0 16 15" width="16" height="15"><path d="M8 1 15 14H1Z"/></svg>' }) }).bindTooltip('<b>' + h(e.title) + '</b><br>' + h(e.source) + ', ' + ago(Date.parse(e.time))).on('click', function () { if (safe(e.link)) window.open(safe(e.link), '_blank', 'noopener'); }).addTo(layer); }); }).catch(function () { toast('Nature events did not load'); });
  }
  function find(id) { return S.data.shown.find(function (i) { return i.id === id; }); }
  function pick(id) { S.sel = id; document.querySelectorAll('.item[data-id]').forEach(function (b) { b.setAttribute('aria-current', b.dataset.id === id); }); detail(); var i = find(id); if (map && i && i.loc.lat !== null) map.setView([i.loc.lat, i.loc.lon], i.loc.basis === 'country' ? 4 : 8, { animate: !matchMedia('(prefers-reduced-motion: reduce)').matches }); }
  function detail() {
    var el = $('#detail'), i = S.sel && find(S.sel); if (!el) return; if (!i) { el.innerHTML = ''; return; }
    var basis = { exact: 'Position published by the source', city: 'City named in the headline', country: 'Country only. No distance to a site can be given', none: 'No place named in the headline', place: 'City identified by AI. About ' + i.loc.km + ' km from Dell ' + (i.loc.near ? h(i.loc.near.name) : 'site') }[i.loc.basis];
    el.innerHTML = '<article class="detail" aria-labelledby="dh"><button class="btn x" type="button" id="close">Close</button><div class="in"><span class="chip sev' + i.sev + '"><i class="dot"></i>' + SEV[i.sev] + ', ' + h(C.CATEGORIES[i.cat].toLowerCase()) + '</span><h2 id="dh" tabindex="-1">' + h(i.title) + '</h2>' + (i.impact ? '<p><b>Possible effect:</b> ' + h(i.impact) + '</p>' : '') + (i.orig ? '<p class="meta">Translated by AI. Original: ' + h(i.orig) + '</p>' : '') + (i.summary && i.summary !== i.title ? '<p>' + h(cut(i.summary, 500)) + '</p>' : '') +
      '<dl><dt>Where</dt><dd>' + h(where(i)) + '</dd><dt>Basis</dt><dd>' + basis + '</dd><dt>Source</dt><dd>' + h(i.source) + '</dd><dt>' + (i.dated ? 'Published' : 'Collected') + '</dt><dd>' + h(i.ts ? new Date(i.ts).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : 'Unknown') + '</dd><dt>Why shown</dt><dd>' + h(i.why) + '</dd></dl>' +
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

  /* Travel: one country at a time, with what changed recently */
  var LV = { 1: 'Exercise normal safety precautions', 2: 'Exercise a high degree of caution', 3: 'Reconsider your need to travel', 4: 'Do not travel' }, US = { 1: 'Exercise normal precautions', 2: 'Exercise increased caution', 3: 'Reconsider travel', 4: 'Do not travel' };
  function day(s) { var t = Date.parse(s); if (isNaN(t)) return 'date not given'; var d = new Date(t), n = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(d.toISOString().slice(0, 10))) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? n + ' days ago' : d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
  function badge(l, small) { return '<span class="tl tl' + (+l || 0) + (small ? ' sm' : '') + '">' + (small ? '' : 'Level ') + (+l || '?') + '</span>'; }
  function lines(s) { return String(s || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z\u2018\u201c'"])/).filter(function (x) { return x.length > 3; }); }
  function extra(x, sites, here) {
    return '<section><h3>Dell sites here</h3><p>' + (sites.length ? h(sites.map(function (s) { return s.name; }).join(', ')) : 'None.') + '</p></section>' +
          '<section><h3>Reported here in the last 48 hours</h3>' + (here.length ? '<ul>' + here.map(function (i) { return '<li>' + link(i.link, i.title) + ' <span class="meta">' + SEV[i.sev] + ', ' + when(i) + '</span></li>'; }).join('') + '</ul>' : '<p>No relevant incidents reported.</p>') + '</section>';
  }
  function travel() {
    page('Travel advice', 'Official Australian Government advice from Smartraveller, with the United States level beside it.', '<span id="tchk" class="meta"></span>');
    cached('/traveladvisories').then(function (d) {
      var isos = {}; SITES.forEach(function (s) { (isos[s.country] = isos[s.country] || []).push(s); });
      var a = (d.advisories || []).filter(function (x) { return x.country; }).sort(function (x, y) { return String(x.country).localeCompare(y.country); });
      var home = function (x) { return x.country_code === 'AU'; }, stamp = function (x) { return home(x) ? 0 : Date.parse(x.updated) || 0; }, recent = a.filter(function (x) { return Date.now() - stamp(x) < 7.5 * 864e5; }).sort(function (x, y) { return stamp(y) - stamp(x) || (isos[y.country_code] ? 1 : 0) - (isos[x.country_code] ? 1 : 0) || y.level - x.level; });
      var dell = a.filter(function (x) { return isos[x.country_code]; }), high = dell.filter(function (x) { return x.level >= 3 || x.us && x.us.level >= 3; }).sort(function (x, y) { return y.level - x.level || (y.us ? y.us.level : 0) - (x.us ? x.us.level : 0); });
      var btn = function (x, note) { return '<li><button type="button" data-tc="' + h(x.country) + '">' + badge(x.level, 1) + '<span><b>' + h(x.country) + '</b>' + (isos[x.country_code] ? ' <em>Dell site</em>' : '') + (note ? '<small>' + note + '</small>' : '') + '</span></button></li>'; };
      fill('travel', '<div class="trav"><div class="tleft"><label class="tpick"><span>Country</span><select class="ctl" id="tsel"><optgroup label="Countries with a Dell site">' + dell.map(function (x) { return '<option>' + h(x.country) + '</option>'; }).join('') + '</optgroup><optgroup label="All other countries">' + a.filter(function (x) { return !isos[x.country_code]; }).map(function (x) { return '<option>' + h(x.country) + '</option>'; }).join('') + '</optgroup></select></label><div id="tcard"></div></div>' +
        '<aside><section><h2>Changed in the last 7 days</h2><ul class="tlist">' + (recent.length ? recent.slice(0, 14).map(function (x) { return btn(x, 'Updated ' + day(x.updated) + '. ' + h(cut(lines(x.text)[0], 110))); }).join('') : '<li class="empty">No advice has changed.</li>') + '</ul></section>' +
        '<section><h2>Dell countries at level 3 or 4</h2><ul class="tlist">' + (high.length ? high.map(function (x) { return btn(x, isos[x.country_code].length + (isos[x.country_code].length > 1 ? ' Dell sites' : ' Dell site') + (x.us ? '. US level ' + x.us.level : '')); }).join('') : '<li class="empty">None right now.</li>') + '</ul></section></aside></div>');
      $('#tchk').innerHTML = 'Updated once a day. Smartraveller read ' + ago(Date.parse(d.updated_at)) + (d.us_updated_at ? '. US advice read ' + ago(Date.parse(d.us_updated_at)) : '');
      var show = function (name) {
        var x = a.find(function (y) { return y.country === name; }) || recent.find(function (y) { return isos[y.country_code]; }) || a[0]; if (!x || !$('#tcard')) return; store.set('ih2_country', x.country); $('#tsel').value = x.country;
        document.querySelectorAll('[data-tc]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tc === x.country); });
        var here = S.data.shown.filter(function (i) { return i.loc.iso === x.country_code || i.loc.country === x.country; }).slice(0, 6), sites = isos[x.country_code] || [], L = lines(x.text);
        $('#tcard').innerHTML = home(x) ? '<article class="tcard"><header><div><h2>Australia</h2><p>Smartraveller covers travel outside Australia, so it gives no level for Australia itself.</p></div>' + (x.us ? '<div class="usb"><span class="meta">United States advice for Australia</span><br>' + badge(x.us.level) + '<p>' + h(US[x.us.level]) + '</p><p class="meta">Updated ' + day(x.us.updated) + '</p></div>' : '') + '</header>' + extra(x, sites, here) + '<footer>' + (x.us && safe(x.us.url) ? '<a class="btn main" target="_blank" rel="noopener noreferrer" href="' + h(x.us.url) + '">Open US advice</a>' : '') + '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.nationalsecurity.gov.au/national-threat-level">National terrorism threat level</a></footer></article>' : '<article class="tcard tl-b' + (+x.level || 0) + '"><header><div>' + badge(x.level) + '<h2>' + h(x.country) + '</h2><p><b>' + h(LV[x.level] || 'Level not stated') + '</b></p><p class="meta">Smartraveller, updated ' + day(x.updated) + '</p></div>' + (x.us ? '<div class="usb"><span class="meta">United States</span>' + badge(x.us.level) + '<p>' + h(US[x.us.level]) + '</p><p class="meta">Updated ' + day(x.us.updated) + '</p></div>' : '') + '</header>' +
          '<section><h3>What the advice says</h3><ul>' + L.map(function (s) { return '<li>' + h(s) + '</li>'; }).join('') + '</ul></section>' +
          extra(x, sites, here) +
          '<footer>' + (safe(x.url) ? '<a class="btn main" target="_blank" rel="noopener noreferrer" href="' + h(x.url) + '">Open full advice on Smartraveller</a>' : link('https://www.smartraveller.gov.au/destinations', 'Open Smartraveller')) + (x.us && safe(x.us.url) ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + h(x.us.url) + '">Open US advice</a>' : '') + '</footer></article>';
      };
      show(store.get('ih2_country', '')); $('#tsel').onchange = function () { show($('#tsel').value); };
      document.querySelectorAll('[data-tc]').forEach(function (b) { b.onclick = function () { show(b.dataset.tc); $('#tcard').scrollIntoView({ block: 'nearest' }); }; });
    }).catch(fail('travel', 'Travel advice'));
  }
  function mentions() {
    page('Dell mentions', 'Public web reports that name Dell: layoffs, leaks and breaches. These are unverified and need checking at the source.');
    cached('/threats-leaks').then(function (d) {
      var all = d.cases || [], uniq = function (k) { return all.map(function (c) { return c[k]; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(); };
      var count = function (f) { return all.filter(f).length; }, opt = function (id, label, vals) { return '<select class="ctl" id="' + id + '" aria-label="' + label + '"><option value="">' + label + '</option>' + vals.map(function (v) { return '<option>' + h(v) + '</option>'; }).join('') + '</select>'; };
      fill('mentions', '<div class="stack"><p class="lead"><b>' + all.length + (all.length === 1 ? ' report' : ' reports') + '</b>: ' + count(function (c) { return c.severity === 'High'; }) + ' high severity, ' + count(function (c) { return /leak|breach/i.test(c.category); }) + ' possible leaks, ' + count(function (c) { return /leader|elt/i.test(c.category + ' ' + c.target); }) + ' about leadership.</p><div class="finder">' + opt('mt', 'All types', uniq('category')) + opt('ms', 'All severity', uniq('severity')) + opt('mg', 'All targets', uniq('target')) + '</div><div id="mlist"></div></div>');
      var draw = function () { var v = function (id) { return $('#' + id) ? $('#' + id).value : ''; }, el = $('#mlist'); if (el) el.innerHTML = table(['Report', 'Type', 'Severity', 'Confidence', 'Published'], all.filter(function (c) { return (!v('mt') || c.category === v('mt')) && (!v('ms') || c.severity === v('ms')) && (!v('mg') || c.target === v('mg')); }).map(function (c) { return '<tr><td>' + link((c.source_links || [])[0], c.title) + '<div class="meta">' + h((c.sources || []).join(', ')) + '</div></td><td>' + h(c.category) + '</td><td>' + h(c.severity) + '</td><td>' + h(c.confidence) + '</td><td class="n">' + h(String(c.first_seen || '').slice(0, 10)) + '</td></tr>'; }), 'No reports match.'); };
      draw(); ['mt', 'ms', 'mg'].forEach(function (id) { if ($('#' + id)) $('#' + id).onchange = draw; });
    }).catch(fail('mentions', 'Dell mentions'));
  }
  function briefing() {
    page('Briefing', 'A one-page summary built from the filtered incidents. Print it, or save it as a PDF from the print window.', '<div style="display:flex;gap:8px;flex-wrap:wrap"><select class="ctl" id="day" aria-label="Day"><option value="">Latest 48 hours</option></select><select class="ctl" id="aiwin" aria-label="Period for the AI briefing"><option value="24">AI: last 24 hours</option><option value="12">AI: last 12 hours</option><option value="8">AI: last 8 hours</option><option value="4">AI: last 4 hours</option></select><button class="btn" id="aibrief" type="button">Write with AI</button><button class="btn" id="exec" type="button">Executive report</button><button class="btn" id="copy" type="button">Copy text</button><button class="btn main" id="print" type="button">Print</button></div>');
    days('#day', S.brief);
    var draw = function (items, label) {
      var a = items.filter(function (i) { return i.cat !== 'cyber' && inRegion(i); }), near = a.filter(function (i) { return i.loc.sites.length; }).slice(0, 10), rest = a.filter(function (i) { return !i.loc.sites.length && i.sev >= 4; }).slice(0, 12);
      var li = function (i) { return '<li>' + link(i.link, i.title) + '<div class="meta">' + SEV[i.sev] + '. ' + h(where(i)) + '. ' + h(i.source) + '</div></li>'; };
      fill('briefing', '<article class="brief" id="paper"><header><h1>Security briefing</h1><p class="meta">' + h(label) + ', ' + h(S.region === 'ALL' ? 'all regions' : S.region) + '</p></header><p>' + a.length + ' relevant incidents, ' + a.filter(function (i) { return i.loc.sites.length; }).length + ' in a city with a Dell site.</p><section><h2>In site cities</h2>' + (near.length ? '<ul>' + near.map(li).join('') + '</ul>' : '<p>Nothing reported.</p>') + '</section><section><h2>High and critical elsewhere</h2>' + (rest.length ? '<ul>' + rest.map(li).join('') + '</ul>' : '<p>Nothing reported.</p>') + '</section><p class="meta">Selected by keyword rules from public news. Not verified by an analyst.</p></article>');
    };
    if (!S.brief) { if (S.loaded && !S.err) draw(S.data.shown, new Date().toLocaleDateString('en-AU', { dateStyle: 'long' })); else if (S.err) fail('briefing', 'The incident feed')(); return; }
    var day = S.brief; cached('/dailybrief?date=' + day).then(function (d) { if (S.brief !== day) return; draw(C.process(d.incidents || [], SITES, { disliked: dislikes(), now: Date.parse(day + 'T23:59:59Z') }).shown, day); }).catch(fail('briefing', 'That day'));
  }
  function health() {
    var c = S.data, names = { '/incidents': 'Incident feed', '/traveladvisories': 'Travel advisories', '/aviation/disruptions': 'Airports', '/threat-intel': 'Exploited vulnerabilities', '/threats-leaks': 'Dell mentions', '/archive': 'Archive', '/dailybrief': 'Past days', '/markets': 'Markets', '/vessel/monitored': 'Ships', '/port-disruptions': 'Shipping lanes', '/webcams/list': 'Webcams', '/oref/alerts': 'Israel alerts', '/gdacs/rss': 'Disaster alerts', '/radiation/sensors': 'Radiation', '/debt/countries': 'Public debt', '/aviation/news': 'Aviation news', '/convergence': 'Country signals' }, unk = rawFeed.filter(function (i) { return i.category === 'UNKNOWN'; }).length;
    $('#health').innerHTML = '<h2 id="health-h">Data status</h2><table><tbody>' + Object.keys(S.src).map(function (k) { var s = S.src[k]; return '<tr><td>' + h(names[k] || k) + '</td><td>' + (s.ok ? 'Working' : h(s.msg)) + '</td><td>' + ago(s.at) + '</td></tr>'; }).join('') + '</tbody></table><p>' + c.raw + ' items received, ' + c.hidden.length + ' filtered out, ' + c.shown.length + ' shown after merging duplicates.</p>' + (rawFeed.length && unk / rawFeed.length > .3 ? '<p class="note" style="margin-top:14px"><b>AI sorting is not keeping up.</b> The service left ' + Math.round(unk / rawFeed.length * 100) + '% of items uncategorised. This page sorts them with keyword rules instead.</p>' : '') + '<p style="margin-top:16px"><button class="btn main" type="button" id="hclose">Close</button></p>';
    $('#health').showModal();
  }

  var VIEWS = { overview: overview, travel: travel, mentions: mentions, briefing: briefing };
  function render() { if (map) { map.remove(); map = null; } document.querySelectorAll('#nav a').forEach(function (a) { if (a.hash === '#' + S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); VIEWS[S.view](); }
  function route() { var v = location.hash.slice(1); if (v === 'main') return; S.view = VIEWS[v] ? v : 'overview'; render(); $('#main').scrollTop = 0; }
  function theme(t) { document.documentElement.dataset.theme = t; $('#theme').textContent = t === 'light' ? 'Dark' : 'Light'; store.set('ih2_theme', t); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.home) { location.hash = 'overview'; return; }
    if (t.dataset.r) { S.region = t.dataset.r; store.set('ih2_region', S.region); regions(); if (S.view === 'overview') { list(); pins(); if (map) map.show(place()); } else render(); }
    else if (t.dataset.sub !== undefined) { S.sub = t.dataset.sub; regions(); if (S.view === 'overview') { list(); pins(); if (map) map.show(place()); } else render(); }
    else if (t.dataset.cat !== undefined) { S.cat = t.dataset.cat; list(); pins(); }
    else if (t.dataset.layer) { S[t.dataset.layer] = !S[t.dataset.layer]; t.setAttribute('aria-pressed', S[t.dataset.layer]); pins(); }
    else if (t.dataset.hold) { var held = document.getElementById(t.dataset.hold).classList.toggle('held'); t.setAttribute('aria-pressed', held); t.textContent = held ? 'Play' : 'Pause'; }
    else if (t.dataset.alert) openAlert(t.dataset.alert);
    else if (t.dataset.hide) { try { sessionStorage.setItem('ih2_alerts_hidden', JSON.stringify(hiddenAlerts().concat(t.dataset.hide).slice(-200))); } catch (err) { /* private mode */ } siteAlerts(); }
    else if (t.dataset.go) { var go = t.dataset.go; if (S.view !== 'overview') { location.hash = 'overview'; setTimeout(function () { pick(go); }, 120); } else pick(go); }
    else if (t.dataset.id) pick(t.dataset.id);
    else if (t.dataset.vote) vote(t.dataset.vote);
    else if (t.id === 'close') { var id = S.sel; S.sel = null; detail(); document.querySelectorAll('.item[data-id]').forEach(function (b) { if (b.dataset.id === id) { b.setAttribute('aria-current', 'false'); b.focus(); } }); }
    else if (t.id === 'tog') { S.hiddenOpen = !S.hiddenOpen; list(); }
    else if (t.id === 'theme') { theme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'); if (S.view === 'overview') render(); }
    else if (t.id === 'refresh') { cache = {}; t.disabled = true; t.textContent = 'Refreshing'; load().then(function () { if (S.view !== 'overview') render(); }).finally(function () { t.disabled = false; t.textContent = 'Refresh'; }); }
    else if (t.id === 'status') health(); else if (t.id === 'hclose') $('#health').close();
    else if (t.id === 'tmoreb') { S.more = !S.more; banner(); $('#tmoreb').focus(); }
    else if (t.id === 'print') window.print();
    else if (t.id === 'copy') { var p = $('#paper'); if (p) navigator.clipboard.writeText(p.innerText).then(function () { toast('Briefing copied'); }, function () { toast('Copying is blocked in this browser'); }); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'q') { S.q = e.target.value.trim(); list(); pins(); } });
  document.addEventListener('change', function (e) { var t = e.target; if (t.id === 'radius') { store.set('ih2_radius', t.value); siteAlerts(); } else if (t.id === 'sort') { S.sort = t.value; list(); } else if (t.id === 'hday') pickDay(t.value); else if (t.id === 'day') { S.brief = t.value; render(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.more) { S.more = false; banner(); return; } if (e.key === 'Escape' && S.sel && $('#close')) $('#close').click(); });
  window.addEventListener('hashchange', route);
  window.IH2 = { API: API, S: S, C: C, $: $, h: h, cut: cut, link: link, safe: safe, ago: ago, get: get, cached: cached, page: page, fill: fill, fail: fail, table: table, toast: toast, where: where, when: when, inRegion: inRegion, css: css, worldMap: worldMap, place: place, store: store, cat: C.CATEGORIES, sites: SITES, SEV: SEV, views: VIEWS, render: render,
    start: function () {
      theme(store.get('ih2_theme', 'dark'));
      $('#clocks').innerHTML = CLOCKS.map(function (c) { return '<span>' + c[0] + ' <b data-tz="' + c[1] + '"></b></span>'; }).join('');
      regions(); route(); ticker();
      load().then(function () { if (S.view !== 'overview') render(); });
    } };
  setInterval(function () { clocks(); status(); }, 15000); setInterval(function () { if (!document.hidden) ticker(); }, 5 * 6e4); setInterval(function () { if (!document.hidden) load(); }, 10 * 6e4);
})();
