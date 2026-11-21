import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherPoints,trafficSpeedScore} from '../public/score.js';
import {weatherScoreInputs} from '../public/weather-score-inputs.js';

test('날씨 점수는 이용 가능한 자료만 환산하고 자료 부족은 보류한다',()=>{
 assert.equal(weatherPoints({temperature:12,humidity:90,rain:30}).score,80);
 assert.equal(weatherPoints({temperature:12,rain:30}).score,86);
 assert.equal(weatherPoints({temperature:12}).score,null);
 assert.equal(weatherPoints({temperature:12,humidity:90,rain:0}).score,93);
});

test('기온은 10~20도가 가장 높고 벗어날수록 점차 낮아진다',()=>{
 const score=temperature=>weatherPoints({temperature,rain:0,wind:2}).score;
 assert.equal(score(10),score(20));assert.ok(score(5)<score(10));assert.ok(score(0)<score(5));assert.ok(score(25)<score(20));assert.ok(score(30)<score(25));
});

test('비·눈 예보와 강풍을 반영하며 더 불리한 조건의 점수가 낮다',()=>{
 const inputs={temperature:15,humidity:50,rain:10,wind:2};
 const clear=weatherPoints(inputs).score,rain=weatherPoints({...inputs,precipitation:'rain'}).score,snow=weatherPoints({...inputs,precipitation:'snow'}).score,windy=weatherPoints({...inputs,wind:10}).score;
 assert.equal(clear,97);assert.equal(rain,59);assert.equal(snow,54);assert.ok(clear-windy>=15);
 assert.equal(weatherPoints({temperature:15,precipitation:'snow'}).score,54);
});

test('비·눈 상한은 날씨가 더 나쁠 때 점수를 올리지 않고 자료 부족도 보류한다',()=>{
 const bad=weatherPoints({temperature:-15,humidity:90,rain:100,wind:15,precipitation:'rain'});
 assert.ok(bad.score<59);assert.equal(bad.score,bad.rawScore);
 assert.equal(weatherPoints({precipitation:'rain'}).score,null);
 const missingWind=weatherPoints({temperature:15,precipitation:'rain'});
 assert.equal(missingWind.score,59);assert.equal(missingWind.cap,59);
 assert.equal(weatherPoints({temperature:15,wind:2,rain:80}).cap,null);
});

test('같은 시간의 예보에서 가장 보수적인 강수와 풍속을 선택한다',()=>{
 const result=weatherScoreInputs([{precipitationProbabilityPercent:20,windSpeedMps:4,precipitationType:'1'},{precipitationProbabilityPercent:60,windSpeed:9,symbolCode:'snow'},{precipitationProbabilityPercent:null,iconCode:'01d'}]);
 assert.deepEqual(result,{rain:60,wind:9,precipitation:'snow'});
 assert.deepEqual(weatherScoreInputs([{}]),{rain:null,wind:null,precipitation:null});
 const disagreement=weatherScoreInputs([{precipitationProbabilityPercent:0,precipitationType:'0'},{precipitationProbabilityPercent:10,precipitationAmountMm:.1}]);
 assert.equal(disagreement.precipitation,'rain');
 assert.equal(weatherPoints({temperature:15,humidity:50,wind:2,...disagreement}).score,59);
});

test('교통 속도 참고 점수는 완만하게 증가하고 범위를 지킨다',()=>{
 assert.equal(trafficSpeedScore(0),0);
 assert.equal(trafficSpeedScore(5),50);
 assert.equal(trafficSpeedScore(30),83);
 assert.equal(trafficSpeedScore(35),90);
 assert.equal(trafficSpeedScore(80),100);
 assert.equal(trafficSpeedScore(NaN),null);
});
