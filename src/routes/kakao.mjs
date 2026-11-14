// Official schema: https://developers.kakaomobility.com/en/guide/navi-api/directions
export function normalizeRoutes(payload, fetchedAt = new Date().toISOString()) {
  if (!Array.isArray(payload?.routes)) throw new Error('KAKAO_INVALID_RESPONSE');
  const routes = payload.routes.flatMap((route, index) => {
    if (route.result_code !== 0) return [];
    const s = route.summary;
    if (!Number.isFinite(s?.duration) || s.duration < 0 || !Number.isFinite(s?.distance) || s.distance < 0) return [];
    const roads = (route.sections ?? []).flatMap(section => section.roads ?? []);
    const distances = new Map();
    for (const road of roads) if (road.name) distances.set(road.name, (distances.get(road.name) || 0) + (Number.isFinite(road.distance) ? road.distance : 0));
    const majorNames = new Set([...distances.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([name])=>name));
    const majorRoads = [...new Set(roads.map(r=>r.name).filter(name=>majorNames.has(name)))];
    const directions = [...new Set((route.sections ?? []).flatMap(section=>section.guides ?? []).map(g=>g.guidance).filter(g=>typeof g==='string' && /방면/.test(g)))].slice(0,5);
    return [{
      id: `route-${index}`, durationSeconds: s.duration,
      durationMinutes: Math.ceil(s.duration / 60), distanceMeters: s.distance,
      tollKrw: Number.isFinite(s.fare?.toll) ? s.fare.toll : null,
      roadNames: [...new Set(roads.map(r => r.name).filter(Boolean))],
      majorRoads, directions,
      roadConditions: roads.map(r => ({ name: r.name, trafficStateCode: r.traffic_state ?? null, speedKmh: r.traffic_speed ?? null })),
    }];
  });
  if (!routes.length) throw new Error('KAKAO_NO_VALID_ROUTE');
  const fastest = routes.reduce((a, b) => a.durationSeconds <= b.durationSeconds ? a : b);
  return {
    provider: 'kakao_mobility', sourceUrl:'https://developers.kakaomobility.com/guide/navi-api/start.html', fetchedAt, departureBasis: 'current', routes,
    recommendation: {
      routeId: fastest.id, criterion: 'shortest_duration_among_returned_routes',
      explanation: routes.length > 1
        ? `조회된 ${routes.length}개 경로 중 예상 소요 시간이 가장 짧은 경로이며, 약 ${fastest.durationMinutes}분입니다.`
        : `조회된 경로의 예상 소요 시간은 약 ${fastest.durationMinutes}분입니다. 비교 가능한 대안은 제공되지 않았습니다.`,
    },
  };
}

function coordinate(point) {
  if (!Number.isFinite(point?.lon) || !Number.isFinite(point?.lat) || Math.abs(point.lon) > 180 || Math.abs(point.lat) > 90) throw new Error('KAKAO_INVALID_COORDINATES');
  return `${point.lon},${point.lat}`;
}

export async function fetchRoutes({ apiKey, origin, destination, priority = 'RECOMMEND', avoid = [], departureTime = null, fetchImpl = fetch }) {
  if (!apiKey?.trim()) throw new Error('MISSING_KAKAO_REST_API_KEY');
  if (departureTime !== null && (!/^\d{12}$/.test(departureTime) || Date.parse(`${departureTime.slice(0,4)}-${departureTime.slice(4,6)}-${departureTime.slice(6,8)}T${departureTime.slice(8,10)}:${departureTime.slice(10,12)}:00+09:00`) <= Date.now())) throw new Error('KAKAO_INVALID_DEPARTURE_TIME');
  const url = new URL(`https://apis-navi.kakaomobility.com/v1/${departureTime?'future/':''}directions`);
  if (!['RECOMMEND','TIME','DISTANCE'].includes(priority)) throw new Error('KAKAO_INVALID_OPTIONS');
  if (!Array.isArray(avoid) || avoid.some(x => !['ferries','toll','motorway','schoolzone','uturn'].includes(x))) throw new Error('KAKAO_INVALID_OPTIONS');
  const params = { origin: coordinate(origin), destination: coordinate(destination), priority, alternatives: 'true', summary: 'false', road_details: 'true' };
  if (avoid.length) params.avoid = [...new Set(avoid)].join('|');
  if (departureTime) params.departure_time = departureTime;
  url.search = new URLSearchParams(params).toString();
  let response;
  try { response = await fetchImpl(url, { headers: { Authorization: `KakaoAK ${apiKey}` }, signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error('KAKAO_NETWORK_ERROR'); }
  if (!response.ok) throw new Error(`KAKAO_HTTP_${response.status}`);
  let payload;
  try { payload = await response.json(); } catch { throw new Error('KAKAO_NON_JSON_RESPONSE'); }
  return { ...normalizeRoutes(payload), departureBasis: departureTime ? 'future' : 'current', departureTime, options: {priority, avoid, departureTime} };
}
