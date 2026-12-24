/* InfoHub v2 core: pure logic, no DOM, no network. Tested by v2/tests/core.test.js */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.InfoHubCore = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // name | other words that mean the same place | region | ISO | lat,lon
  var COUNTRIES = [
    'United States|u.s.,usa,us military,california,texas,florida,new york,chicago,los angeles,ohio,tennessee,massachusetts,utah,oklahoma,north carolina|AMER|US|39,-98',
    'Canada|canadian,ontario,quebec,toronto,vancouver|AMER|CA|56,-106', 'Mexico|mexican|LATAM|MX|23.6,-102.5',
    'Brazil|brazilian|LATAM|BR|-14.2,-51.9', 'Argentina|argentine|LATAM|AR|-38.4,-63.6', 'Chile|chilean|LATAM|CL|-35.7,-71.5',
    'Colombia|colombian|LATAM|CO|4.6,-74.3', 'Peru|peruvian|LATAM|PE|-9.2,-75', 'Venezuela|venezuelan,caracas|LATAM|VE|6.4,-66.6',
    'Ecuador|ecuadorian|LATAM|EC|-1.8,-78.2', 'Panama|panamanian|LATAM|PA|8.5,-80.8', 'Costa Rica|costa rican|LATAM|CR|9.7,-83.8',
    'Haiti|haitian|LATAM|HT|19,-72.3', 'Cuba|cuban|LATAM|CU|21.5,-77.8', 'Bolivia|bolivian|LATAM|BO|-16.3,-63.6',
    'United Kingdom|u.k.,uk,britain,british,england,scotland,wales|EMEA|GB|54,-2.5', 'Ireland|irish|EMEA|IE|53.4,-8.2',
    'France|french|EMEA|FR|46.2,2.2', 'Germany|german|EMEA|DE|51.2,10.5', 'Spain|spanish|EMEA|ES|40.5,-3.7', 'Portugal|portuguese|EMEA|PT|39.4,-8.2',
    'Italy|italian|EMEA|IT|41.9,12.6', 'Netherlands|dutch,rotterdam|EMEA|NL|52.1,5.3', 'Belgium|belgian,antwerp|EMEA|BE|50.5,4.5',
    'Switzerland|swiss|EMEA|CH|46.8,8.2', 'Austria|austrian|EMEA|AT|47.5,14.6', 'Poland|polish|EMEA|PL|51.9,19.1', 'Czechia|czech|EMEA|CZ|49.8,15.5',
    'Slovakia|slovak|EMEA|SK|48.7,19.7', 'Hungary|hungarian|EMEA|HU|47.2,19.5', 'Romania|romanian|EMEA|RO|45.9,25', 'Greece|greek|EMEA|GR|39.1,21.8',
    'Denmark|danish|EMEA|DK|56.3,9.5', 'Norway|norwegian|EMEA|NO|60.5,8.5', 'Sweden|swedish|EMEA|SE|60.1,18.6', 'Finland|finnish|EMEA|FI|61.9,25.7',
    'Ukraine|ukrainian,kyiv,kiev,energodar,kharkiv,odesa|EMEA|UA|48.4,31.2', 'Russia|russian,moscow,putin,kremlin|EMEA|RU|55.8,37.6', 'Belarus|belarusian|EMEA|BY|53.7,28',
    'Turkey|türkiye,turkish,ankara|EMEA|TR|39,35.2', 'Israel|israeli,tel aviv,jerusalem|EMEA|IL|31.5,34.9', 'Palestinian territories|gaza,west bank,rafah,khan younis,palestinian,palestinians,opt|EMEA|PS|31.4,34.4',
    'Lebanon|lebanese,beirut,hezbollah|EMEA|LB|33.9,35.9', 'Syria|syrian,damascus|EMEA|SY|34.8,39', 'Iraq|iraqi,baghdad|EMEA|IQ|33.2,43.7',
    'Iran|iranian,tehran,hormuz|EMEA|IR|32.4,53.7', 'Yemen|yemeni,houthi,houthis,sanaa,red sea|EMEA|YE|15.6,48.5', 'Saudi Arabia|saudi|EMEA|SA|23.9,45.1',
    'United Arab Emirates|uae,emirati,abu dhabi|EMEA|AE|23.4,53.8', 'Qatar|qatari,doha|EMEA|QA|25.4,51.2', 'Kuwait|kuwaiti|EMEA|KW|29.3,47.5', 'Oman|omani,muscat|EMEA|OM|21.5,55.9',
    'Egypt|egyptian,suez|EMEA|EG|26.8,30.8', 'Morocco|moroccan|EMEA|MA|31.8,-7.1', 'Nigeria|nigerian|EMEA|NG|9.1,8.7', 'Niger||EMEA|NE|17.6,8.1', 'Kenya|kenyan|EMEA|KE|0,37.9',
    'Ethiopia|ethiopian|EMEA|ET|9.1,40.5', 'Sudan|sudanese,khartoum,darfur|EMEA|SD|12.9,30.2', 'South Sudan||EMEA|SS|6.9,31.3', 'Somalia|somali,mogadishu|EMEA|SO|5.2,46.2',
    'DR Congo|congo,congolese,drc|EMEA|CD|-4,21.8', 'South Africa|south african,cape town|EMEA|ZA|-30.6,22.9', 'Mali|malian,bamako|EMEA|ML|17.6,-4', 'Burkina Faso||EMEA|BF|12.2,-1.6', 'Libya|libyan|EMEA|LY|26.3,17.2',
    'Afghanistan|afghan,kabul|APJC|AF|33.9,67.7', 'Pakistan|pakistani,karachi,lahore|APJC|PK|30.4,69.3', 'India|indian,mumbai,delhi|APJC|IN|20.6,79', 'Bangladesh|bangladeshi,dhaka|APJC|BD|23.7,90.4',
    'Sri Lanka|sri lankan|APJC|LK|7.9,80.8', 'Nepal|nepali,nepalese,kathmandu|APJC|NP|28.4,84.1', 'Myanmar|burma|APJC|MM|21.9,96', 'Thailand|thai,bangkok|APJC|TH|15.9,101', 'Vietnam|vietnamese,hanoi|APJC|VN|14.1,108.3',
    'Cambodia|cambodian|APJC|KH|12.6,105', 'Malaysia|malaysian,kuala lumpur|APJC|MY|4.2,102', 'Singapore|singaporean|APJC|SG|1.35,103.8', 'Indonesia|indonesian,sumatra,java|APJC|ID|-0.8,113.9',
    'Philippines|philippine,filipino,mindanao,luzon|APJC|PH|12.9,121.8', 'China|chinese|APJC|CN|35.9,104.2', 'Hong Kong||APJC|HK|22.3,114.2', 'Taiwan|taiwanese,taiwan strait|APJC|TW|23.7,121',
    'Japan|japanese|APJC|JP|36.2,138.3', 'South Korea|south korean|APJC|KR|35.9,127.8', 'North Korea|north korean,pyongyang|APJC|KP|40.3,127.5',
    'Australia|australian,queensland,victoria,nsw,new south wales,perth,brisbane,adelaide,gippsland,canberra,tasmania|APJC|AU|-25.3,133.8',
    'New Zealand|auckland,wellington,christchurch|APJC|NZ|-40.9,174.9', 'Papua New Guinea||APJC|PG|-6.3,143.9', 'Tonga||APJC|TO|-21.2,-175.2', 'Fiji||APJC|FJ|-16.6,179.4',
    'Bulgaria|bulgarian|EMEA|BG|42.7,25.5', 'Croatia|croatian|EMEA|HR|45.1,15.2', 'Serbia|serbian|EMEA|RS|44,21', 'Slovenia|slovenian|EMEA|SI|46.2,15', 'Luxembourg||EMEA|LU|49.8,6.1',
    'Tunisia|tunisian|EMEA|TN|33.9,9.5', 'Algeria|algerian|EMEA|DZ|28,1.7', 'Ghana|ghanaian|EMEA|GH|7.9,-1', 'Bahrain|bahraini|EMEA|BH|26,50.6', 'Jordan|jordanian|EMEA|JO|30.6,36.2',
    'Dominican Republic||LATAM|DO|18.7,-70.2', 'Guatemala|guatemalan|LATAM|GT|15.8,-90.2', 'Honduras|honduran|LATAM|HN|15.2,-86.2', 'El Salvador|salvadoran|LATAM|SV|13.8,-88.9', 'Uruguay|uruguayan|LATAM|UY|-32.5,-55.8', 'Paraguay|paraguayan|LATAM|PY|-23.4,-58.4', 'Puerto Rico||AMER|PR|18.2,-66.5'
  ].map(function (row) {
    var p = row.split('|'), c = p[4].split(',');
    var words = [p[0].toLowerCase()].concat(p[1] ? p[1].split(',') : []);
    return { name: p[0], region: p[2], iso: p[3], lat: +c[0], lon: +c[1], re: wordRe(words),
      // "attacks on Ukraine", "blast in Lebanon": the place after the preposition is where it happened
      at: new RegExp('(?:^|\\s)(?:on|in|at|near|across|hits?|rocks?|over) (?:the )?(?:' + words.filter(function (w, i) { return i === 0 || !/(?:i|an|ese|ish|ch|er)$/.test(w); }).map(esc).join('|') + ')(?![\\p{L}\\p{N}])', 'iu') };
  });

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  // Whole words only: "oman" must never match inside "woman".
  function wordRe(words) { return new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + words.map(esc).join('|') + ')(?![\\p{L}\\p{N}])', 'iu'); }

  var CATEGORIES = {
    conflict: 'Armed conflict', violence: 'Violence and terrorism', unrest: 'Civil unrest', hazard: 'Natural hazard',
    supply: 'Supply chain', transport: 'Travel and transport', labour: 'Industrial action', infra: 'Infrastructure', health: 'Health', cyber: 'Cyber', political: 'Political and sanctions'
  };

  var NOISE = /\b(ufc|nfl|nba|mlb|nhl|fifa|cricket|rugby|football(?:er)?|soccer|tennis|golf|olympics?|grand prix|premier league|goalkeeper|quarterback|coach|playoffs?|world cup|box office|album|celebrity|docuseries|documentary|netflix|apple tv|movie|film review|actor|actress|singer|rapper|horoscope|recipe|fashion|royal family|obituary|dies aged|dies at \d+|aged \d+|podcast|opinion|quiz|book review|museum|archaeolog\w*|treasure|dividend|shares? (?:rise|fall|jump|sink)|stock (?:sinks|soars|falls|rises)|ipo|heart attack|trade war|price war|star wars|culture war|war on drugs|world war (?:i|ii|one|two)|anniversary|years after|decades after|flashback|(?:trade|tariff) truce|operation tornado|ebola[- ]free|(?:end|ends|ended|ending|end of) (?:the )?ebola|no new (?:ebola |case)|no evidence of terror\w*|art of protest\w*|year after|in (?:19\d\d) |in brief|wind energy|transfer embargo|road toll|missile (?:warning system|deal)|develops? \S+ .{0,40}bomb|published a new victim)\b/i;
  var COURT = /\b(on trial|trial of|sentenced|convicted|pleads? guilty|jury|inquest|appeals? court|appeal convictions?|accused killer|arrest warrants?|court hears|lawsuit|sues|jailed for)\b/i;
  var DISRUPT = /\b(disrupt\w*|delays?|delayed|clos(?:ed|ure|ures|es)|shut(?:s|down)?|strikes?|congest\w*|halt\w*|suspend\w*|attack\w*|blockade\w*|shortages?|divert\w*|rerout\w*|seiz\w*|hijack\w*|pirac\w*|pirates?|ablaze|fire|collision|collapse\w*|grounded|cancel\w*|stranded|backlog|sanctions?|tariffs?|embargo\w*|export controls?)\b/i;

  var RULES = [
    ['cyber', /\b(ransomware|malware|cve-\d+|phishing|hack(?:er|ers|ed|ing)|cyber\w*|vulnerabilit\w+|botnet|infostealer|zero.day|data breach|threat actors?|spyware|backdoor)\b/i],
    ['hazard', /\b(earthquakes?|quakes?|aftershocks?|tsunami|flood(?:s|ed|ing)?|cyclone|hurricane|typhoon|tropical storm|wildfires?|bushfires?|landslides?|mudslides?|volcan\w+|eruption|tornado(?:es)?|heatwave|severe (?:storms?|weather|thunderstorms?)|blizzard|avalanche|(?:bad|extreme|wild|dangerous) weather|king tides?|cold snap|ice storm|winter storm)\b/i],
    ['conflict', /\b(missiles?|air ?strikes?|drone (?:strikes?|attacks?)|drones? (?:target|hit|struck|launched)\w*|shelling|troops|ceasefire|truce|front ?lines?|militants?|militia|insurgents?|armed forces|warships?|invasion|artillery|war in|war live|(?:israeli|russian|us|u\.s\.|saudi|ukrainian) strikes?|strikes? on (?:iran|gaza|kyiv|sanaa|ukraine|lebanon|russia|yemen))\b/i],
    ['violence', /\b(shootings?|shot dead|gunm[ae]n|gunfire|active shooter|stabb(?:ing|ed|ings)|knife attack|bomb(?:s|ing|ings|er)?|explosions?|blast|terror(?:ist|ists|ism)?|kidnap\w*|abduct\w*|hostages?|armed (?:robbery|men|attack)|car ramming|massacre|gang violence)\b/i],
    ['unrest', /\b(protest(?:s|ers|ing)?|riots?|rioting|unrest|curfew|coup|demonstrators?|clashes|tear gas|state of emergency|martial law|looting)\b/i],
    ['labour', /\b(walkouts?|industrial action|(?:workers?|union|staff|drivers?|pilots?|rail|port|dock\w*|airport|teachers?|nurses?|transport|general|national|crew) strikes?|go(?:es|ing)? on strike|on strike|strike action|work stoppage)\b/i],
    ['infra', /\b(power (?:outages?|cuts?|failure)|blackouts?|grid (?:failure|collapse)|water (?:outage|shortage)|telecoms? outage|internet (?:outage|shutdown)|gas leak|dam (?:failure|collapse)|bridge collapse|(?:factory|warehouse|plant|industrial) (?:fire|blaze|explosion))\b/i],
    ['transport', /\b(airports?|flights?|airspace|airlines?|derail\w*|train crash|rail (?:line|network)|highway|motorway|border crossing)\b/i, DISRUPT],
    ['supply', /\b(ports?|shipping|containers?|cargo|freight|supply chains?|tankers?|vessels?|chokepoints?|hormuz|red sea|suez|panama canal|semiconductors?|chips?|logistics|rare earths?|customs)\b/i, DISRUPT],
    ['health', /\b(outbreaks?|epidemic|pandemic|cholera|ebola|measles|dengue|mpox|quarantine|avian (?:flu|influenza))\b/i],
    ['political', /\b(sanctions?|embargo\w*|export controls?|(?:summons?|summoned|expels?|expelled|recalls?) .{0,30}(?:ambassadors?|diplomats?|envoys?)|travel ban|snap elections?|impeach\w*|no[- ]confidence|dissolves? parliament)\b/i]
  ];

  // The dashboard is in English. Stories in other languages wait until the service has translated them.
  function foreign(t, r) { return /[\u0370-\u1fff\u2e80-\ud7ff\uf900-\ufdff\uff00-\uffef]{2,}/.test(t) || /(^|\.)(asahi\.com|spiegel\.de|lemonde\.fr|elpais\.com|globo\.com|repubblica\.it)$/.test(host(r.source || r.link)) && !/\b(?:the|to|of|in|on|for|and|with|as|at|from|after)\b/i.test(t); }
  var PETTY = /\b(murder\w*|homicide|manslaughter|human remains|body (?:was )?found|found dead|missing (?:man|woman|person|girl|boy|teen\w*|child)|domestic violence|stabb(?:ing|ed|ings)|shot dead|shootings?|robber\w*|kidnap\w*|abduct\w*|police (?:confirm|appeal|charge)\w*)\b/i;
  var PUBLIC = /\b(terror\w*|active shooter|mass (?:shooting|stabbing|casualt\w*)|massacre|gunmen|militants?|bomb\w*|hostages?|airport|station|mall|shopping cent\w*|hotel|office|embassy|consulate|school|university|church|mosque|synagogue|(?:[3-9]|\d{2,}|dozens|several) (?:people )?(?:killed|dead|shot|stabbed|injured|wounded|kidnapped|abducted))\b/i;
  var TALK = /(?:\u2014|\u2013| - |,) ?(?:says? )?(?:\w+ ){0,3}(?:expert|lawmaker|diplomat|envoy|analyst|mp|senator|official|spokes\w+|chief|ambassador)$|^(?:opinion|analysis|explainer|why |how |what we know)/i;

  function classify(title, summary) {
    var t = String(title || ''), s = String(summary || '');
    if (NOISE.test(t)) return { cat: null, why: 'Sport, entertainment, markets or background story' };
    if (COURT.test(t)) return { cat: null, why: 'Court reporting on a past event' };
    if (PETTY.test(t) && !PUBLIC.test(t)) return { cat: null, why: 'Local crime with no wider threat' };
    if (TALK.test(t)) return { cat: null, why: 'Statement or commentary, not an event' };
    var i, m;
    for (i = 0; i < RULES.length; i++) {
      m = t.match(RULES[i][1]);
      if (m && (!RULES[i][2] || RULES[i][2].test(t.replace(m[0], ' ')))) return { cat: RULES[i][0], why: 'Headline mentions \u201c' + m[0].trim() + '\u201d' };
    }
    return { cat: null, why: 'No security or disruption signal in the headline' };
  }

  // Categories set by the service's AI. 'null' means it judged the story not relevant.
  var AI_CAT = { ARMED_CONFLICT: 'conflict', TERRORISM_CRIME: 'violence', CIVIL_UNREST: 'unrest', NATURAL_HAZARD: 'hazard', SUPPLY_CHAIN: 'supply', TRANSPORT: 'transport', LABOUR: 'labour', INFRASTRUCTURE: 'infra', HEALTH: 'health', CYBER_SECURITY: 'cyber', WORKFORCE: null, GEOPOLITICAL: 'political', NOT_RELEVANT: null };
  function sort(r, title) {
    if (/ [-|\u2013] (?:Facebook|Instagram|YouTube|TikTok|Reddit|LinkedIn)$/i.test(title)) return { cat: null, why: 'Social media repost' };
    if (!r.title_orig && foreign(title, r)) return { cat: null, why: 'Waiting for an English translation' };
    if (COURT.test(title)) return { cat: null, why: 'Court reporting on a past event' };
    if (r.ai >= 2 && AI_CAT.hasOwnProperty(r.category)) return { cat: AI_CAT[r.category], why: AI_CAT[r.category] ? 'Sorted by AI' : 'AI judged it not relevant', sev: Math.min(r.category === 'GEOPOLITICAL' ? 3 : 5, Math.max(/^(TERRORISM_CRIME|ARMED_CONFLICT|CIVIL_UNREST|TRANSPORT|INFRASTRUCTURE)$/.test(r.category) && massAttack(title) ? 4 : 2, +r.severity || 3)) };
    return classify(title, r.summary);
  }

  // An attack that hurts several people is always at least high, whatever number the AI gave it on the day.
  function massAttack(t) { return /\b(?:terror(?:ist)? attack|mass (?:shooting|stabbing|casualty)|active shooter|suicide bomb\w*)\b/i.test(t) || /\b(?:attack\w*|rampage\w*|shoot\w*|shot|gunm[ae]n|gunfire|stabb\w*|knife\w*|bomb\w*|blast\w*|explosion\w*|grenade\w*|ramm(?:ed|ing)|hostages?|terror\w*)\b/i.test(t) && /(?:\b(?:kill(?:s|ed|ing)?|dead|deaths?|injur(?:es?|ed|ing)|wound(?:s|ed|ing)?|hurts?|casualties|hospitali[sz]ed)(?: at least| more than| over| up to| nearly| about)? (?:[3-9]|[1-9]\d{1,3}|three|four|five|six|seven|eight|nine|ten|several|dozens|scores|many|multiple|hundreds)\b(?! (?:years?|months?|weeks?|days?|hours?|cents?|percent)\b)|\b(?:[3-9]|[1-9]\d{1,3}|three|four|five|six|seven|eight|nine|ten|several|dozens|scores|many|multiple|hundreds) (?:\w+ ){0,2}(?:kill(?:s|ed|ing)?|dead|deaths?|injur(?:es?|ed|ing)|wound(?:s|ed|ing)?|hurts?|casualties|hospitali[sz]ed)\b)/i.test(t); }
  function severity(cat, text) {
    if (/\b(mass shooting|massacre|(?:dozens|scores|hundreds) (?:of )?(?:\w+ )?(?:dead|killed|casualties|feared dead)|(?:kill(?:s|ed|ing)?|dead)(?: at least| more than| over)? (?:[1-9]\d|\d{3,})|(?:[1-9]\d|\d{3,}) (?:people )?(?:killed|dead)|tsunami warning|magnitude [78]|m ?[78]\.\d)\b/i.test(text)) return 5;
    if (/\b(kill(?:s|ed)?|dead|deadly|dies|casualties|evacuat\w+|state of emergency|martial law|hostages?|active shooter|gunm[ae]n|explosions?|missiles?|air ?strikes?|ablaze|airport closed|airspace closed|port closed|blockade|magnitude 6|m ?6\.\d)\b/i.test(text)) return 4;
    if ((cat === 'supply' || cat === 'transport') && /\b(tankers?|ships?|vessels?)\b/i.test(text) && /\b(attack\w*|mines?|hijack\w*|seiz\w*|struck|onslaught)\b/i.test(text)) return 3;
    if (cat === 'political' || cat === 'labour' || cat === 'supply' || cat === 'health') return 2;
    return 3;
  }

  // One ship from the Open Waters feed. Live means heard within the last 6 hours.
  function ship(f, now) {
    var p = f && f.properties || {}, g = f && f.geometry && f.geometry.coordinates || [], t = Date.parse(p.seen), lat = +g[1], lon = +g[0];
    if (!isFinite(lat) || !isFinite(lon) || !g.length || Math.abs(lat) > 90 || Math.abs(lon) > 180 || isNaN(t)) return null;
    return { mmsi: +p.mmsi || 0, name: String(p.name || 'Unnamed').slice(0, 40), lat: lat, lon: lon, speed: +p.sog || 0, seen: t, live: now - t < 216e5, near: String(p.near || '').slice(0, 60), dest: String(p.destination || '').slice(0, 30), length: +p.length || 0 };
  }
  function host(u) { try { return new URL(u).hostname.replace(/^(www|rss|feeds?)\./, ''); } catch (e) { return ''; } }
  function km(a, b, c, d) {
    var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
  }
  // Only these feeds publish a real event position. Every other coordinate in the feed is a country centre.
  function hasRealPosition(src) { return /(^|\.)(usgs\.gov|gdacs\.org)$/.test(host(src)); }

  function siteMatchers(sites) {
    return sites.filter(function (s) { return s.aliases.length; }).map(function (s) { return { site: s, re: wordRe(s.aliases) }; });
  }

  var HOME = [[/kxan\.com|texastribune\.org|cbsnews\.com\/latest\/rss\/us|abcnews\.go\.com\/abcnews\/us|nyt\/US\.xml|washingtonpost\.com\/rss\/national/i, 'US'], [/cbc\.ca|globalnews\.ca/i, 'CA'], [/abc\.net\.au/i, 'AU'], [/channelstv\.com|dailytrust\.com/i, 'NG'], [/agenciabrasil/i, 'BR']];
  function byIso(iso) { return COUNTRIES.filter(function (x) { return x.iso === iso; })[0]; }

  function locate(item, sites, matchers) {
    var t = String(item.title || ''), out = { basis: 'none', region: null, country: null, sites: [], km: null, lat: null, lon: null };
    var i, c;
    for (i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].re.test(t)) {
      // the earliest-mentioned country is usually where the event is
      var at = t.search(COUNTRIES[i].re); if (!c || at < c.at) c = { at: at, c: COUNTRIES[i] };
    }
    var hit = COUNTRIES.filter(function (x) { return x.at.test(t); })[0]; if (hit) c = { at: 0, c: hit };
    if (hasRealPosition(item.source || item.link) && (+item.lat || +item.lng)) {
      var best = null;
      sites.forEach(function (s) { var d = km(+item.lat, +item.lng, s.lat, s.lon); if (!best || d < best.d) best = { d: d, s: s }; });
      out.basis = 'exact'; out.lat = +item.lat; out.lon = +item.lng; out.region = c ? c.c.region : best.s.region; out.country = c ? c.c.name : null; out.iso = c ? c.c.iso : best.s.country;
      out.km = Math.round(best.d); if (best.d <= 200) out.sites = [best.s];
      return out;
    }
    // Keep the AI's city when it found one: it is a real position, so distance to a site can be measured.
    var geo = item.geo === 'city' && isFinite(+item.lat) && isFinite(+item.lng);
    if (!geo) matchers.forEach(function (m) { if (m.re.test(t)) out.sites.push(m.site); });
    if (geo) {
      var bs = null; sites.forEach(function (s) { var d = km(+item.lat, +item.lng, s.lat, s.lon); if (!bs || d < bs.d) bs = { d: d, s: s }; });
      var own2 = COUNTRIES.filter(function (x) { return x.name === item.country; })[0] || COUNTRIES.filter(function (x) { return x.re.test(String(item.country || '')); })[0];
      out.basis = 'place'; out.place = String(item.place || ''); out.lat = +item.lat; out.lon = +item.lng; out.km = Math.round(bs.d); out.near = bs.s;
      if (bs.d <= 30) out.sites = [bs.s];
      out.iso = own2 ? own2.iso : bs.d < 300 ? bs.s.country : null; out.country = own2 ? own2.name : item.country && !/^global$/i.test(item.country) ? item.country : null; out.region = own2 ? own2.region : /^(AMER|EMEA|APJC|LATAM)$/.test(item.region) ? item.region : bs.s.region;
      return out;
    }
    if (out.sites.length) {
      var s0 = out.sites[0]; out.basis = 'city'; out.lat = s0.lat; out.lon = s0.lon; out.region = s0.region;
      var own = COUNTRIES.filter(function (x) { return x.iso === s0.country; })[0]; out.country = own ? own.name : null; out.iso = s0.country;
      return out;
    }
    if (!c && /(?:^|[^A-Za-z])US(?![A-Za-z])/.test(t)) c = { c: byIso('US') };
    // Nothing in the headline: use the country the service worked out, then the home country of a domestic news feed.
    if (!c && item.country && !/^(global|unknown)$/i.test(item.country)) { var known = COUNTRIES.filter(function (x) { return x.name === item.country; })[0] || COUNTRIES.filter(function (x) { return x.re.test(item.country); })[0]; if (known) c = { c: known }; }
    if (!c) HOME.forEach(function (x) { if (!c && x[0].test(item.source || item.link || '')) c = { c: byIso(x[1]) }; });
    if (c) { out.basis = 'country'; out.lat = c.c.lat; out.lon = c.c.lon; out.region = c.c.region; out.country = c.c.name; out.iso = c.c.iso; }
    return out;
  }

  function titleKey(t) {
    return String(t).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(function (w) { return w.length > 3; });
  }
  function similar(a, b) {
    if (!a.length || !b.length) return false;
    var set = new Set(a), n = 0; b.forEach(function (w) { if (set.has(w)) n++; });
    return n / Math.min(a.length, b.length) >= 0.7 && n >= 3;
  }

  // Turns the raw feed into { shown, hidden }. Nothing is dropped silently: hidden items keep the reason.
  function process(raw, sites, opts) {
    opts = opts || {}; var now = opts.now || Date.now(), disliked = new Set((opts.disliked || []).map(String));
    var matchers = siteMatchers(sites), shown = [], hidden = [], seen = new Set();
    (Array.isArray(raw) ? raw : []).forEach(function (r) {
      if (!r || !r.title || seen.has(String(r.id))) return; seen.add(String(r.id));
      var title = String(r.title).replace(/\s+/g, ' ').trim(), c = sort(r, title), loc = locate(r, sites, matchers), ts = Date.parse(r.time);
      var it = { id: String(r.id), title: title, summary: String(r.summary || '').trim(), link: /^https?:\/\//i.test(r.link) ? r.link : '', source: host(r.link) || host(r.source),
        ts: isNaN(ts) ? 0 : ts, dated: r.dated === true, impact: String(r.impact || '').slice(0, 160), orig: String(r.title_orig || ''), cat: c.cat, why: c.why, loc: loc, sev: c.cat ? (c.sev || severity(c.cat, title)) : 0, also: [] };
      if (disliked.has(it.id)) { it.cat = null; it.why = 'You marked this not useful'; }
      if (!it.cat) { hidden.push(it); return; }
      var age = Math.max(0, (now - it.ts) / 36e5);
      it.score = it.sev * 10 + (loc.sites.length ? 25 : 0) - age * 0.5;
      shown.push(it);
    });
    shown.sort(function (a, b) { return b.score - a.score; });
    var kept = [];
    shown.forEach(function (it) {
      it.key = titleKey(it.title);
      var dup = kept.find(function (k) { return k.cat === it.cat && similar(k.key, it.key); });
      if (dup) dup.also.push({ title: it.title, link: it.link, source: it.source }); else kept.push(it);
    });
    return { shown: kept, hidden: hidden, raw: seen.size };
  }

  /* Patterns: reports of the same kind, close together in place and time.
     A pattern needs 3 reports from 2 sources within 7 days. "Rising" compares the last 24 hours with the 24 before. */
  var KIND = { conflict: 'Attacks', violence: 'Attacks', unrest: 'Unrest', labour: 'Unrest', hazard: 'Disasters', health: 'Health', infra: 'Disruption', transport: 'Disruption', supply: 'Disruption' };
  function patterns(items, sites, now) {
    now = now || Date.now(); var out = [], H = 36e5;
    // Country-only reports say nothing about closeness in a very large country, and routine trade news is not a crisis.
    items.filter(function (i) { return KIND[i.cat] && i.sev >= (i.cat === 'supply' || i.cat === 'health' ? 3 : 2) && !(i.loc.basis === 'country' && /^(US|CA|RU|CN|BR|AU|IN)$/.test(i.loc.iso)) && i.loc.lat !== null && i.ts && i.ts <= now && now - i.ts < 168 * H; }).sort(function (a, b) { return b.sev - a.sev || b.ts - a.ts; }).forEach(function (i) {
      var kind = KIND[i.cat], best = null;
      out.forEach(function (p) {
        if (p.kind !== kind) return; var d = Math.min.apply(null, p.items.map(function (x) { return km(x.loc.lat, x.loc.lon, i.loc.lat, i.loc.lon); }));
        var same = i.loc.country && p.items[0].loc.country === i.loc.country; if (d <= 450 || same && d <= 1500) if (!best || d < best.d) best = { d: d, p: p };
      });
      if (best) best.p.items.push(i); else out.push({ kind: kind, items: [i] });
    });
    return out.map(function (p) {
      var hosts = {}, places = {}, n = 0, a = 0, b = 0, first = now, last = 0, lat = 0, lon = 0, w = 0;
      p.items.forEach(function (i) {
        var c = 1 + i.also.map(function (x) { return x.source; }).filter(function (s, k, l) { return s !== i.source && l.indexOf(s) === k; }).length, age = (now - i.ts) / H; n += c; hosts[i.source] = 1; i.also.forEach(function (x) { hosts[x.source] = 1; });
        if (age < 24) a += c; else if (age < 48) b += c; first = Math.min(first, i.ts); last = Math.max(last, i.ts);
        var pl = i.loc.country || i.loc.place; if (pl) places[pl] = (places[pl] || 0) + c; lat += i.loc.lat * i.sev; lon += i.loc.lon * i.sev; w += i.sev;
      });
      p.reports = n; p.sources = Object.keys(hosts).length; p.day = a; p.before = b; p.first = first; p.last = last; p.lat = lat / w; p.lon = lon / w;
      p.sev = Math.max.apply(null, p.items.map(function (i) { return i.sev; }));
      p.places = Object.keys(places).sort(function (x, y) { return places[y] - places[x]; }); p.trend = now - first < 24 * H ? 'new' : a >= 2 && a > b * 1.25 ? 'rising' : a < b * .75 ? 'easing' : 'steady';
      p.radius = Math.max(120, Math.min(900, Math.max.apply(null, p.items.map(function (i) { return km(p.lat, p.lon, i.loc.lat, i.loc.lon); })) + 60));
      var near = null; sites.forEach(function (s) { p.items.forEach(function (i) { var country = i.loc.basis === 'country', d = km(i.loc.lat, i.loc.lon, s.lat, s.lon); if (country) { if (s.country !== i.loc.iso) return; d = 0; } if (!near || d < near.km && !near.wide || near.wide && !country && d < 300) near = { km: Math.round(d), site: s, wide: country }; }); });
      p.near = near; p.score = p.items.reduce(function (s, i) { return s + i.sev * (1 + Math.min(4, i.also.length) * .3) * Math.pow(.5, (now - i.ts) / H / 36); }, 0) * (p.trend === 'rising' || p.trend === 'new' ? 1.4 : 1) * (near && near.km < 500 ? 1.3 : 1);
      return p;
    }).filter(function (p) { return p.items.length >= 2 && p.reports >= 3 && p.sources >= 2; }).sort(function (x, y) { return y.score - x.score; });
  }

  function nearSites(items) { return items.filter(function (i) { return i.cat !== 'cyber' && i.loc.sites.length; }); }

  return { process: process, classify: classify, locate: locate, massAttack: massAttack, ship: ship, severity: severity, siteMatchers: siteMatchers, nearSites: nearSites, patterns: patterns, km: km, host: host, CATEGORIES: CATEGORIES, COUNTRIES: COUNTRIES };
});
