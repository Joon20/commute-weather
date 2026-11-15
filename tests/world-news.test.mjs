import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newsSentimentScore} from '../public/score.js';
import {groupWorldNews} from '../public/world-news.js';

test('소식 점수와 같은 제목 분류를 사용하고 혼합·판단 어려움을 중립에 모은다',()=>{
 const items=[{title:'경기 회복과 성장'},{title:'폭우 피해 우려'},{title:'성장 기대에도 경기 침체 우려'},{title:'내일 발표 예정'},{title:'수출 증가'}];
 const result=newsSentimentScore(items.map(item=>item.title)),groups=groupWorldNews(items,result.items);
 assert.deepEqual(groups.positive.map(item=>item.title),['경기 회복과 성장','수출 증가']);
 assert.deepEqual(groups.negative.map(item=>item.title),['폭우 피해 우려']);
 assert.deepEqual(groups.neutral.map(item=>item.title),['성장 기대에도 경기 침체 우려','내일 발표 예정']);
 assert.equal(groups.positive.length,result.positive);assert.equal(groups.negative.length,result.negative);assert.equal(groups.neutral.length,result.neutral+result.mixed);
});
