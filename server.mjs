import { createServer } from 'node:http';
import {validBetaAuthorization,createBetaLimits} from './src/server/beta-access.mjs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fetchKma, fetchKmaCurrent } from './src/weather/kma.mjs';
import { fetchOpenWeather, fetchOpenWeatherCurrent } from './src/weather/openweather.mjs';
import { chatWithWeather } from './src/chat/gemini.mjs';
import { fetchRoutes } from './src/routes/kakao.mjs';
import { fetchTmap } from './src/routes/tmap.mjs';
import { chatRoute } from './src/chat/route-gemini.mjs';
import { chatFortune } from './src/chat/fortune.mjs';
import { searchNaverNews } from './src/news/naver.mjs';
const root=dirname(fileURLToPath(import.meta.url));
let localEnv='';
try{localEnv=await readFile(join(root,'.env.local'),'utf8')}catch(error){if(error.code!=='ENOENT')throw error}
const localConfig=Object.fromEntries(localEnv.split(/\r?\n/).filter(s=>s&&!s.startsWith('#')&&s.includes('=')).map(s=>{const i=s.indexOf('=');return[s.slice(0,i),s.slice(i+1)]}));
const config={...localConfig,...process.env};
const host=config.HOST||'127.0.0.1';
const publicBeta=config.PUBLIC_BETA==='true';
const betaPassword=publicBeta?'':(config.BETA_PASSWORD||'');
const externalHost=host!=='127.0.0.1'&&host!=='localhost';
if(externalHost&&!publicBeta&&betaPassword.length<16)throw Error('외부 접속 시 BETA_PASSWORD를 16자 이상으로 설정해야 합니다.');
const betaLimit=createBetaLimits();
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
const json=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data))};
async function readBody(req){let raw='';for await(const c of req){raw+=c;if(raw.length>12000)throw Error('BODY_TOO_LARGE')}return JSON.parse(raw||'{}')}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(betaPassword&&!validBetaAuthorization(req.headers.authorization,betaPassword)){if(!betaLimit('auth',100,60000)){res.writeHead(429,{'content-type':'text/plain; charset=utf-8','retry-after':'60'});return res.end('잠시 후 다시 시도해 주세요.')}res.writeHead(401,{'www-authenticate':'Basic realm="Private beta", charset="UTF-8"','cache-control':'no-store'});return res.end('Beta access required')}
 if(externalHost&&req.method==='POST'){const origin=req.headers.origin;if(origin){let parsed;try{parsed=new URL(origin)}catch{return json(res,403,{error:'허용되지 않은 요청입니다.'})}if(parsed.host!==req.headers.host)return json(res,403,{error:'허용되지 않은 요청입니다.'})}}
 if(externalHost&&url.pathname.startsWith('/api/')){const chat=['/api/chat','/api/route-chat','/api/fortune-chat'].includes(url.pathname);if(!betaLimit(chat?'chat':'api',chat?120:3000,3600000))return json(res,429,{error:'베타 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.'})}

 if(req.method==='POST'&&url.pathname==='/api/fortune-chat'){
  try{const b=await readBody(req);if(typeof b.message!=='string'||!b.message.trim()||b.message.length>1000||!b.profile||typeof b.profile!=='object'||Array.isArray(b.profile))return json(res,400,{error:'프로필과 질문을 확인해 주세요.'});
   const profile={};for(const key of ['name','birth','calendar','time','place','gender','mbti','traits']){const value=b.profile[key];if(typeof value==='string')profile[key]=value.slice(0,key==='traits'?500:100)}
   if(!/^\d{4}-\d{2}-\d{2}$/.test(profile.birth||''))return json(res,400,{error:'My에서 생년월일을 저장해 주세요.'});
   const result=await chatFortune({apiKey:config.GEMINI_API_KEY,message:b.message.trim(),profile,history:Array.isArray(b.history)?b.history:[]});return json(res,200,result);
  }catch(e){const msg=e.message||'';if(msg.startsWith('생년월일')||msg.startsWith('양력')||msg.startsWith('태어난'))return json(res,400,{error:msg});return json(res,502,{error:/^(MISSING_GEMINI_API_KEY|GEMINI_)/.test(msg)?msg:'운세를 불러오지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/news'){
  const query=(url.searchParams.get('q')||'').trim(),start=Number(url.searchParams.get('start')||1);
  if(!query||query.length>100||!Number.isInteger(start)||start<1||start>1000)return json(res,400,{error:'검색어와 검색 범위를 확인해 주세요.'});
  try{return json(res,200,await searchNaverNews({clientId:config.NAVER_CLIENT_ID,clientSecret:config.NAVER_CLIENT_SECRET,query,start}))}catch(e){return json(res,e.message==='NAVER_NEWS_NOT_CONFIGURED'?503:502,{error:e.message==='NAVER_NEWS_NOT_CONFIGURED'?'네이버 뉴스 API 연결이 필요해요.':'뉴스 검색을 불러오지 못했어요.'})}
 }
 if(req.method==='GET'&&url.pathname==='/api/tmap-routes'){
  const values=['originLat','originLon','destinationLat','destinationLon'].map(x=>Number(url.searchParams.get(x)));
  if(values.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8)))return json(res,400,{error:'출발지와 목적지를 확인해 주세요.'});
  try{return json(res,200,await fetchTmap({apiKey:config.TMAP_APP_KEY,origin:{lat:values[0],lon:values[1]},destination:{lat:values[2],lon:values[3]},departureTime:url.searchParams.get('departureTime')||null,searchOption:Number(url.searchParams.get('searchOption')||0)}))}catch(e){return json(res,502,{error:/^(TMAP|MISSING_TMAP)_/.test(e.message)?e.message:'티맵 경로를 조회하지 못했습니다.'})}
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
  try{return json(res,200,await fetchRoutes({apiKey:config.KAKAO_REST_API_KEY,origin:{lat:values[0],lon:values[1]},destination:{lat:values[2],lon:values[3]},departureTime:url.searchParams.get('departureTime')||null,priority:url.searchParams.get('priority')||'RECOMMEND'}))}catch(e){return json(res,502,{error:/^KAKAO_/.test(e.message)?e.message:'경로를 조회하지 못했습니다.'})}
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
    const place=cities[location]||[lat,lon,nx,ny],target=new Date();target.setHours(0,0,0,0);target.setDate(target.getDate()+dayOffset);target.setHours(hour);
    const [kma,ow]=await Promise.allSettled([fetchKma({serviceKey:config.KMA_SERVICE_KEY,grid:{nx:place[2],ny:place[3]}}),fetchOpenWeather({apiKey:config.OPENWEATHER_API_KEY,lat:place[0],lon:place[1]})]);
    const pick=(r,name)=>r.status==='fulfilled'?{provider:name,forecasts:r.value.forecasts.filter(f=>Math.abs(Date.parse(f.validAt)-target.getTime())<=5400000).map(f=>({validAt:f.validAt,intervalMinutes:f.resolutionMinutes,precipitationProbabilityPercent:f.precipitationProbabilityPercent,temperatureC:f.temperatureC,precipitationAmountText:f.precipitationAmountText,commentary:f.commentary?.text||f.providerDescription}))}:{provider:name,error:'현재 조회할 수 없는 자료입니다.'};
    return {requestedLocation:location||'사용자가 선택한 지역',targetTime:target.toISOString(),providers:[pick(kma,'기상청'),pick(ow,'OpenWeather')]};
   }});
   return json(res,200,out);
  }catch(e){const code=/^(MISSING_GEMINI_API_KEY|GEMINI_)/.test(e.message)?e.message:'CHAT_REQUEST_FAILED';return json(res,code==='CHAT_REQUEST_FAILED'?400:502,{error:code})}
 }
 if(req.method==='GET'&&url.pathname==='/api/weather'){
  const lat=Number(url.searchParams.get('lat')),lon=Number(url.searchParams.get('lon')),nx=Number(url.searchParams.get('nx')),ny=Number(url.searchParams.get('ny'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<33||lat>39.8||lon<124||lon>132||!Number.isInteger(nx)||!Number.isInteger(ny))return json(res,400,{error:'한국 내 지역과 기상청 격자 좌표를 확인해 주세요.'});
  const results=await Promise.allSettled([fetchKma({serviceKey:config.KMA_SERVICE_KEY,grid:{nx,ny}}),fetchOpenWeather({apiKey:config.OPENWEATHER_API_KEY,lat,lon}),fetchKmaCurrent({serviceKey:config.KMA_SERVICE_KEY,grid:{nx,ny}}),fetchOpenWeatherCurrent({apiKey:config.OPENWEATHER_API_KEY,lat,lon})]);
  return json(res,200,{location:{lat,lon},sources:results.slice(0,2).map((r,i)=>r.status==='fulfilled'?{ok:true,data:{...r.value,current:results[i+2].status==='fulfilled'?results[i+2].value:null}}:{ok:false,provider:i?'openweather':'kma',error:/^(KMA|OPENWEATHER)_/.test(r.reason?.message)?r.reason.message:'PROVIDER_ERROR'})});
 }
 if(req.method!=='GET'){return json(res,405,{error:'지원하지 않는 요청입니다.'})}
 const path=url.pathname==='/'?'/index.html':url.pathname;
 if(path.includes('..'))return json(res,404,{error:'페이지를 찾을 수 없습니다.'});
 try{const body=await readFile(join(root,'public',path));res.writeHead(200,{'content-type':mime[path.slice(path.lastIndexOf('.'))]||'application/octet-stream','x-content-type-options':'nosniff'});res.end(body)}catch{res.writeHead(404);res.end('Not found')}
}).listen(Number(config.PORT||3000),host,()=>console.log(`Weather dashboard listening on ${host}:${config.PORT||3000}`));
