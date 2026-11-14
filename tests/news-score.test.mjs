import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyHeadline,newsSentimentScore} from '../public/score.js';

test('제목별로 긍정, 부정, 혼합, 판단 불가를 구분한다',()=>{
 assert.equal(classifyHeadline('경기 회복과 성장 기대').label,'positive');
 assert.equal(classifyHeadline('폭우 피해 우려').label,'negative');
 assert.equal(classifyHeadline('성장 기대에도 경기 침체 우려').label,'mixed');
 assert.equal(classifyHeadline('내일 발표 예정').label,'neutral');
 assert.equal(classifyHeadline('피해 없었다').label,'neutral');
 assert.equal(classifyHeadline('수상한 움직임이 포착됐다').label,'neutral');
 assert.equal(classifyHeadline('정책 대회 대상 수상').label,'positive');
});

test('판별 가능한 단서가 없으면 점수를 만들지 않는다',()=>{
 assert.equal(newsSentimentScore(['발표 예정','성장 속 침체 우려']).score,null);
 assert.equal(newsSentimentScore(['경기 성장','폭우 피해']).score,50);
 assert.equal(newsSentimentScore(['경기 성장','개선 기대']).score,80);
});
