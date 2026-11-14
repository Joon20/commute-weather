import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherBrief,weatherStatus,routeBrief} from '../public/briefing.js';
const now=new Date('2026-11-14T08:00:00+09:00');
const f=(hour,probability,extra={})=>({validAt:`2026-11-14T${hour}:00:00+09:00`,precipitationProbabilityPercent:probability,...extra});
test('제공처별 다른 시각의 강수 가능성도 놓치지 않고 보수적으로 안내한다',()=>{
 const text=weatherBrief([{providerName:'기상청',forecasts:[f('09',10)]},{providerName:'OpenWeather',forecasts:[f('18',60)]}],12,now);
 assert.match(text,/기상청.*10%/);assert.match(text,/OpenWeather.*60%/);assert.match(text,/시각은 제공처마다 다를/);assert.match(text,/우산/);
});
test('강수확률이 없어도 비 예보가 있으면 우산을 제안한다',()=>{
 const text=weatherBrief([{providerName:'기상청',forecasts:[f('10',null,{precipitationType:'1'})]}],12,now);
 assert.match(text,/우산을 챙겨/);
});
test('두 내비의 소요 시간을 보여주고 빠른 쪽을 알린다',()=>{
 const routes=[{name:'티맵',route:{durationSeconds:1200,durationMinutes:20}},{name:'카카오내비',route:{durationSeconds:1500,durationMinutes:25}}];
 const text=routeBrief(routes,{name:'집'},{name:'직장'});assert.match(text,/티맵 약 20분/);assert.match(text,/카카오내비 약 25분/);assert.match(text,/티맵이 약 5분 더 빨라요/);
});
test('한 제공처만 있으면 비교 우위를 말하지 않는다',()=>{
 const text=routeBrief([{name:'티맵',route:{durationSeconds:1200,durationMinutes:20}}],{},{});assert.match(text,/비교하지 못했어요/);assert.doesNotMatch(text,/더 빨라요/);
});

test('비 예보만 있으면 눈을 임의로 언급하지 않고 실제 눈 예보는 알려준다',()=>{
 const rain=weatherBrief([{providerName:'기상청',forecasts:[f('10',40,{precipitationType:'1'})]}],12,now);
 assert.doesNotMatch(rain,/눈/);assert.match(rain,/우산/);
 const snow=weatherBrief([{providerName:'기상청',forecasts:[f('10',40,{precipitationType:'3'})]}],1,now);
 assert.match(snow,/눈 예보/);
});
test('오늘 남은 두 예보 중 높은 강수확률과 실제 기온으로 우산을 안내한다',()=>{
 const sources=[{ok:true,data:{provider:'kma',current:{temperatureC:12},forecasts:[f('09',10)]}},{ok:true,data:{provider:'openweather',forecasts:[f('18',60)]}}];
 const status=weatherStatus(sources,now);assert.equal(status.title,'오늘 아침 날씨');assert.match(status.text,/현재 12°/);assert.match(status.text,/강수 최대 60%/);assert.match(status.text,/우산 챙겨요/);
});
test('강수 정보가 없으면 우산 필요 여부를 단정하지 않는다',()=>{
 const status=weatherStatus([{ok:true,data:{provider:'kma',current:{temperatureC:8},forecasts:[f('09',null)]}}],now);
 assert.match(status.text,/강수 미확인/);assert.match(status.text,/우산 확인해요/);
});
