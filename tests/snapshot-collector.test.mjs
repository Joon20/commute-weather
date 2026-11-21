import test from 'node:test';
import assert from 'node:assert/strict';
import { collectDailyScores } from '../src/server/snapshot-collector.mjs';
const now=new Date('2026-11-20T21:00:00Z');
const settings={weather_lat:37.5,weather_lon:127,origin_lat:37.5,origin_lon:127,destination_lat:37.51,destination_lon:127.03};
const forecast={validAt:'2026-11-20T21:00:00Z',temperatureC:15,humidityPercent:50,precipitationProbabilityPercent:0,windSpeedMps:2};
function mock(options={}){const calls=[];const getJSON=async path=>{calls.push(path);const url=new URL(path,'https://example.com');switch(url.pathname){
 case '/api/weather': if(options.weatherError)throw Error();return {sources:options.sources||[{ok:true,data:{provider:'kma',current:{temperatureC:15},forecasts:[forecast]}}]};
 case '/api/tmap-routes': if(options.routeError)throw Error();return {routes:[{durationSeconds:1200,distanceMeters:10000}]};
 case '/api/routes': if(options.routeError)throw Error();return {routes:[{durationSeconds:900,distanceMeters:5000}]};
 case '/api/naver-routes': throw Error();
 case '/api/news': if(options.newsError)throw Error();return {items:url.searchParams.get('start')==='1'?(options.items||[{title:'<b>경기</b> 회복',pubDate:'2026-11-20T20:00:00Z'}]):[]};
 default:throw Error();
 }};return {calls,getJSON};}
test('snapshot collects all three independently and uses fastest route',async()=>{const {getJSON}=mock();assert.deepEqual(await collectDailyScores({settings,now,getJSON}),{weather:100,traffic:70,world:80,total:83})});
test('snow from provider within 90 minutes caps weather; later forecast excluded',async()=>{const other={...forecast,validAt:'2026-11-20T22:30:00Z',symbolCode:'snow',windSpeedMps:2};const sources=[{ok:true,data:{provider:'kma',forecasts:[forecast]}},{ok:true,data:{provider:'metnorway',forecasts:[other]}}];let {getJSON}=mock({sources});assert.equal((await collectDailyScores({settings,now,getJSON})).weather,54);other.validAt='2026-11-20T22:30:01Z';({getJSON}=mock({sources}));assert.equal((await collectDailyScores({settings,now,getJSON})).weather,100)});
test('partial outages preserve other values and require at least two scores',async()=>{let {getJSON}=mock({routeError:true});assert.deepEqual(await collectDailyScores({settings,now,getJSON}),{weather:100,traffic:null,world:80,total:90});({getJSON}=mock({routeError:true,newsError:true}));assert.deepEqual(await collectDailyScores({settings,now,getJSON}),{weather:100,traffic:null,world:null,total:null})});
test('missing weather coordinates fall back to origin, missing coordinates skip calls',async()=>{let api=mock();await collectDailyScores({settings:{...settings,weather_lat:null,weather_lon:null},now,getJSON:api.getJSON});assert.ok(api.calls.some(x=>x.startsWith('/api/weather?lat=37.5&lon=127&')));api=mock();const result=await collectDailyScores({settings:{},now,getJSON:api.getJSON});assert.equal(result.weather,null);assert.equal(result.traffic,null);assert.ok(!api.calls.some(x=>x.includes('/routes?')||x.includes('/weather?')))});
test('titles decode entities, deduplicate and respect timestamp boundaries',async()=>{const items=[{title:'<b>&#xD68C;&#48373;</b>',pubDate:'2026-11-19T21:00:00Z'},{title:'회복',pubDate:'2026-11-20T20:00:00Z'},{title:'피해 &amp; 위기',pubDate:'2026-11-20T21:05:00Z'},{title:'위기',pubDate:'2026-11-20T21:05:01Z'}];const {getJSON}=mock({items});assert.equal((await collectDailyScores({settings,now,getJSON})).world,50)});
