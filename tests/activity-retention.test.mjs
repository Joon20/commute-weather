import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { openLocalActivityDb } from '../src/server/local-activity-db.mjs';

const source = fileURLToPath(new URL('../db/migrations', import.meta.url));

test('30-day cleanup deletes old activity while keeping recent activity and score history', async () => {
 const root=mkdtempSync(join(tmpdir(),'today-score-retention-'));
 mkdirSync(join(root,'db'));
 cpSync(source,join(root,'db/migrations'),{recursive:true});
 const activity=await openLocalActivityDb(root);
 const raw=new DatabaseSync(join(root,'data/today-score.sqlite'));
 try {
  raw.exec("INSERT INTO app_users(id,provider,provider_subject) VALUES(1,'google','test-user')");
  const rows={
   news_search_logs:"user_id,query,results_json|1,'keyword','{}'",
   briefing_logs:"user_id,content_json|1,'{}'",
   smalltalk_logs:"user_id,content_json|1,'{}'",
   route_search_logs:"user_id,provider,origin_lat,origin_lon,destination_lat,destination_lon,result_json|1,'kakao',37,127,37,127,'{}'"
  };
  for(const [table,spec] of Object.entries(rows)){
   const [columns,values]=spec.split('|');
   raw.exec(`INSERT INTO ${table} (${columns},created_at) VALUES (${values},datetime('now','-31 days')),(${values},datetime('now','-29 days'))`);
  }
  raw.exec("INSERT INTO score_history(user_id,score_date,total,weather,world) VALUES(1,date('now','-60 days'),75,70,80)");
  activity.purgeExpiredActivity();
  for(const table of Object.keys(rows)) assert.equal(raw.prepare(`SELECT count(*) AS n FROM ${table}`).get().n,1,table);
  assert.equal(raw.prepare('SELECT count(*) AS n FROM score_history').get().n,1);
  activity.deleteAccount({sub:'test-user'});
  assert.equal(raw.prepare('SELECT count(*) AS n FROM app_users').get().n,0);
  assert.equal(raw.prepare('SELECT count(*) AS n FROM score_history').get().n,0);
  for(const table of Object.keys(rows)) assert.equal(raw.prepare(`SELECT count(*) AS n FROM ${table}`).get().n,0,table);
 } finally {raw.close();activity.close();rmSync(root,{recursive:true,force:true})}
});
