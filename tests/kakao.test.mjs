import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRoutes, fetchRoutes } from '../src/routes/kakao.mjs';

const route = duration => ({ result_code: 0, summary: { duration, distance: 12000, fare: { toll: 0 } }, sections: [{ roads: [{ name: '테스트도로', traffic_state: 0, traffic_speed: 0 }] }] });

test('초 단위로 비교하고 실패 경로는 추천하지 않는다', () => {
  const result = normalizeRoutes({ routes: [{ result_code: 104 }, route(2500), route(2490)] });
  assert.equal(result.routes.length, 2);
  assert.equal(result.recommendation.routeId, 'route-2');
  assert.equal(result.routes[0].tollKrw, 0);
  assert.equal(result.routes[0].roadConditions[0].speedKmh, 0);
});
test('대안 미제공 시 비교 우위를 주장하지 않는다', () => {
  assert.match(normalizeRoutes({ routes: [route(61)] }).recommendation.explanation, /대안은 제공되지 않았습니다/);
  assert.throws(() => normalizeRoutes({ routes: [{ result_code: 104 }] }), /NO_VALID_ROUTE/);
});
test('위경도 순서와 키의 헤더 사용을 검증한다', async () => {
  await fetchRoutes({ apiKey: 'test-only', origin: { lon: 127, lat: 37 }, destination: { lon: 128, lat: 38 }, fetchImpl: async (url, options) => {
    assert.equal(url.searchParams.get('origin'), '127,37');
    assert.equal(url.searchParams.get('alternatives'), 'true');
    assert.equal(options.headers.Authorization, 'KakaoAK test-only');
    assert.equal(url.href.includes('test-only'), false);
    return { ok: true, json: async () => ({ routes: [route(120)] }) };
  } });
});
test('HTTP 인증 오류를 날씨 또는 경로 결과로 오인하지 않는다', async () => {
  await assert.rejects(fetchRoutes({ apiKey: 'test', origin: { lon: 127, lat: 37 }, destination: { lon: 128, lat: 38 }, fetchImpl: async () => ({ ok: false, status: 401 }) }), /KAKAO_HTTP_401/);
});
