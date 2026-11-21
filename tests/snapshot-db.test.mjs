import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { openLocalActivityDb } from '../src/server/local-activity-db.mjs';

test('daily snapshot is claimed once, completed once, preserved in history and deleted with account',async()=>{
 const root=mkdtempSync(join(tmpdir(),'snapshot-test-'));mkdirSync(join(root,'db'));
 cpSync(fileURLToPath(new URL('../db/migrations',import.meta.url)),join(root,'db/migrations'),{recursive:true});
 const db=await openLocalActivityDb(root);const raw=new DatabaseSync(join(root,'data/today-score.sqlite'));
 try{
  const identity={sub:'snapshot-user'};
  db.saveSnapshotSettings(identity,{weather_lat:37.5,weather_lon:127.1,origin_lat:37,origin_lon:127,destination_lat:38,destination_lon:128});
  let settings=db.listSnapshotSettings();assert.equal(settings.length,1);assert.equal(settings[0].weather_lat,37.5);
  const userId=settings[0].user_id,date='2026-11-21',at='2026-11-20T21:00:00.000Z';
  assert.equal(db.claimDailySnapshot(userId,date,at),true);assert.equal(db.claimDailySnapshot(userId,date,at),false);
  assert.equal(db.getDailySnapshot(identity,date).status,'pending');
  assert.equal(db.finishDailySnapshot(userId,date,{status:'ready',finishedAt:at,total:78,weather:90,traffic:70,world:74}),true);
  assert.equal(db.finishDailySnapshot(userId,date,{status:'ready',finishedAt:at,total:50,weather:50,traffic:50,world:50}),false);
  assert.equal(db.getDailySnapshot(identity,date).total,78);assert.equal(db.scoreHistory(identity)[0].total,78);
  db.saveSnapshotSettings(identity,{weather_lat:36,weather_lon:126});settings=db.listSnapshotSettings();
  assert.equal(settings[0].weather_lat,36);assert.equal(settings[0].origin_lat,37);
  db.saveSnapshotSettings(identity,{origin_lat:null,origin_lon:null});settings=db.listSnapshotSettings();
  assert.equal(settings[0].origin_lat,null);assert.equal(settings[0].destination_lat,38);
  db.saveSnapshotSettings(identity,{});assert.equal(db.listSnapshotSettings()[0].destination_lat,38);
  assert.equal(db.claimDailySnapshot(userId,'2026-11-22',at),true);
  assert.equal(db.finishDailySnapshot(userId,'2026-11-22',{status:'unavailable',finishedAt:at}),true);
  assert.equal(db.getDailySnapshot(identity,'2026-11-22').total,null);assert.equal(db.scoreHistory(identity).length,1);
  assert.equal(db.claimDailySnapshot(userId,'2026-11-23',at),true);
  assert.throws(()=>db.finishDailySnapshot(userId,'2026-11-23',{status:'ready',finishedAt:at,total:101}));
  assert.equal(db.getDailySnapshot(identity,'2026-11-23').status,'pending');
  db.deleteAccount(identity);
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM daily_snapshots').get().n,0);
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM snapshot_settings').get().n,0);
 }finally{raw.close();db.close();rmSync(root,{recursive:true,force:true})}
});
