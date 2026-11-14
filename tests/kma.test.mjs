import test from 'node:test';
import assert from 'node:assert/strict';
import { latestIssue, normalizeKma, fetchKma } from '../src/weather/kma.mjs';

test('KST 자정과 발표 대기 시간을 처리한다', () => {
  assert.deepEqual(latestIssue(new Date('2026-11-13T00:10:00+09:00')), { date: '20261112', time: '2300' });
  assert.deepEqual(latestIssue(new Date('2026-11-13T02:39:00+09:00')), { date: '20261112', time: '2300' });
  assert.deepEqual(latestIssue(new Date('2026-11-13T02:40:00+09:00')), { date: '20261113', time: '0200' });
});

const item = (category, fcstValue, fcstTime = '0900') => ({ baseDate: '20261113', baseTime: '0500', fcstDate: '20261113', fcstTime, category, fcstValue });
const payload = items => ({ response: { header: { resultCode: '00' }, body: { items: { item: items } } } });

test('0%와 미제공을 구분하고 원문 강수량과 앱 해설을 보존한다', () => {
  const r = normalizeKma(payload([item('POP', '0'), item('TMP', '-2'), item('PCP', '1mm 미만'), item('TMP', '3', '1000')]), { grid: { nx: 60, ny: 127 } });
  assert.equal(r.forecasts[0].precipitationProbabilityPercent, 0);
  assert.equal(r.forecasts[0].temperatureC, -2);
  assert.equal(r.forecasts[0].precipitationAmountText, '1mm 미만');
  assert.equal(r.forecasts[0].commentary.kind, 'app_generated_from_data');
  assert.equal(r.forecasts[1].precipitationProbabilityPercent, null);
});

test('실패 응답과 빈 응답을 날씨로 변환하지 않는다', () => {
  assert.throws(() => normalizeKma({ response: { header: { resultCode: '30' } } }, {}), /KMA_API_ERROR/);
  assert.throws(() => normalizeKma(payload([]), {}), /KMA_EMPTY_FORECAST/);
});

test('네트워크 예외에 포함된 키나 URL을 외부로 노출하지 않는다', async () => {
  await assert.rejects(fetchKma({ serviceKey: 'test-secret', grid: { nx: 60, ny: 127 }, fetchImpl: async () => { throw new Error('https://example.test?serviceKey=test-secret'); } }), { message: 'KMA_NETWORK_ERROR' });
});


test('습도 0과 미제공을 구분한다', () => {
  const r = normalizeKma(payload([item('REH', '0'), item('TMP', '3', '1000')]), { grid: { nx: 60, ny: 127 } });
  assert.equal(r.forecasts[0].humidityPercent, 0);
  assert.equal(r.forecasts[1].humidityPercent, null);
});
