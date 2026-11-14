import test from 'node:test';
import assert from 'node:assert/strict';
import {sevenScoreDays} from '../public/history-days.js';

test('한국 시간의 오늘부터 이전 6일까지 날짜별 점수와 빈 날을 표시한다',()=>{
 const records=[{date:'2026-11-09',total:75,weather:80},{date:'2026-11-15',total:0},{date:'2026-11-08',total:90}];
 const result=sevenScoreDays(records,new Date('2026-11-14T15:30:00Z'));
 assert.deepEqual(result.map(x=>x.date),['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14','2026-11-15']);
 assert.equal(result[0].item.total,75);assert.equal(result[1].item,null);assert.equal(result[6].item.total,0);assert.equal(result[6].today,true);assert.equal(result[6].weekday,'일');
});
test('연도 경계와 범위 밖 점수를 처리한다',()=>{
 const result=sevenScoreDays([{date:'2026-01-01',total:101}],new Date('2025-12-31T15:00:00Z'));
 assert.equal(result[0].date,'2025-12-26');assert.equal(result[6].date,'2026-01-01');assert.equal(result[6].item,null);
});
