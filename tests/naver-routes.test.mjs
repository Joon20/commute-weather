import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchNaver, normalizeNaver} from '../src/routes/naver.mjs';

const sample = {code:0,route:{traoptimal:[{summary:{duration:1234000,distance:10350,tollFare:0},section:[{name:'작은길',distance:10},{name:'강남대로',distance:7000},{name:'한남대로',distance:2000},{name:'강남대로',distance:20}]}]}};
const origin = {lat:37.5,lon:127.1};
const destination = {lat:37.6,lon:127.0};

test('네이버 응답의 밀리초를 초와 분으로 변환하고 도로 순서를 보존한다',()=>{
 const result=normalizeNaver(sample,'traoptimal','2026-11-16T00:00:00Z');
 assert.equal(result.routes[0].durationSeconds,1234);
 assert.equal(result.routes[0].durationMinutes,21);
 assert.equal(result.routes[0].distanceMeters,10350);
 assert.equal(result.routes[0].tollKrw,0);
 assert.deepEqual(result.routes[0].majorRoads,['작은길','강남대로','한남대로']);
});

test('새 Maps 엔드포인트와 경도·위도 순서 및 서버 인증 헤더를 사용한다',async()=>{
 let called=false;
 await fetchNaver({clientId:'id',clientSecret:'secret',origin,destination,fetchImpl:async(url,opts)=>{
  called=true;assert.equal(url.origin,'https://maps.apigw.ntruss.com');assert.equal(url.searchParams.get('start'),'127.1,37.5');assert.equal(url.searchParams.get('goal'),'127,37.6');assert.equal(url.searchParams.get('option'),'traoptimal');assert.equal(opts.headers['x-ncp-apigw-api-key'],'secret');
  return {ok:true,json:async()=>sample};
 }});
 assert.equal(called,true);
});

test('미래 출발·잘못된 좌표·키 누락은 외부 호출 전에 거부한다',async()=>{
 let calls=0;const args={clientId:'id',clientSecret:'secret',origin,destination,fetchImpl:async()=>{calls++}};
 await assert.rejects(fetchNaver({...args,departureTime:'202611170900'}),/NAVER_FUTURE_DEPARTURE_UNSUPPORTED/);
 await assert.rejects(fetchNaver({...args,origin:{lat:200,lon:127}}),/NAVER_INVALID_COORDINATES/);
 await assert.rejects(fetchNaver({...args,clientSecret:''}),/MISSING_NAVER_MAPS_CREDENTIALS/);
 assert.equal(calls,0);
});

test('제공자 오류나 잘못된 응답은 경로로 표시하지 않는다',async()=>{
 assert.throws(()=>normalizeNaver({code:1,route:{}}),/NAVER_NO_ROUTE/);
 assert.throws(()=>normalizeNaver({code:0,route:{traoptimal:[{summary:{duration:-1,distance:100}}]}}),/NAVER_INVALID_RESPONSE/);
 await assert.rejects(fetchNaver({clientId:'id',clientSecret:'secret',origin,destination,fetchImpl:async()=>({ok:false,status:401})}),/NAVER_HTTP_401/);
});
