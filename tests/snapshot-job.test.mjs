import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runSnapshotJob,nextSnapshotDelay} from '../src/server/snapshot-job.mjs';
test('대기 시간은 한국 시간 오전 6시 기준이다',()=>{
 assert.equal(nextSnapshotDelay(new Date('2026-11-20T20:59:59Z')),1000);
 assert.equal(nextSnapshotDelay(new Date('2026-11-20T21:00:03Z')),0);
 assert.equal(nextSnapshotDelay(new Date('2026-11-20T21:00:06Z')),86394000);
});
test('정해진 시간 밖에서는 지난 시각의 점수를 만들지 않는다',async()=>{
 const db={listSnapshotSettings(){throw Error('must not run')}};
 const result=await runSnapshotJob({db,collect(){},now:()=>new Date('2026-11-20T21:01:00Z')});
 assert.equal(result.status,'outside-window');
});
test('동시 요청은 하루에 한 번만 기록하고 자료 부족은 실패로 남긴다',async()=>{
 const claimed=new Set(),finished=[];
 const db={listSnapshotSettings:()=>[{user_id:1},{user_id:2}],claimDailySnapshot(id){if(claimed.has(id))return false;claimed.add(id);return true},finishDailySnapshot(id,day,result){finished.push({id,day,...result})}};
 const params={db,collect:async({settings})=>settings.user_id===1?{weather:60,traffic:80,world:null}:{weather:60},now:()=>new Date('2026-11-20T21:00:00Z')};
 await Promise.all([runSnapshotJob(params),runSnapshotJob(params)]);
 assert.equal(finished.length,2);assert.equal(finished.find(x=>x.id===1).total,70);assert.equal(finished.find(x=>x.id===2).status,'unavailable');
});
