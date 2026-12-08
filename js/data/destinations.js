// Popular travel spots with their own landmark, plus city search for everywhere else.
import { CITIES } from '../../data/cities.js';
import { distanceKm } from '../geo.js';

// [name, 中文, country, lat, lon, landmark]
const SPOTS = [
  ['Paris','巴黎','FR',48.86,2.35,'eiffel'], ['London','伦敦','GB',51.51,-0.13,'bigben'],
  ['Barcelona','巴塞罗那','ES',41.40,2.17,'sagrada'], ['Rome','罗马','IT',41.89,12.49,'colosseum'],
  ['Venice','威尼斯','IT',45.44,12.33,'castle'], ['Amsterdam','阿姆斯特丹','NL',52.37,4.90,'windmill'],
  ['Munich','慕尼黑','DE',48.14,11.58,'castle'], ['Edinburgh','爱丁堡','GB',55.95,-3.19,'castle'],
  ['Prague','布拉格','CZ',50.08,14.44,'castle'], ['Athens','雅典','GR',37.98,23.73,'parthenon'],
  ['Santorini','圣托里尼','GR',36.39,25.46,'santorini'], ['Istanbul','伊斯坦布尔','TR',41.01,28.98,'mosque'],
  ['Moscow','莫斯科','RU',55.75,37.62,'basil'], ['Cairo','开罗','EG',30.04,31.24,'pyramid'],
  ['Marrakesh','马拉喀什','MA',31.63,-8.01,'mosque'], ['Dubai','迪拜','AE',25.20,55.27,'burj'],
  ['Agra','阿格拉','IN',27.18,78.04,'taj'], ['Maldives','马尔代夫','MV',4.17,73.51,'bungalow'],
  ['Bali','巴厘岛','ID',-8.41,115.19,'pagoda'], ['Bangkok','曼谷','TH',13.76,100.50,'watarun'],
  ['Phuket','普吉岛','TH',7.88,98.39,'beach'], ['Singapore','新加坡','SG',1.29,103.85,'merlion'],
  ['Hong Kong','香港','HK',22.32,114.17,'skyline'], ['Shanghai','上海','CN',31.23,121.47,'pearl'],
  ['Beijing','北京','CN',39.90,116.41,'heaven'], ['Taipei','台北','TW',25.03,121.57,'taipei'],
  ['Tokyo','东京','JP',35.68,139.69,'tokyotower'], ['Kyoto','京都','JP',35.01,135.77,'pagoda'],
  ['Seoul','首尔','KR',37.57,126.98,'cntower'], ['Sydney','悉尼','AU',-33.87,151.21,'opera'],
  ['New York','纽约','US',40.71,-74.01,'liberty'], ['San Francisco','旧金山','US',37.77,-122.42,'goldengate'],
  ['Los Angeles','洛杉矶','US',34.05,-118.24,'beach'], ['Chicago','芝加哥','US',41.88,-87.63,'skyline'],
  ['Honolulu','檀香山','US',21.31,-157.86,'beach'], ['Toronto','多伦多','CA',43.65,-79.38,'cntower'],
  ['Mexico City','墨西哥城','MX',19.43,-99.13,'ruins'], ['Cancun','坎昆','MX',21.16,-86.85,'beach'],
  ['Cusco','库斯科','PE',-13.53,-71.97,'ruins'], ['Rio de Janeiro','里约热内卢','BR',-22.91,-43.17,'christ'],
  ['Easter Island','复活节岛','CL',-27.11,-109.35,'moai'],
];

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const spots = SPOTS.map(([name, zh, cc, lat, lon, landmark]) => ({ name, zh, cc, lat, lon, landmark }));
const toCity = ([name, cc, lat, lon]) => ({ name, cc, lat, lon, landmark: 'town' });

export const spotByName = name => spots.find(s => s.name === name);

export function search(query, limit = 8) {
  const q = fold(query);
  if (!q) return spots.slice(0, limit);
  const results = spots.filter(s => fold(s.name).includes(q) || s.zh.includes(q));
  const duplicate = c => results.some(r => r.cc === c.cc && distanceKm(r, c) < 30);
  for (const test of [n => n.startsWith(q), n => n.includes(q)]) {
    for (const row of CITIES) {
      if (results.length >= limit) return results;
      if (!test(fold(row[0]))) continue;
      const city = toCity(row);
      if (!duplicate(city)) results.push(city);
    }
  }
  return results;
}

/** Which place is this GPS point? Works fully offline. */
export function nearest(lat, lon) {
  const here = { lat, lon };
  const closest = list => list.reduce((best, p) => {
    const d = distanceKm(here, p);
    return d < best.d ? { p, d } : best;
  }, { p: null, d: Infinity });

  const spot = closest(spots);
  if (spot.d < 35) return { ...spot.p };

  // Prefer the biggest city within 25 km (the list is sorted by population)
  const big = CITIES.find(c => Math.abs(c[2] - lat) < 0.3 && distanceKm(here, { lat: c[2], lon: c[3] }) < 25);
  if (big) return toCity(big);

  let best = null, bestD = Infinity;
  for (const row of CITIES) {
    const d = distanceKm(here, { lat: row[2], lon: row[3] });
    if (d < bestD) { best = row; bestD = d; }
  }
  if (bestD < 80) return toCity(best);
  // Somewhere remote: keep the true coordinates and name it after the nearest city
  return { name: `Near ${best[0]}`, cc: best[1], lat: +lat.toFixed(2), lon: +lon.toFixed(2), landmark: 'town' };
}
