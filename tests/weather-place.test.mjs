import test from 'node:test';
import assert from 'node:assert/strict';
import { readWeatherPlace, validWeatherPlace } from '../public/weather-place.js';
const storage=entries=>({getItem:key=>entries[key]??null});
test('선택한 날씨 지역을 우선하고 없으면 저장된 출발지를 사용한다',()=>{
 const weather={name:'성수동',lat:37.54,lon:127.05},origin={name:'서울',lat:37.56,lon:126.97};
 assert.deepEqual(readWeatherPlace(storage({'weather-location':JSON.stringify(weather),'weather-origin':JSON.stringify(origin)})),weather);
 assert.deepEqual(readWeatherPlace(storage({'weather-origin':JSON.stringify(origin)})),origin);
});
test('잘못된 저장값은 건너뛰며 유효한 국내 위치만 사용한다',()=>{
 const origin={name:'서울',lat:37.56,lon:126.97};
 assert.deepEqual(readWeatherPlace(storage({'weather-location':'broken','weather-origin':JSON.stringify(origin)})),origin);
 assert.equal(readWeatherPlace(storage({'weather-location':JSON.stringify({name:'x',lat:0,lon:0})})),null);
 assert.equal(readWeatherPlace({getItem(){throw Error('blocked')}}),null);
 assert.equal(validWeatherPlace({name:'',lat:37.56,lon:126.97}),false);
});
