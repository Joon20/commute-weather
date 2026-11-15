import test from 'node:test';
import assert from 'node:assert/strict';
import {koreaDay,selectForecastDay} from '../public/weather-day.js';
const now=new Date('2026-11-15T23:00:00+09:00');
const make=(time,temp)=>({validAt:`2026-11-${time}+09:00`,temperatureC:temp});
const data={current:{temperatureC:12},forecasts:[make('15T22:00:00',11),make('15T23:30:00',10),make('16T09:00:00',9),make('16T12:00:00',14),make('16T18:00:00',8)]};
test('오늘은 현재 기온과 오늘 남은 예보만 선택한다',()=>{const result=selectForecastDay(data,'2026-11-15',now);assert.equal(result.current.temperatureC,12);assert.equal(result.representative.temperatureC,10);assert.deepEqual(result.timeline.map(x=>x.temperatureC),[10]);assert.equal(result.rows.length,2)});
test('미래 날짜는 실황이 아닌 해당 날짜의 낮 예보를 선택한다',()=>{const result=selectForecastDay(data,'2026-11-16',now);assert.equal(result.current,null);assert.equal(result.representative.temperatureC,14);assert.deepEqual(result.timeline.map(x=>x.temperatureC),[9,14,8])});
test('없는 날짜의 예보는 다른 날의 데이터를 사용하지 않는다',()=>{const result=selectForecastDay(data,'2026-11-17',now);assert.equal(result.representative,null);assert.deepEqual(result.rows,[]);assert.equal(koreaDay('2026-11-15T16:00:00Z'),'2026-11-16')});

test('오늘 남은 예보가 없어도 현재 관측은 보존한다',()=>{const result=selectForecastDay({current:{temperatureC:11},forecasts:[make('16T09:00:00',9)]},'2026-11-15',now);assert.equal(result.representative,null);assert.equal(result.current.temperatureC,11);assert.deepEqual(result.timeline,[]);assert.equal(result.nextDay,'2026-11-16');assert.equal(result.nextTimeline[0].temperatureC,9)});

test('외투는 오늘 확인된 제공처 중 더 낮은 현재 기온을 기준으로 한다',async()=>{
 const {selectOuterwearBasis}=await import('../public/weather-day.js');
 const result=selectOuterwearBasis([{ok:true,data:{provider:'kma',providerName:'기상청',current:{temperatureC:12}}},{ok:true,data:{provider:'openweather',current:{temperatureC:9}}}],'2026-11-15',now);
 assert.equal(result.temperatureC,9);assert.equal(result.provider,'오픈웨더');assert.equal(result.kind,'current');
});
test('미래 날짜 외투는 현재 기온을 쓰지 않고 해당 날짜 아침 예보를 사용한다',async()=>{
 const {selectOuterwearBasis}=await import('../public/weather-day.js');
 const result=selectOuterwearBasis([{ok:true,data:{provider:'kma',providerName:'기상청',current:{temperatureC:25},forecasts:data.forecasts}},{ok:true,data:{provider:'openweather',forecasts:[make('16T09:00:00',7),make('16T12:00:00',15)]}}],'2026-11-16',now);
 assert.equal(result.temperatureC,7);assert.equal(result.provider,'오픈웨더');assert.equal(result.kind,'forecast');assert.equal(koreaDay(result.validAt),'2026-11-16');
});
test('해당 날짜 기온이 없으면 외투를 추측하지 않는다',async()=>{
 const {selectOuterwearBasis}=await import('../public/weather-day.js');
 assert.equal(selectOuterwearBasis([{ok:true,data}],'2026-11-17',now),null);
});
