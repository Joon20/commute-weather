// NAVER Cloud Maps Directions 5 (new Maps product).
// Results are used for an immediate comparison and must not enter activity logs.
const ENDPOINT = 'https://maps.apigw.ntruss.com/map-direction/v1/driving';
const OPTIONS = new Set(['traoptimal', 'trafast', 'tracomfort', 'traavoidtoll', 'traavoidcaronly']);

function coordinates(point) {
  if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lon) || point.lat < 33 || point.lat > 39.8 || point.lon < 124 || point.lon > 132) throw new Error('NAVER_INVALID_COORDINATES');
  return `${point.lon},${point.lat}`;
}

export function normalizeNaver(payload, option = 'traoptimal', fetchedAt = new Date().toISOString()) {
  if (!OPTIONS.has(option)) throw new Error('NAVER_INVALID_OPTIONS');
  if (!payload || typeof payload !== 'object' || !Number.isInteger(payload.code)) throw new Error('NAVER_INVALID_RESPONSE');
  if (payload.code !== 0) throw new Error('NAVER_NO_ROUTE');
  const route = payload.route?.[option]?.[0];
  const summary = route?.summary;
  if (!Number.isFinite(summary?.duration) || summary.duration < 0 || !Number.isFinite(summary?.distance) || summary.distance < 0) throw new Error('NAVER_INVALID_RESPONSE');
  const section = Array.isArray(route.section) ? route.section : [];
  const distanceByRoad = new Map();
  for (const road of section) {
    const name = typeof road?.name === 'string' ? road.name.trim() : '';
    if (name) distanceByRoad.set(name, (distanceByRoad.get(name) || 0) + (Number.isFinite(road.distance) && road.distance > 0 ? road.distance : 0));
  }
  const top = new Set([...distanceByRoad].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name));
  const majorRoads = [...new Set(section.map(road => typeof road?.name === 'string' ? road.name.trim() : '').filter(name => top.has(name)))];
  const durationSeconds = summary.duration / 1000;
  return {provider:'naver_maps', providerName:'네이버 지도', sourceUrl:'https://api.ncloud-docs.com/docs/application-maps-directions5', fetchedAt, departureBasis:'current', option,
    routes:[{id:'naver-0',durationSeconds,durationMinutes:Math.ceil(durationSeconds / 60),distanceMeters:summary.distance,tollKrw:Number.isFinite(summary.tollFare) && summary.tollFare >= 0 ? summary.tollFare : null,majorRoads}]};
}

export async function fetchNaver({clientId,clientSecret,origin,destination,option='traoptimal',departureTime=null,fetchImpl=fetch}) {
  if (!clientId?.trim() || !clientSecret?.trim()) throw new Error('MISSING_NAVER_MAPS_CREDENTIALS');
  if (departureTime !== null) throw new Error('NAVER_FUTURE_DEPARTURE_UNSUPPORTED');
  if (!OPTIONS.has(option)) throw new Error('NAVER_INVALID_OPTIONS');
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({start:coordinates(origin),goal:coordinates(destination),option,cartype:'1',lang:'ko'}).toString();
  let response;
  try { response = await fetchImpl(url, {headers:{'x-ncp-apigw-api-key-id':clientId,'x-ncp-apigw-api-key':clientSecret,accept:'application/json'},signal:AbortSignal.timeout(30000)}); }
  catch { throw new Error('NAVER_NETWORK_ERROR'); }
  if (!response.ok) throw new Error(`NAVER_HTTP_${response.status}`);
  let payload;
  try { payload = await response.json(); } catch { throw new Error('NAVER_NON_JSON_RESPONSE'); }
  return normalizeNaver(payload, option);
}
