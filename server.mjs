import { createServer } from 'node:http';
import {validBetaAuthorization,createBetaLimits} from './src/server/beta-access.mjs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fetchKma, fetchKmaCurrent } from './src/weather/kma.mjs';
import { fetchOpenWeather, fetchOpenWeatherCurrent } from './src/weather/openweather.mjs';
import { fetchMetNorway } from './src/weather/met-norway.mjs';
import { chatWithWeather } from './src/chat/gemini.mjs';
import { fetchRoutes } from './src/routes/kakao.mjs';
import { fetchTmap } from './src/routes/tmap.mjs';
import { fetchNaver } from './src/routes/naver.mjs';
import { chatRoute } from './src/chat/route-gemini.mjs';
import { chatFortune } from './src/chat/fortune.mjs';
import { profileFromConversation } from './src/chat/fortune-profile.mjs';
import { composeBriefing } from './src/chat/briefing.mjs';
import { composeSmalltalk } from './src/chat/smalltalk.mjs';
import { createGoogleAuth } from './src/auth/google.mjs';
import { openLocalActivityDb } from './src/server/local-activity-db.mjs';
import { openPostgresActivityDb } from './src/server/postgres-activity-db.mjs';
import { publicScoreAverage } from './src/server/score-average.mjs';
import { snapshotDay } from './public/snapshot-time.js';
import { runSnapshotJob, nextSnapshotDelay } from './src/server/snapshot-job.mjs';
import { collectDailyScores } from './src/server/snapshot-collector.mjs';
import { randomBytes, createHash } from 'node:crypto';
import { searchNaverNews } from './src/news/naver.mjs';
const root=dirname(fileURLToPath(import.meta.url));
let localEnv='';
try{localEnv=await readFile(join(root,'.env.local'),'utf8')}catch(error){if(error.code!=='ENOENT')throw error}
const localConfig=Object.fromEntries(localEnv.split(/\r?\n/).filter(s=>s&&!s.startsWith('#')&&s.includes('=')).map(s=>{const i=s.indexOf('=');return[s.slice(0,i),s.slice(i+1)]}));
const config={...localConfig,...process.env};
const host=config.HOST||'127.0.0.1';
const publicBeta=config.PUBLIC_BETA==='true';
// Enable only after a reliable, always-on 06:00 scheduler is available.
const snapshotEnabled=config.DAILY_SNAPSHOT_ENABLED==='true';
const betaPassword=publicBeta?'':(config.BETA_PASSWORD||'');
const externalHost=host!=='127.0.0.1'&&host!=='localhost';
if(externalHost&&!publicBeta&&betaPassword.length<16)throw Error('외부 접속 시 BETA_PASSWORD를 16자 이상으로 설정해야 합니다.');
const betaLimit=createBetaLimits();
let activityDb=null;
if(config.DATABASE_URL){try{activityDb=await openPostgresActivityDb(root,config.DATABASE_URL)}catch{console.error('운영 활동 기록 DB를 열지 못했습니다.')}}
else if(!externalHost){try{activityDb=await openLocalActivityDb(root)}catch{console.error('로컬 활동 기록 DB를 열지 못했습니다. Node.js 22.5 이상과 파일 권한을 확인하세요.')}}
async function purgeExpiredActivity(){try{await activityDb?.purgeExpiredActivity()}catch{console.error('오래된 활동 기록 정리에 실패했습니다.')}}
if(activityDb){await purgeExpiredActivity();setInterval(purgeExpiredActivity,60*60*1000).unref()}
const googleAuth=createGoogleAuth({clientId:config.GOOGLE_CLIENT_ID,clientSecret:config.GOOGLE_CLIENT_SECRET,redirectUri:config.GOOGLE_REDIRECT_URI,sessionStore:activityDb?.sessionStore});
async function recordActivity(req,type,...args){if(!activityDb)return false;try{const identity=await googleAuth.identity(req.headers.cookie);if(!identity)return false;await activityDb[type](identity,...args);return true}catch{console.error('활동 기록 저장에 실패했습니다.');return false}}
const guestFortuneUses=new Map();
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const json=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data))};
async function readBody(req){let raw='';for await(const c of req){raw+=c;if(raw.length>12000)throw Error('BODY_TOO_LARGE')}return JSON.parse(raw||'{}')}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(betaPassword&&!validBetaAuthorization(req.headers.authorization,betaPassword)){if(!betaLimit('auth',100,60000)){res.writeHead(429,{'content-type':'text/plain; charset=utf-8','retry-after':'60'});return res.end('잠시 후 다시 시도해 주세요.')}res.writeHead(401,{'www-authenticate':'Basic realm="Private beta", charset="UTF-8"','cache-control':'no-store'});return res.end('Beta access required')}
 if(externalHost&&req.method==='POST'){const origin=req.headers.origin;if(origin){let parsed;try{parsed=new URL(origin)}catch{return json(res,403,{error:'허용되지 않은 요청입니다.'})}if(parsed.host!==req.headers.host)return json(res,403,{error:'허용되지 않은 요청입니다.'})}}
 if(externalHost&&url.pathname.startsWith('/api/')){const chat=['/api/chat','/api/route-chat','/api/fortune-chat','/api/briefing','/api/smalltalk'].includes(url.pathname);if(!betaLimit(chat?'chat':'api',chat?120:3000,3600000))return json(res,429,{error:'베타 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.'})}

 if(req.method==='GET'&&url.pathname==='/api/auth/session'){try{return json(res,200,{...await googleAuth.status(req.headers.cookie),snapshotEnabled})}catch{return json(res,503,{error:'로그인 상태를 확인하지 못했어요.'})}}
 if(url.pathname==='/api/daily-snapshot'&&req.method==='GET'){
  if(!snapshotEnabled)return json(res,404,{error:'준비 중인 기능입니다.'});
  try{const identity=await googleAuth.identity(req.headers.cookie);if(!identity)return json(res,401,{error:'로그인이 필요해요.'});if(!activityDb)return json(res,503,{error:'점수 저장소에 연결하지 못했어요.'});const day=snapshotDay();return json(res,200,{day,snapshot:await activityDb.getDailySnapshot(identity,day)})}catch{return json(res,503,{error:'종합 점수를 확인하지 못했어요.'})}
 }
 if(url.pathname==='/api/daily-snapshot/settings'&&req.method==='POST'){
  if(!snapshotEnabled)return json(res,404,{error:'준비 중인 기능입니다.'});
  const origin=req.headers.origin;let originHost;try{originHost=new URL(origin).host}catch{return json(res,403,{error:'요청 출처를 확인해 주세요.'})}if(originHost!==req.headers.host)return json(res,403,{error:'요청 출처를 확인해 주세요.'});
  try{
   const identity=await googleAuth.identity(req.headers.cookie);if(!identity)return json(res,401,{error:'로그인이 필요해요.'});if(req.headers['x-snapshot-account']!==createHash('sha256').update(identity.sub).digest('hex'))return json(res,409,{error:'계정이 변경됐어요. 위치를 다시 선택해 주세요.'});if(!activityDb)return json(res,503,{error:'설정을 저장하지 못했어요.'});
   const body=await readBody(req);if(!body||typeof body!=='object'||Array.isArray(body))return json(res,400,{error:'위치 설정을 확인해 주세요.'});
   const settings={};for(const prefix of ['weather','origin','destination']){const lat=prefix+'_lat',lon=prefix+'_lon',hasLat=Object.hasOwn(body,lat),hasLon=Object.hasOwn(body,lon);if(hasLat!==hasLon)return json(res,400,{error:'위치 설정을 확인해 주세요.'});if(!hasLat)continue;const a=body[lat],b=body[lon];if(!((a===null&&b===null)||(Number.isFinite(a)&&Number.isFinite(b)&&a>=33&&a<=39.8&&b>=124&&b<=132)))return json(res,400,{error:'위치 설정을 확인해 주세요.'});settings[lat]=a;settings[lon]=b}
   if(Object.keys(body).some(key=>!Object.hasOwn(settings,key)))return json(res,400,{error:'위치 설정을 확인해 주세요.'});await activityDb.saveSnapshotSettings(identity,settings);return json(res,200,{ok:true});
  }catch{return json(res,503,{error:'위치 설정을 저장하지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/score-average'){
  if(!activityDb)return json(res,503,{error:'평균 점수를 확인하지 못했어요.'});
  try{const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return json(res,200,publicScoreAverage(await activityDb.scoreAverage(date),date))}catch{return json(res,503,{error:'평균 점수를 확인하지 못했어요.'})}
 }
 if(url.pathname==='/api/score-history'&&['GET','POST'].includes(req.method)){
  let identity;try{identity=await googleAuth.identity(req.headers.cookie)}catch{return json(res,503,{error:'로그인 상태를 확인하지 못했어요.'})}if(!identity)return json(res,401,{error:'로그인이 필요해요.'});
  if(!activityDb)return json(res,503,{error:'점수 기록 저장소에 연결하지 못했어요.'});
  try{
   if(req.method==='GET')return json(res,200,{items:await activityDb.scoreHistory(identity)});
   if(snapshotEnabled)return json(res,409,{error:'점수 기록은 매일 오전 6시 종합 점수로 저장돼요.'});
   const body=await readBody(req),scores={};
   for(const key of ['weather','traffic','world']){const value=body[key];if(value!=null&&(!Number.isInteger(value)||value<0||value>100))return json(res,400,{error:'점수를 확인해 주세요.'});scores[key]=value??null}
   const values=Object.values(scores).filter(x=>x!==null);if(values.length<2)return json(res,400,{error:'두 가지 이상의 점수가 필요해요.'});
   const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   await activityDb.saveScore(identity,date,Math.round(values.reduce((a,b)=>a+b,0)/values.length),scores);
   return json(res,200,{ok:true});
  }catch{return json(res,500,{error:'점수 기록을 처리하지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/auth/google'){
  if(!betaLimit('google-login',60,3600000))return json(res,429,{error:'잠시 후 다시 시도해 주세요.'});
  try{const start=googleAuth.begin();res.writeHead(302,{'location':start.url,'set-cookie':start.cookie,'cache-control':'no-store','referrer-policy':'no-referrer'});return res.end()}catch{return json(res,503,{error:'구글 로그인이 아직 설정되지 않았어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/auth/google/callback'){
  try{const result=await googleAuth.finish({header:req.headers.cookie,state:url.searchParams.get('state'),code:url.searchParams.get('code')});try{await activityDb?.login(result.identity)}catch{console.error('로그인 기록 저장에 실패했습니다.')}res.writeHead(303,{'location':'/classic.html?login=success#places-section','set-cookie':result.cookies,'cache-control':'no-store','referrer-policy':'no-referrer'});return res.end()}catch{res.writeHead(303,{'location':'/classic.html?login=error#places-section','set-cookie':googleAuth.clearAttempt(),'cache-control':'no-store','referrer-policy':'no-referrer'});return res.end()}
 }
 if(req.method==='POST'&&url.pathname==='/api/auth/logout'){
  const origin=req.headers.origin;let expected;try{expected=new URL(config.GOOGLE_REDIRECT_URI).origin}catch{}if(!origin||origin!==expected)return json(res,403,{error:'요청 출처를 확인해 주세요.'});try{res.setHeader('set-cookie',await googleAuth.logout(req.headers.cookie));return json(res,200,{ok:true})}catch{return json(res,503,{error:'로그아웃하지 못했어요.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/account/delete'){
  const origin=req.headers.origin;let expected;try{expected=new URL(config.GOOGLE_REDIRECT_URI).origin}catch{}if(!origin||origin!==expected)return json(res,403,{error:'요청 출처를 확인해 주세요.'});
  try{const identity=await googleAuth.identity(req.headers.cookie);if(!identity)return json(res,401,{error:'로그인이 필요해요.'});if(!activityDb)return json(res,503,{error:'기록 저장소에 연결하지 못했어요.'});await activityDb.deleteAccount(identity);googleAuth.forgetUser(identity.sub);res.setHeader('set-cookie',googleAuth.clearSession());return json(res,200,{ok:true})}catch{return json(res,503,{error:'계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/smalltalk'){
  try{const body=await readBody(req);const headlines=body?.headlines;if(!Array.isArray(headlines)||!headlines.length||headlines.length>50||headlines.some(x=>typeof x!=='string'||!x.trim()||x.length>300))return json(res,400,{error:'뉴스 제목을 확인해 주세요.'});const result={topic:await composeSmalltalk({apiKey:config.GEMINI_API_KEY,headlines})};await recordActivity(req,'smalltalk',result);return json(res,200,result);}catch{return json(res,502,{error:'스몰토크 주제를 만들지 못했어요.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/briefing'){
  try{const body=await readBody(req);if(!body||typeof body!=='object'||Array.isArray(body))return json(res,400,{error:'브리프 정보를 확인해 주세요.'});const fields=['weather','traffic','news'];if(fields.some(key=>body[key]!=null&&(typeof body[key]!=='string'||body[key].length>1200)))return json(res,400,{error:'브리프 정보를 확인해 주세요.'});const facts=Object.fromEntries(fields.map(key=>[key,body[key]||null]));return json(res,200,await composeBriefing({apiKey:config.GEMINI_API_KEY,...facts}));}catch{return json(res,502,{error:'브리프를 다듬지 못했어요.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/activity/briefing'){try{if(!await googleAuth.identity(req.headers.cookie))return json(res,401,{error:'로그인이 필요해요.'});if(!activityDb)return json(res,503,{error:'기록 저장소에 연결하지 못했어요.'});const body=await readBody(req);if(typeof body.content!=='string'||!body.content.trim()||body.content.length>6000)return json(res,400,{error:'브리프 내용을 확인해 주세요.'});if(!await recordActivity(req,'briefing',{content:body.content}))return json(res,503,{error:'브리프를 저장하지 못했어요.'});return json(res,200,{ok:true})}catch{return json(res,400,{error:'브리프를 저장하지 못했어요.'})}}
 if(req.method==='POST'&&url.pathname==='/api/fortune-chat'){
  let guestKey=null;
  try{const b=await readBody(req);if(typeof b.message!=='string'||!b.message.trim()||b.message.length>1000||!b.profile||typeof b.profile!=='object'||Array.isArray(b.profile))return json(res,400,{error:'프로필과 질문을 확인해 주세요.'});
   const profile={};for(const key of ['name','birth','calendar','time','place','gender','mbti','traits']){const value=b.profile[key];if(typeof value==='string')profile[key]=value.slice(0,key==='traits'?500:100)}
   if(!(await googleAuth.status(req.headers.cookie)).user){const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());for(const [key,value] of guestFortuneUses)if(value.day!==day)guestFortuneUses.delete(key);let id=(req.headers.cookie||'').match(/(?:^|;\s*)fortune_guest=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];if(!id){id=randomBytes(32).toString('base64url');res.setHeader('set-cookie',`fortune_guest=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${externalHost?'; Secure':''}`)}guestKey=id;if(guestFortuneUses.has(id))return json(res,401,{code:'FORTUNE_LOGIN_REQUIRED',error:'오늘의 무료 운세를 사용했어요. 계속하려면 로그인해 주세요.'})}
   const history=Array.isArray(b.history)?b.history.filter(x=>['user','model'].includes(x?.role)&&typeof x.text==='string'&&x.text.length<=4000).slice(-10):[];
   const resolved=profileFromConversation(profile,history,b.message.trim());
   if(!resolved.birth||!['solar','lunar','lunar-leap'].includes(resolved.calendar))return json(res,200,{requiresProfile:true,answer:'운세를 살펴보려면 생년월일과 양력인지 음력인지 알려주세요. 태어난 시간을 아시면 함께 말씀해 주셔도 좋아요.'});
   if(guestKey){const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());guestFortuneUses.set(guestKey,{day})}
   const result=await chatFortune({apiKey:config.GEMINI_API_KEY,message:b.message.trim(),profile:resolved,history});return json(res,200,result);
  }catch(e){if(guestKey)guestFortuneUses.delete(guestKey);const msg=e.message||'';if(msg.startsWith('생년월일')||msg.startsWith('양력')||msg.startsWith('태어난'))return json(res,400,{error:msg});return json(res,502,{error:/^(MISSING_GEMINI_API_KEY|GEMINI_)/.test(msg)?msg:'운세를 불러오지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/news'){
  const query=(url.searchParams.get('q')||'').trim(),start=Number(url.searchParams.get('start')||1);
  if(!query||query.length>100||!Number.isInteger(start)||start<1||start>1000)return json(res,400,{error:'검색어와 검색 범위를 확인해 주세요.'});
  try{const result=await searchNaverNews({clientId:config.NAVER_CLIENT_ID,clientSecret:config.NAVER_CLIENT_SECRET,query,start});await recordActivity(req,'news',query,result);return json(res,200,result)}catch(e){return json(res,e.message==='NAVER_NEWS_NOT_CONFIGURED'?503:502,{error:e.message==='NAVER_NEWS_NOT_CONFIGURED'?'네이버 뉴스 API 연결이 필요해요.':'뉴스 검색을 불러오지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/naver-routes'){
  const raw=['originLat','originLon','destinationLat','destinationLon'].map(x=>url.searchParams.get(x));
  if(raw.some(x=>x===null||!x.trim()))return json(res,400,{error:'출발지와 목적지를 확인해 주세요.'});
  const values=raw.map(Number);
  if(values.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8)))return json(res,400,{error:'출발지와 목적지를 확인해 주세요.'});
  if(url.searchParams.has('departureTime'))return json(res,400,{error:'네이버 지도는 현재 출발 기준만 비교할 수 있어요.'});
  try{
   // Do not persist or pass the provider result to the activity log.
   const result=await fetchNaver({clientId:config.NAVER_MAPS_CLIENT_ID,clientSecret:config.NAVER_MAPS_CLIENT_SECRET,origin:{lat:values[0],lon:values[1]},destination:{lat:values[2],lon:values[3]}});
   return json(res,200,result);
  }catch(e){return json(res,e.message==='MISSING_NAVER_MAPS_CREDENTIALS'?503:502,{error:e.message==='MISSING_NAVER_MAPS_CREDENTIALS'?'네이버 지도 연결을 준비하고 있어요.':'네이버 지도 경로를 불러오지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/tmap-routes'){
  const values=['originLat','originLon','destinationLat','destinationLon'].map(x=>Number(url.searchParams.get(x)));
  if(values.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8)))return json(res,400,{error:'출발지와 목적지를 확인해 주세요.'});
  try{const departure=url.searchParams.get('departureTime')||null,result=await fetchTmap({apiKey:config.TMAP_APP_KEY,origin:{lat:values[0],lon:values[1]},destination:{lat:values[2],lon:values[3]},departureTime:departure,searchOption:Number(url.searchParams.get('searchOption')||0)});await recordActivity(req,'route','tmap',values,departure,result);return json(res,200,result)}catch(e){return json(res,502,{error:/^(TMAP|MISSING_TMAP)_/.test(e.message)?e.message:'티맵 경로를 조회하지 못했습니다.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/route-chat'){
  try{
   const b=await readBody(req),points=[b.originLat,b.originLon,b.destinationLat,b.destinationLon];
   if(typeof b.message!=='string'||!b.message.trim()||b.message.length>1000||points.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8)))return json(res,400,{error:'출발지·목적지와 질문을 확인해 주세요.'});
   const result=await chatRoute({apiKey:config.GEMINI_API_KEY,message:b.message.trim(),history:Array.isArray(b.history)?b.history.filter(x=>['user','model'].includes(x?.role)&&Array.isArray(x.parts)).slice(-10):[],options:b.options||{},search:args=>fetchRoutes({apiKey:config.KAKAO_REST_API_KEY,origin:{lat:points[0],lon:points[1]},destination:{lat:points[2],lon:points[3]},priority:args.priority,avoid:args.avoid,departureTime:args.departureTime||(/지금|즉시|현재 출발/.test(b.message)?null:b.options?.departureTime||null)})});
   return json(res,200,result);
  }catch(e){return json(res,502,{error:/^(GEMINI|KAKAO|MISSING)_/.test(e.message)?e.message:'ROUTE_CHAT_ERROR'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/routes'){
  const values=['originLat','originLon','destinationLat','destinationLon'].map(x=>Number(url.searchParams.get(x)));
  if(values.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8)))return json(res,400,{error:'출발지와 목적지를 확인해 주세요.'});
  try{const departure=url.searchParams.get('departureTime')||null,result=await fetchRoutes({apiKey:config.KAKAO_REST_API_KEY,origin:{lat:values[0],lon:values[1]},destination:{lat:values[2],lon:values[3]},departureTime:departure,priority:url.searchParams.get('priority')||'RECOMMEND'});await recordActivity(req,'route','kakao',values,departure,result);return json(res,200,result)}catch(e){return json(res,502,{error:/^KAKAO_/.test(e.message)?e.message:'경로를 조회하지 못했습니다.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/places'){
  const query=(url.searchParams.get('q')||'').trim();
  if(query.length<2||query.length>100)return json(res,400,{error:'검색어를 2~100자로 입력해 주세요.'});
  if(!config.KAKAO_REST_API_KEY?.trim())return json(res,503,{error:'카카오 검색 API 키 설정이 필요합니다.'});
  try{
   const fetchType=async type=>{const u=new URL(`https://dapi.kakao.com/v2/local/search/${type}.json`);u.search=new URLSearchParams({query,size:'10'}).toString();const response=await fetch(u,{headers:{Authorization:`KakaoAK ${config.KAKAO_REST_API_KEY}`},signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error(`KAKAO_HTTP_${response.status}`);return (await response.json()).documents||[]};
   const [addresses,places]=await Promise.all([fetchType('address'),fetchType('keyword')]);
   const results=[...addresses.map(x=>({name:x.address_name,address:x.road_address?.address_name||'',lat:Number(x.y),lon:Number(x.x)})),...places.map(x=>({name:x.place_name,address:x.road_address_name||x.address_name||'',lat:Number(x.y),lon:Number(x.x)}))].filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));
   return json(res,200,{results});
  }catch(e){return json(res,502,{error:/^KAKAO_HTTP_/.test(e.message)?e.message:'지역 검색에 실패했습니다.'})}
 }
 if(req.method==='POST'&&url.pathname==='/api/chat'){
  try{
   const b=await readBody(req),message=b.message,lat=Number(b.lat),lon=Number(b.lon),nx=Number(b.nx),ny=Number(b.ny);
   if(typeof message!=='string'||!message.trim()||message.length>1000)return json(res,400,{error:'질문을 확인해 주세요.'});
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<33||lat>39.8||lon<124||lon>132||!Number.isInteger(nx)||!Number.isInteger(ny))return json(res,400,{error:'먼저 지역을 선택해 주세요.'});
   const history=Array.isArray(b.history)?b.history.filter(x=>['user','model'].includes(x?.role)&&Array.isArray(x.parts)).slice(-10):[];
   const cities={서울:[37.5665,126.978,60,127],인천:[37.4563,126.7052,55,124],수원:[37.2636,127.0286,60,121],춘천:[37.8813,127.7298,73,134],대전:[36.3504,127.3845,67,100],전주:[35.8242,127.148,63,89],광주:[35.1595,126.8526,58,74],대구:[35.8714,128.6014,89,90],부산:[35.1796,129.0756,98,76],제주:[33.4996,126.5312,53,38]};
   const out=await chatWithWeather({apiKey:config.GEMINI_API_KEY,message:message.trim(),history,getForecast:async({location,dayOffset,hour})=>{
    const place=cities[location]||[lat,lon,nx,ny],kst=new Date(Date.now()+9*3600000),target=new Date(Date.UTC(kst.getUTCFullYear(),kst.getUTCMonth(),kst.getUTCDate()+dayOffset,hour-9));
    const [kma,ow,met]=await Promise.allSettled([fetchKma({serviceKey:config.KMA_SERVICE_KEY,grid:{nx:place[2],ny:place[3]}}),fetchOpenWeather({apiKey:config.OPENWEATHER_API_KEY,lat:place[0],lon:place[1]}),fetchMetNorway({lat:place[0],lon:place[1]})]);
    const pick=(r,name)=>r.status==='fulfilled'?{provider:name,forecasts:r.value.forecasts.filter(f=>Math.abs(Date.parse(f.validAt)-target.getTime())<=5400000).map(f=>({validAt:f.validAt,intervalMinutes:f.resolutionMinutes,precipitationProbabilityPercent:f.precipitationProbabilityPercent,temperatureC:f.temperatureC,precipitationAmountText:f.precipitationAmountText,commentary:f.commentary?.text||f.providerDescription}))}:{provider:name,error:'현재 조회할 수 없는 자료입니다.'};
    return {requestedLocation:location||'사용자가 선택한 지역',targetTime:target.toISOString(),providers:[pick(kma,'기상청'),pick(ow,'OpenWeather'),pick(met,'노르웨이 기상청')]};
   }});
   return json(res,200,out);
  }catch(e){const code=/^(MISSING_GEMINI_API_KEY|GEMINI_)/.test(e.message)?e.message:'CHAT_REQUEST_FAILED';return json(res,code==='CHAT_REQUEST_FAILED'?400:502,{error:code})}
 }
 if(req.method==='GET'&&url.pathname==='/api/weather'){
  const lat=Number(url.searchParams.get('lat')),lon=Number(url.searchParams.get('lon')),nx=Number(url.searchParams.get('nx')),ny=Number(url.searchParams.get('ny'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<33||lat>39.8||lon<124||lon>132||!Number.isInteger(nx)||!Number.isInteger(ny))return json(res,400,{error:'한국 내 지역과 기상청 격자 좌표를 확인해 주세요.'});
  const results=await Promise.allSettled([fetchKma({serviceKey:config.KMA_SERVICE_KEY,grid:{nx,ny}}),fetchOpenWeather({apiKey:config.OPENWEATHER_API_KEY,lat,lon}),fetchKmaCurrent({serviceKey:config.KMA_SERVICE_KEY,grid:{nx,ny}}),fetchOpenWeatherCurrent({apiKey:config.OPENWEATHER_API_KEY,lat,lon}),fetchMetNorway({lat,lon})]);
  const sources=results.slice(0,2).map((r,i)=>r.status==='fulfilled'?{ok:true,data:{...r.value,current:results[i+2].status==='fulfilled'?results[i+2].value:null}}:{ok:false,provider:i?'openweather':'kma',error:/^(KMA|OPENWEATHER)_/.test(r.reason?.message)?r.reason.message:'PROVIDER_ERROR'});
  const met=results[4];sources.push(met.status==='fulfilled'?{ok:true,data:met.value}:{ok:false,provider:'metnorway',error:'MET_NORWAY_UNAVAILABLE'});
  return json(res,200,{location:{lat,lon},sources});
 }
 if(req.method!=='GET'){return json(res,405,{error:'지원하지 않는 요청입니다.'})}
 const path=url.pathname==='/'?'/index.html':url.pathname;
 if(path.includes('..'))return json(res,404,{error:'페이지를 찾을 수 없습니다.'});
 try{const body=await readFile(join(root,'public',path));res.writeHead(200,{'content-type':mime[path.slice(path.lastIndexOf('.'))]||'application/octet-stream','x-content-type-options':'nosniff'});res.end(body)}catch{res.writeHead(404);res.end('Not found')}
}).listen(Number(config.PORT||3000),host,()=>{
 console.log(`Weather dashboard listening on ${host}:${config.PORT||3000}`);
 if(activityDb&&snapshotEnabled){
  const getJSON=async path=>{const headers=betaPassword?{authorization:'Basic '+Buffer.from('beta:'+betaPassword).toString('base64')}:{};const response=await fetch(`http://127.0.0.1:${config.PORT||3000}${path}`,{headers,signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('SNAPSHOT_SOURCE_UNAVAILABLE');return response.json()};
  const schedule=()=>{const delay=nextSnapshotDelay();const timer=setTimeout(async()=>{try{await runSnapshotJob({db:activityDb,collect:args=>collectDailyScores({...args,getJSON})})}catch{console.error('오전 종합 점수 작업을 완료하지 못했습니다.')}const next=setTimeout(schedule,5000);next.unref()},delay);timer.unref()};
  schedule();
 }
});
