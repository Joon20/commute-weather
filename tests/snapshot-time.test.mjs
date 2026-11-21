import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotDay,snapshotStart} from '../public/snapshot-time.js';

test('종합 점수의 하루는 한국 시간 오전 6시에 바뀐다',()=>{
 assert.equal(snapshotDay(new Date('2026-11-21T05:59:59+09:00')),'2026-11-20');
 assert.equal(snapshotDay(new Date('2026-11-21T06:00:00+09:00')),'2026-11-21');
 assert.equal(snapshotDay(new Date('2027-01-01T05:59:59+09:00')),'2026-12-31');
 assert.equal(snapshotStart('2026-11-21').toISOString(),'2026-11-20T21:00:00.000Z');
 assert.throws(()=>snapshotStart('2026-02-31'));
});
