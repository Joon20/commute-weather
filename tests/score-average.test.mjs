import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openLocalActivityDb} from '../src/server/local-activity-db.mjs';
import {publicScoreAverage} from '../src/server/score-average.mjs';
import {scoreComparison} from '../public/score-comparison.js';

test('오늘의 기록만 사용자당 한 번 집계하고 열 명부터 평균을 공개한다',async()=>{
 const root=mkdtempSync(join(tmpdir(),'score-average-'));
 mkdirSync(join(root,'db'));
 cpSync(fileURLToPath(new URL('../db/migrations',import.meta.url)),join(root,'db/migrations'),{recursive:true});
 const db=await openLocalActivityDb(root),today='2026-11-15';
 try{
  for(let i=0;i<9;i++)db.saveScore({sub:`user-${i}`},today,70,{weather:70,world:70});
  db.saveScore({sub:'old-user'},'2026-11-14',100,{weather:100,world:100});
  db.saveScore({sub:'user-0'},today,80,{weather:80,world:80});
  assert.deepEqual(publicScoreAverage(db.scoreAverage(today),today),{available:false,date:today});
  db.saveScore({sub:'user-9'},today,90,{weather:90,world:90});
  assert.deepEqual(publicScoreAverage(db.scoreAverage(today),today),{available:true,date:today,average:73});
  db.deleteAccount({sub:'user-9'});
  assert.deepEqual(publicScoreAverage(db.scoreAverage(today),today),{available:false,date:today});
 }finally{db.close();rmSync(root,{recursive:true,force:true})}
});

test('평균 대비 증감률이며 0점 평균도 안전하게 표시한다',()=>{
 assert.equal(scoreComparison(90,75),'오늘 평균보다 20% 높아요');
 assert.equal(scoreComparison(60,75),'오늘 평균보다 20% 낮아요');
 assert.equal(scoreComparison(75,75),'오늘 평균과 비슷해요');
 assert.equal(scoreComparison(0,0),'오늘 평균과 같아요');
 assert.equal(scoreComparison(10,0),'오늘 평균보다 높아요');
});
