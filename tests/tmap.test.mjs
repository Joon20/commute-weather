import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchTmap,normalizeTmap} from '../src/routes/tmap.mjs';
test('티맵 응답의 시간과 거리를 변환하고 요금 0원을 보존한다',()=>{
 const r=normalizeTmap({features:[{properties:{totalTime:61,totalDistance:1500,totalFare:0}},{geometry:{type:'Point'},properties:{nextRoadName:'테스트로',description:'시청 방면으로 이동'}}]});
 assert.equal(r.routes[0].durationMinutes,2);assert.equal(r.routes[0].tollKrw,0);assert.deepEqual(r.routes[0].majorRoads,['테스트로']);assert.deepEqual(r.routes[0].directions,['시청 방면으로 이동']);
});
test('앱 키는 헤더로만 전달하고 좌표계와 출발·목적지를 보존한다',async()=>{
 await fetchTmap({apiKey:'test-key',origin:{lat:37,lon:127},destination:{lat:38,lon:128},fetchImpl:async(url,options)=>{
  assert.equal(url.includes('test-key'),false);assert.equal(options.headers.appKey,'test-key');const b=JSON.parse(options.body);assert.equal(b.startX,127);assert.equal(b.endY,38);assert.equal(b.reqCoordType,'WGS84GEO');return {ok:true,json:async()=>({features:[{properties:{totalTime:1,totalDistance:1}}]})};
 }});
});
