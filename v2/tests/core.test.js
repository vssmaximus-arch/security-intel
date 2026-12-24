// Run: node v2/tests/core.test.js
const C = require('../core.js'), SITES = require('../sites.js'); let ok = 0, bad = 0;
const t = (n, got, want) => { if (got === want) ok++; else { bad++; console.error('FAIL', n, 'got', got, 'expected', want); } };
const M = C.siteMatchers(SITES), cat = x => C.classify(x).cat, loc = (title, o) => C.locate({ title, ...o }, SITES, M);
{ const now = Date.parse('2026-12-24T12:00:00Z'), mk = (id, title, h, src, o) => ({ id, title, ai: 3, dated: true, severity: 4, category: 'TERRORISM_CRIME', time: new Date(now - h * 36e5).toISOString(), link: 'https://' + src + '/x', source: 'https://' + src, geo: 'city', ...o });
  const bondi = C.process([mk('b', 'Mass shooting at Bondi Beach leaves many dead', 1, 'abc.net.au', { place: 'Bondi Beach', country: 'Australia', region: 'APJC', lat: -33.891, lng: 151.277, severity: 5 })], SITES, { now }).shown[0];
  t('Bondi distance', bondi.loc.near.name === 'Sydney' && bondi.loc.km > 10 && bondi.loc.km < 17, true); t('Bondi severity', bondi.sev, 5);
  t('Japanese waits', C.process([{ id: 'j', title: '顧客727万人の情報流出か', ai: 3, category: 'CYBER_SECURITY', severity: 3, source: 'https://www.asahi.com/x' }], SITES).shown.length, 0);
  t('translated shows', C.process([{ id: 'j', title: 'PC retailer Dospara may have leaked data', title_orig: '顧客', ai: 3, category: 'CYBER_SECURITY', severity: 3, source: 'https://www.asahi.com/x' }], SITES).shown.length, 1);
  t('Facebook repost', C.process([{ id: 'f', title: 'Flight from Manila cancelled after airport strike - Facebook' }], SITES).shown.length, 0);
  const at = (la, lo) => ({ place: 'X', country: 'Iraq', region: 'EMEA', lat: la, lng: lo }), P = C.patterns(C.process([mk('1', 'Tanker struck by drone off Basra', 2, 'a.com', at(29.9, 48.6)), mk('2', 'Second vessel ablaze near Umm Qasr terminal', 5, 'b.com', at(30.0, 48.0)), mk('3', 'Crew evacuated following explosion in northern Gulf', 9, 'c.com', at(29.5, 48.9)), mk('4', 'Mine damages pipeline ship outside harbour', 40, 'a.com', at(29.7, 48.5)), mk('5', 'Gunmen storm hotel in Quito', 3, 'd.com', { place: 'Quito', country: 'Ecuador', region: 'LATAM', lat: -.2, lng: -78.5 })], SITES, { now }).shown, SITES, now);
  t('one pattern found', P.length, 1); t('pattern size', P[0].reports, 4); t('pattern rising', P[0].trend, 'rising'); }
t('US headline', loc('Bad weather threatens havoc on US holiday travel').country, 'United States');
t('us the pronoun', loc('Tell us about severe weather near you').country, null);
t('service country used', loc('At least 50 Qantas domestic flights cancelled', { country: 'Australia' }).region, 'APJC');
t('home feed used', loc('Severe storms knock out power', { source: 'https://www.kxan.com/feed/' }).region, 'AMER');
t('Ebola over', cat('Kenya declares end of Ebola outbreak after 42 days'), null);
t('trade truce', cat('U.S. and China Extend Trade Truce to July'), null);
t('Operation TorNado', cat('Operation TorNado Leads to More Than 350 Arrests'), null);
t('tanker attack is not low', C.severity('supply', "Two oil tankers attacked off Iraq's Basra port"), 3);
t('Timberlake', cat("6 major revelations from Apple TV's Justin Timberlake docuseries"), null);
t('UFC', cat("Retired UFC fighter Dustin Poirier reveals 'irreversible' brain damage"), null);
t('diplomat', cat('Leila Shahid, Palestinian diplomat, dies in France aged 76'), null);
t('tax', cat('California mulls a billionaire tax, revealing a deeply divided state'), null);
t('robodog', cat('How a robodog triggered an Indian academic scandal'), null);
t('vaccine', cat('US says that it will review Moderna flu vaccine it previously declined'), null);
t('port', cat('Port closure causes container backlog at Los Angeles Port'), 'supply');
t('single shooting is local crime', cat('Two men arrested over deadly Sydney pub shooting'), null);
t('human remains', cat('Police confirm human remains found near Bundaberg'), null);
t('murder', cat('Man charged with murder after Brisbane stabbing'), null);
t('mass shooting kept', cat('Mass shooting at Sydney shopping centre'), 'violence');
t('airport attack kept', cat('Three killed in stabbing at Frankfurt airport'), 'violence');
t('claim, not event', cat('Ukrainian forces\u2019 offensive potential exhausted, war in Donbas \u2014 Russian lawmaker'), null);
{ const p = C.locate({ title: 'Factory fire forces evacuation', geo: 'city', place: 'Penrith', country: 'Australia', region: 'APJC', lat: -33.75, lng: 150.69 }, SITES, M); t('AI city distance', p.basis === 'place' && p.km > 5 && p.km < 80 && p.iso === 'AU', true); }
t('flood', cat('Flooding forces evacuations in Chennai'), 'hazard');
t('strike', cat('Rail workers go on strike across Germany'), 'labour');
t('cyber', cat('New ransomware group targets hospitals'), 'cyber');
t('woman is not Oman', loc('Man jailed for running over elderly woman twice').country, null);
t('Nigeria is not Niger', loc('Nigerian troops repel militants').country, 'Nigeria');
t('Muscat is Oman', loc('Explosion reported in Muscat').country, 'Oman');
t('city match', loc('Two men arrested over deadly Sydney pub shooting').sites[0].name, 'Sydney');
t('country centre gives no distance', loc('Australian bushfires spread', { lat: -25.27, lng: 133.77, source: 'https://www.theguardian.com/x' }).km, null);
t('AI category used', C.process([{ id: 1, title: 'Strange headline', ai: 2, category: 'CIVIL_UNREST', severity: 4 }], SITES).shown[0].cat, 'unrest');
t('AI rejection used', C.process([{ id: 1, title: 'Bomb scene in new film', ai: 2, category: 'NOT_RELEVANT' }], SITES).shown.length, 0);
t('victim not attacker', loc('Russian missile attacks on Ukraine kill at least 19 people').country, 'Ukraine');
t('demonym after in', loc('Afghanistan says 12 killed in Pakistani airstrikes').country, 'Afghanistan');
t('USGS gives distance', loc('M 6.1 earthquake near Tokyo, Japan', { lat: 35.7, lng: 139.8, source: 'https://earthquake.usgs.gov/x' }).km < 20, true);
t('critical', C.severity('hazard', 'Landslide kills at least 23 in Peru'), 5);
const r = C.process([{ id: 1, title: 'Riot in Paris', time: new Date().toISOString(), link: 'javascript:alert(1)' }, { id: 2, title: 'Riot in Paris', time: new Date().toISOString() }, { id: 3, title: 'Bomb in Paris' }], SITES, { disliked: ['3'] });
t('unsafe link removed', r.shown[0].link, ''); t('disliked hidden', r.hidden.length, 1);
for (const [h, want] of [['Singapore police fatally shoot bus driver after expressway rampage injures 21 people', true], ['Mass shooting at Bondi Beach', true], ['Knife attack at Tokyo station leaves 7 injured', true], ['Car bomb kills 12 in Bogota', true], ['Terrorist attack near Shinjuku', true], ['21 people injured in bus rampage', true], ['Man shot dead in Bundaberg', false], ['Bus crash injures 21', false], ['Dell shares shot up 7 percent', false], ['Attack on village in Bryansk Region', false], ['Man wounded in shooting', false]]) t('mass attack: ' + h, C.massAttack(h), want);
{ const s = C.process([{ id: 's', title: 'Singapore police fatally shoot bus driver after expressway rampage injures 21 people', ai: 4, dated: true, severity: 3, category: 'TERRORISM_CRIME', country: 'Singapore', place: 'Singapore', geo: 'city', lat: 1.352, lng: 103.82, time: new Date().toISOString(), link: 'https://theguardian.com/x', source: 'https://theguardian.com' }], SITES).shown[0]; t('attack near a site is never below high', s && s.sev, 4); }
{ const now = Date.parse('2026-12-24T08:00:00Z'), f = (c, p) => ({ geometry: { coordinates: c }, properties: p }), a = C.ship(f([3.86, 52.54], { mmsi: 352986146, name: 'EVER ACE', sog: 14.1, seen: '2026-12-24T07:54:07Z' }), now), b = C.ship(f([-73, -33.5], { mmsi: 1, name: 'X', seen: '2026-12-03T21:23:25Z' }), now);
  t('ship position', a.lat + ',' + a.lon + ',' + a.live, '52.54,3.86,true'); t('old signal is not live', b.live, false); t('ship without position', C.ship(f([], { seen: '2026-12-24T07:54:07Z' }), now), null); }
t('emoji is not a foreign language', C.process([{ id: 'e', title: '\u{1F3F4}\u200D\u2620\uFE0F Everest has just published a new victim : Compex', ai: 4, dated: true, category: 'CYBER_SECURITY', severity: 3, time: new Date().toISOString(), link: 'https://ransomware.live/x', source: 'https://www.ransomware.live/rss.xml' }], SITES).shown.length, 1);
console.log(`[V2-TEST] Results: ${ok}/${ok + bad} passed`); process.exit(bad ? 1 : 0);
