import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherPoints,trafficSpeedScore} from '../public/score.js';

test('날씨 점수는 이용 가능한 자료만 환산하고 자료 부족은 보류한다',()=>{
 assert.equal(weatherPoints({temperature:12,humidity:90,rain:30}).score,83);
 assert.equal(weatherPoints({temperature:12,rain:30}).score,87);
 assert.equal(weatherPoints({temperature:12}).score,null);
 assert.equal(weatherPoints({temperature:12,humidity:90,rain:0}).score,88);
});

test('교통 속도 참고 점수는 완만하게 증가하고 범위를 지킨다',()=>{
 assert.equal(trafficSpeedScore(0),0);
 assert.equal(trafficSpeedScore(5),50);
 assert.equal(trafficSpeedScore(30),83);
 assert.equal(trafficSpeedScore(35),90);
 assert.equal(trafficSpeedScore(80),100);
 assert.equal(trafficSpeedScore(NaN),null);
});
