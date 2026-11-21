import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

export async function openPostgresActivityDb(root,connectionString,{Pool=pg.Pool}={}){
 const pool=new Pool({connectionString,max:5,connectionTimeoutMillis:10000,idleTimeoutMillis:30000});
 pool.on('error',()=>console.error('운영 데이터베이스 연결에 문제가 생겼어요.'));
 try{await pool.query(await readFile(join(root,'db/migrations/001_postgres.sql'),'utf8'));await pool.query(await readFile(join(root,'db/migrations/003_snapshot_postgres.sql'),'utf8'))}
 catch(error){await pool.end();throw error}
 async function user(identity){
  if(!identity?.sub)return null;
  const {rows}=await pool.query("INSERT INTO app_users(provider,provider_subject,display_name) VALUES('google',$1,$2) ON CONFLICT(provider,provider_subject) DO UPDATE SET display_name=EXCLUDED.display_name RETURNING id",[identity.sub,identity.name||null]);
  return rows[0].id;
 }
 const sessionStore={
  async get(hash){const {rows}=await pool.query('SELECT provider_subject AS sub,display_name AS name,picture,extract(epoch from expires_at)*1000 AS expires FROM login_sessions WHERE session_hash=$1 AND expires_at>now()',[hash]);if(!rows[0])return null;return {...rows[0],expires:Number(rows[0].expires)}},
  async set(hash,session){await pool.query('DELETE FROM login_sessions WHERE expires_at<=now()');await pool.query('INSERT INTO login_sessions(session_hash,provider_subject,display_name,picture,expires_at) VALUES($1,$2,$3,$4,to_timestamp($5/1000.0))',[hash,session.sub,session.name,session.picture,session.expires])},
  async delete(hash){await pool.query('DELETE FROM login_sessions WHERE session_hash=$1',[hash])}
 };
 return {
  sessionStore,
  async purgeExpiredActivity(){
   for(const table of ['news_search_logs','briefing_logs','smalltalk_logs','route_search_logs'])
    await pool.query(`DELETE FROM ${table} WHERE created_at < now() - interval '30 days'`);
  },
  async deleteAccount(identity){
   if(!identity?.sub)return;
   const connection=await pool.connect();
   try{
    await connection.query('BEGIN');
    await connection.query('DELETE FROM login_sessions WHERE provider_subject=$1',[identity.sub]);
    await connection.query("DELETE FROM app_users WHERE provider='google' AND provider_subject=$1",[identity.sub]);
    await connection.query('COMMIT');
   }catch(error){try{await connection.query('ROLLBACK')}catch{}throw error}finally{connection.release()}
  },
  async login(identity){if(!identity?.sub)return;await pool.query("INSERT INTO app_users(provider,provider_subject,display_name) VALUES('google',$1,$2) ON CONFLICT(provider,provider_subject) DO UPDATE SET display_name=EXCLUDED.display_name,last_login_at=now()",[identity.sub,identity.name||null])},
  async news(identity,query,result){const id=await user(identity);if(id)await pool.query('INSERT INTO news_search_logs(user_id,query,results_json) VALUES($1,$2,$3)',[id,query,JSON.stringify(result)])},
  async briefing(identity,result){const id=await user(identity);if(id)await pool.query('INSERT INTO briefing_logs(user_id,content_json) VALUES($1,$2)',[id,JSON.stringify(result)])},
  async smalltalk(identity,result){const id=await user(identity);if(id)await pool.query('INSERT INTO smalltalk_logs(user_id,content_json) VALUES($1,$2)',[id,JSON.stringify(result)])},
  async route(identity,provider,coords,departure,result){const id=await user(identity);if(id)await pool.query('INSERT INTO route_search_logs(user_id,provider,origin_lat,origin_lon,destination_lat,destination_lon,departure_time,result_json) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,provider,...coords,departure,JSON.stringify(result)])},
  async saveScore(identity,date,total,scores){const id=await user(identity);if(id)await pool.query(`INSERT INTO score_history(user_id,score_date,total,weather,traffic,world) VALUES($1,$2,$3,$4,$5,$6)
   ON CONFLICT(user_id,score_date) DO UPDATE SET total=EXCLUDED.total,weather=EXCLUDED.weather,traffic=EXCLUDED.traffic,world=EXCLUDED.world,updated_at=now()
   WHERE (EXCLUDED.weather IS NOT NULL)::int+(EXCLUDED.traffic IS NOT NULL)::int+(EXCLUDED.world IS NOT NULL)::int >= (score_history.weather IS NOT NULL)::int+(score_history.traffic IS NOT NULL)::int+(score_history.world IS NOT NULL)::int`,[id,date,total,scores.weather??null,scores.traffic??null,scores.world??null])},
  async scoreHistory(identity){const id=await user(identity);if(!id)return [];const {rows}=await pool.query("SELECT to_char(score_date,'YYYY-MM-DD') AS date,total,weather,traffic,world,updated_at FROM score_history WHERE user_id=$1 ORDER BY score_date DESC LIMIT 30",[id]);return rows},
  async scoreAverage(date){const {rows}=await pool.query('SELECT COUNT(*)::int AS count, AVG(total)::float8 AS average FROM score_history WHERE score_date=$1::date',[date]);return rows[0]},
  async saveSnapshotSettings(identity,settings){
   const id=await user(identity);if(!id)return;
   const keys=['weather_lat','weather_lon','origin_lat','origin_lon','destination_lat','destination_lon'].filter(key=>Object.hasOwn(settings,key));
   if(!keys.length){await pool.query('INSERT INTO snapshot_settings(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[id]);return}
   await pool.query(`INSERT INTO snapshot_settings(user_id,${keys.join(',')}) VALUES($1,${keys.map((_,i)=>`$${i+2}`).join(',')})
    ON CONFLICT(user_id) DO UPDATE SET ${keys.map(key=>`${key}=EXCLUDED.${key}`).join(',')}`,
    [id,...keys.map(key=>settings[key]??null)]);
  },
  async listSnapshotSettings(){const {rows}=await pool.query('SELECT * FROM snapshot_settings');return rows},
  async claimDailySnapshot(userId,date,startedAt){const result=await pool.query("INSERT INTO daily_snapshots(user_id,score_date,started_at,status) VALUES($1,$2,$3,'pending') ON CONFLICT(user_id,score_date) DO NOTHING",[userId,date,startedAt]);return result.rowCount===1},
  async finishDailySnapshot(userId,date,{status,finishedAt,total,weather,traffic,world}){
   if(!['ready','unavailable'].includes(status)||status==='ready'&&!Number.isInteger(total))throw Error('Invalid snapshot result');
   const connection=await pool.connect();try{
    await connection.query('BEGIN');
    const result=await connection.query("UPDATE daily_snapshots SET status=$1,finished_at=$2,total=$3,weather=$4,traffic=$5,world=$6 WHERE user_id=$7 AND score_date=$8 AND status='pending'",[status,finishedAt,total??null,weather??null,traffic??null,world??null,userId,date]);
    if(result.rowCount&&status==='ready')await connection.query(`INSERT INTO score_history(user_id,score_date,total,weather,traffic,world) VALUES($1,$2,$3,$4,$5,$6)
     ON CONFLICT(user_id,score_date) DO UPDATE SET total=EXCLUDED.total,weather=EXCLUDED.weather,traffic=EXCLUDED.traffic,world=EXCLUDED.world,updated_at=now()`,[userId,date,total,weather??null,traffic??null,world??null]);
    await connection.query('COMMIT');return result.rowCount===1;
   }catch(error){try{await connection.query('ROLLBACK')}catch{}throw error}finally{connection.release()}
  },
  async getDailySnapshot(identity,date){const id=await user(identity);if(!id)return null;const {rows}=await pool.query("SELECT to_char(score_date,'YYYY-MM-DD') AS score_date,status,started_at,finished_at,total,weather,traffic,world FROM daily_snapshots WHERE user_id=$1 AND score_date=$2",[id,date]);return rows[0]||null},
  close:()=>pool.end()
 };
}
