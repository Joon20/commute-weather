import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherBrief,routeBrief} from '../public/briefing.js';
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
