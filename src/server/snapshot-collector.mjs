import { weatherPoints, trafficSpeedScore, newsSentimentScore } from '../../public/score.js';
import { weatherScoreInputs } from '../../public/weather-score-inputs.js';

function grid(lat,lon){const r=Math.PI/180,re=6371.00877/5,s1=30*r,s2=60*r,ol=126*r,ot=38*r,sn=Math.log(Math.cos(s1)/Math.cos(s2))/Math.log(Math.tan(Math.PI/4+s2/2)/Math.tan(Math.PI/4+s1/2)),sf=Math.pow(Math.tan(Math.PI/4+s1/2),sn)*Math.cos(s1)/sn,ro=re*sf/Math.pow(Math.tan(Math.PI/4+ot/2),sn),ra=re*sf/Math.pow(Math.tan(Math.PI/4+lat*r/2),sn);let theta=lon*r-ol;if(theta>Math.PI)theta-=2*Math.PI;if(theta< -Math.PI)theta+=2*Math.PI;theta*=sn;return {nx:Math.floor(ra*Math.sin(theta)+43.5),ny:Math.floor(ro-ra*Math.cos(theta)+136.5)}}
const isLat=n=>Number.isFinite(n)&&n>=-90&&n<=90;
const isLon=n=>Number.isFinite(n)&&n>=-180&&n<=180;

// News titles use HTML markup. Strip tags before decoding, just as textContent does.
// Naver supplies HTML entities; numeric and common named entities are decoded.
function headlineText(value){
 const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',hellip:'…',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',middot:'·',mdash:'—',ndash:'–'};
 return String(value||'').replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi,(whole,key)=>{
  if(key[0]!=='#')return named[key]??whole;
  const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):parseInt(key.slice(1),10);
  return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'\ufffd';
 }).trim();
}

async function weatherScore(settings,now,getJSON){
 const [lat,lon]=isLat(settings.weather_lat)&&isLon(settings.weather_lon)?[settings.weather_lat,settings.weather_lon]:[settings.origin_lat,settings.origin_lon];
 if(!isLat(lat)||!isLon(lon))return null;
 const query=new URLSearchParams({lat,lon,...grid(lat,lon)}),response=await getJSON('/api/weather?'+query);
 const sources=(response.sources||[]).filter(x=>x.ok&&x.data?.forecasts?.length).map(x=>({...x.data,forecast:x.data.forecasts.find(f=>Date.parse(f.validAt)>=now.getTime())||null})).filter(x=>x.forecast);
 if(!sources.length)return null;
 const primary=sources.find(x=>x.provider==='kma')||sources[0],target=Date.parse(primary.forecast.validAt);
 const comparable=sources.filter(x=>Math.abs(Date.parse(x.forecast.validAt)-target)<=90*60000);
 const temperature=Number.isFinite(primary.current?.temperatureC)?primary.current.temperatureC:primary.forecast.temperatureC;
 return weatherPoints({temperature,humidity:primary.forecast.humidityPercent,...weatherScoreInputs(comparable.map(x=>x.forecast))}).score;
}
async function trafficScore(settings,getJSON){
 const {origin_lat:originLat,origin_lon:originLon,destination_lat:destinationLat,destination_lon:destinationLon}=settings;
 if(!isLat(originLat)||!isLon(originLon)||!isLat(destinationLat)||!isLon(destinationLon)||(originLat===destinationLat&&originLon===destinationLon))return null;
 const query=new URLSearchParams({originLat,originLon,destinationLat,destinationLon});
 const results=await Promise.allSettled(['/api/tmap-routes?','/api/routes?','/api/naver-routes?'].map(path=>getJSON(path+query)));
 const routes=results.filter(x=>x.status==='fulfilled').map(x=>x.value?.routes?.[0]).filter(x=>x&&Number.isFinite(x.durationSeconds)&&x.durationSeconds>0&&Number.isFinite(x.distanceMeters)&&x.distanceMeters>=0).sort((a,b)=>a.durationSeconds-b.durationSeconds);
 return routes.length?trafficSpeedScore(routes[0].distanceMeters/routes[0].durationSeconds*3.6):null;
}
async function worldScore(now,getJSON){
 const results=await Promise.allSettled([1,11,21,31,41,51].map(start=>getJSON('/api/news?'+new URLSearchParams({q:'뉴스',start:String(start)}))));
 const seen=new Set(),items=[];
 for(const result of results){if(result.status!=='fulfilled')continue;for(const item of result.value?.items||[]){
  const title=headlineText(item.title),key=title.replace(/[^가-힣a-zA-Z0-9]/g,'').toLowerCase(),published=Date.parse(item.pubDate);
  if(!key||seen.has(key)||!Number.isFinite(published)||published>now.getTime()+300000||published<now.getTime()-86400000)continue;
  seen.add(key);items.push(title);if(items.length===50)break;
 }if(items.length===50)break;}
 return items.length?newsSentimentScore(items).score:null;
}
export async function collectDailyScores({settings={},now=new Date(),getJSON}){
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new TypeError('now must be a valid Date');
 if(typeof getJSON!=='function')throw new TypeError('getJSON must be a function');
 const results=await Promise.allSettled([weatherScore(settings,now,getJSON),trafficScore(settings,getJSON),worldScore(now,getJSON)]);
 const [weather,traffic,world]=results.map(result=>result.status==='fulfilled'&&Number.isFinite(result.value)?result.value:null);
 const values=[weather,traffic,world].filter(Number.isFinite);
 return {weather,traffic,world,total:values.length>=2?Math.round(values.reduce((sum,n)=>sum+n,0)/values.length):null};
}
