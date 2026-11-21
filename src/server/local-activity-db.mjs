import { mkdirSync, readFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';

export async function openLocalActivityDb(root){
 const {DatabaseSync}=await import('node:sqlite');
 const directory=join(root,'data');
 mkdirSync(directory,{recursive:true,mode:0o700});
 const filename=join(directory,'today-score.sqlite');
 const db=new DatabaseSync(filename);
 chmodSync(filename,0o600);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 db.exec(readFileSync(join(root,'db/migrations/001_sqlite_users_and_activity.sql'),'utf8'));
 db.exec(readFileSync(join(root,'db/migrations/002_score_history.sql'),'utf8'));
 db.exec(readFileSync(join(root,'db/migrations/003_snapshot_sqlite.sql'),'utf8'));
 const upsert=db.prepare("INSERT INTO app_users(provider,provider_subject,display_name) VALUES('google',?,?) ON CONFLICT(provider,provider_subject) DO UPDATE SET display_name=excluded.display_name,last_login_at=CURRENT_TIMESTAMP");
 const find=db.prepare("SELECT id FROM app_users WHERE provider='google' AND provider_subject=?");
 const statements={
  news:db.prepare('INSERT INTO news_search_logs(user_id,query,results_json) VALUES(?,?,?)'),
  briefing:db.prepare('INSERT INTO briefing_logs(user_id,content_json) VALUES(?,?)'),
  smalltalk:db.prepare('INSERT INTO smalltalk_logs(user_id,content_json) VALUES(?,?)'),
  route:db.prepare('INSERT INTO route_search_logs(user_id,provider,origin_lat,origin_lon,destination_lat,destination_lon,departure_time,result_json) VALUES(?,?,?,?,?,?,?,?)'),
  saveScore:db.prepare(`INSERT INTO score_history(user_id,score_date,total,weather,traffic,world) VALUES(?,?,?,?,?,?)
   ON CONFLICT(user_id,score_date) DO UPDATE SET total=excluded.total,weather=excluded.weather,traffic=excluded.traffic,world=excluded.world,updated_at=CURRENT_TIMESTAMP
   WHERE (excluded.weather IS NOT NULL)+(excluded.traffic IS NOT NULL)+(excluded.world IS NOT NULL) >=
         (score_history.weather IS NOT NULL)+(score_history.traffic IS NOT NULL)+(score_history.world IS NOT NULL)`),
  scoreHistory:db.prepare('SELECT score_date AS date,total,weather,traffic,world,updated_at FROM score_history WHERE user_id=? ORDER BY score_date DESC LIMIT 30'),
  scoreAverage:db.prepare('SELECT COUNT(*) AS count, AVG(total) AS average FROM score_history WHERE score_date=?')
 };
 function user(identity){if(!identity?.sub)return null;let row=find.get(identity.sub);if(!row){upsert.run(identity.sub,identity.name||null);row=find.get(identity.sub)}return row.id}
 return {
  purgeExpiredActivity(){for(const table of ['news_search_logs','briefing_logs','smalltalk_logs','route_search_logs'])db.prepare(`DELETE FROM ${table} WHERE created_at < datetime('now', '-30 days')`).run()},
  deleteAccount(identity){if(identity?.sub)db.prepare("DELETE FROM app_users WHERE provider='google' AND provider_subject=?").run(identity.sub)},
  login(identity){if(identity?.sub)upsert.run(identity.sub,identity.name||null)},
  news(identity,query,result){const id=user(identity);if(id)statements.news.run(id,query,JSON.stringify(result))},
  briefing(identity,result){const id=user(identity);if(id)statements.briefing.run(id,JSON.stringify(result))},
  smalltalk(identity,result){const id=user(identity);if(id)statements.smalltalk.run(id,JSON.stringify(result))},
  route(identity,provider,coords,departure,result){const id=user(identity);if(id)statements.route.run(id,provider,...coords,departure,JSON.stringify(result))},
  saveScore(identity,date,total,scores){const id=user(identity);if(id)statements.saveScore.run(id,date,total,scores.weather??null,scores.traffic??null,scores.world??null)},
  scoreHistory(identity){const id=user(identity);return id?statements.scoreHistory.all(id):[]},
  scoreAverage(date){return statements.scoreAverage.get(date)},
  saveSnapshotSettings(identity,settings){
   const id=user(identity);if(!id)return;
   const keys=['weather_lat','weather_lon','origin_lat','origin_lon','destination_lat','destination_lon'].filter(key=>Object.hasOwn(settings,key));
   if(!keys.length){db.prepare('INSERT INTO snapshot_settings(user_id) VALUES(?) ON CONFLICT(user_id) DO NOTHING').run(id);return}
   db.prepare(`INSERT INTO snapshot_settings(user_id,${keys.join(',')}) VALUES(?,${keys.map(()=>'?').join(',')})
    ON CONFLICT(user_id) DO UPDATE SET ${keys.map(key=>`${key}=excluded.${key}`).join(',')}`)
    .run(id,...keys.map(key=>settings[key]??null));
  },
  listSnapshotSettings(){return db.prepare('SELECT * FROM snapshot_settings').all()},
  claimDailySnapshot(userId,date,startedAt){return db.prepare("INSERT INTO daily_snapshots(user_id,score_date,started_at,status) VALUES(?,?,?,'pending') ON CONFLICT(user_id,score_date) DO NOTHING").run(userId,date,startedAt).changes===1},
  finishDailySnapshot(userId,date,{status,finishedAt,total,weather,traffic,world}){
   if(!['ready','unavailable'].includes(status)||status==='ready'&&!Number.isInteger(total))throw Error('Invalid snapshot result');
   db.exec('BEGIN IMMEDIATE');try{
    const result=db.prepare("UPDATE daily_snapshots SET status=?,finished_at=?,total=?,weather=?,traffic=?,world=? WHERE user_id=? AND score_date=? AND status='pending'")
     .run(status,finishedAt,total??null,weather??null,traffic??null,world??null,userId,date);
    if(result.changes&&status==='ready')db.prepare(`INSERT INTO score_history(user_id,score_date,total,weather,traffic,world) VALUES(?,?,?,?,?,?)
     ON CONFLICT(user_id,score_date) DO UPDATE SET total=excluded.total,weather=excluded.weather,traffic=excluded.traffic,world=excluded.world,updated_at=CURRENT_TIMESTAMP`)
     .run(userId,date,total,weather??null,traffic??null,world??null);
    db.exec('COMMIT');return result.changes===1;
   }catch(error){db.exec('ROLLBACK');throw error}
  },
  getDailySnapshot(identity,date){const id=user(identity);return id?db.prepare('SELECT score_date,status,started_at,finished_at,total,weather,traffic,world FROM daily_snapshots WHERE user_id=? AND score_date=?').get(id,date)||null:null},
  close(){db.close()}
 };
}
