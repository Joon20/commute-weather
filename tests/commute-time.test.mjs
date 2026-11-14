import test from 'node:test';
import assert from 'node:assert/strict';
import {nextCommuteTime} from '../public/commute-time.js';
test('한국 시간 기준으로 지나지 않은 시각은 오늘, 지난 시각은 내일로 설정한다',()=>{
 const now=new Date('2026-11-14T20:30:00+09:00');assert.equal(nextCommuteTime('21','',now),'2026-11-14T21:00');assert.equal(nextCommuteTime('19','',now),'2026-11-15T19:00');
});
test('직접 선택한 미래 날짜를 유지하고 연말을 넘긴다',()=>{
 const now=new Date('2026-12-31T23:00:00+09:00');assert.equal(nextCommuteTime('19','',now),'2027-01-01T19:00');assert.equal(nextCommuteTime('20','2027-01-03T17:00',now),'2027-01-03T20:00');
});
