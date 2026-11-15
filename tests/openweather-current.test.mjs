import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchOpenWeatherCurrent} from '../src/weather/openweather.mjs';
test('오픈웨더 현재 관측의 기온과 날씨 아이콘을 안전하게 제공한다',async()=>{
 const fetchImpl=async()=>({ok:true,json:async()=>({dt:1794747600,main:{temp:11},weather:[{icon:'04n',description:'온흐림'}]})});
 const current=await fetchOpenWeatherCurrent({apiKey:'test',lat:37,lon:127,fetchImpl});
 assert.equal(current.temperatureC,11);assert.equal(current.iconCode,'04n');assert.equal(current.providerDescription,'온흐림');assert.ok(current.observedAt);
});
test('허용되지 않은 현재 날씨 아이콘은 사용하지 않는다',async()=>{
 const fetchImpl=async()=>({ok:true,json:async()=>({dt:1794747600,main:{temp:11},weather:[{icon:'invalid'}]})});
 const current=await fetchOpenWeatherCurrent({apiKey:'test',lat:37,lon:127,fetchImpl});assert.equal(current.iconCode,null);
});
