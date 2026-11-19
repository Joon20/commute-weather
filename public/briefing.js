const koreanDay=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
const koreanTime=value=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit'}).format(new Date(value));
const validProbability=value=>Number.isFinite(value)&&value>=0&&value<=100;

// 기온만을 기준으로 한 참고용 추천입니다. 체감과 개인차는 반영하지 않습니다.
export function outerwearAdvice(temperature){
 if(!Number.isFinite(temperature))return null;
 if(temperature<=4)return '두꺼운 패딩이나 따뜻한 겨울 외투를 추천해요.';
 if(temperature<=9)return '패딩이나 두께감 있는 코트를 추천해요.';
 if(temperature<=12)return '경량 패딩이나 코트를 추천해요.';
 if(temperature<=16)return '재킷이나 얇은 코트를 추천해요.';
 if(temperature<=20)return '가벼운 재킷이나 카디건을 챙겨보세요.';
 if(temperature<=23)return '얇은 겉옷을 챙기면 아침저녁에 좋아요.';
 return '두꺼운 외투보다는 가벼운 옷차림이 좋아요.';
}

// 제공처별 오늘 남은 예보를 각각 확인합니다. 예보 대상 시각이 다른 최대치는 같은 시각의 비교가 아닙니다.
export function weatherBrief(sources,temperature,now=new Date()){
 const timestamp=now.getTime(),today=koreanDay(timestamp);
 const reports=sources.map(source=>{
  const future=(source.forecasts||[]).filter(f=>{const t=Date.parse(f.validAt);return Number.isFinite(t)&&t>=timestamp&&koreanDay(t)===today});
  const withProbability=future.filter(f=>validProbability(f.precipitationProbabilityPercent));
  const peak=withProbability.reduce((a,b)=>!a||b.precipitationProbabilityPercent>a.precipitationProbabilityPercent?b:a,null);
  const precip=future.some(f=>['1','2','3','4'].includes(String(f.precipitationType||'0'))||f.precipitationAmountMm>0||/비|눈|rain|snow/i.test(f.providerDescription||'')||/^1[03]/.test(f.iconCode||''));
  const snow=future.some(f=>['2','3'].includes(String(f.precipitationType||'0'))||/눈|snow/i.test(f.providerDescription||'')||/^13/.test(f.iconCode||''));
  return {name:source.providerName?.replace(/\bOpenWeather(?:Map)?\b/gi,'오픈웨더'),peak,precip,snow,hasForecast:future.length>0};
 }).filter(x=>x.hasForecast);
 const beginning=Number.isFinite(temperature)?`현재 확인한 기온은 ${Math.round(temperature)}°C예요.`:'기온 정보는 아직 확인하지 못했어요.';
 const parts=reports.filter(x=>x.peak).map(x=>`${x.name}${x.name==='오픈웨더'?'는':'은'} 오늘 남은 시간에 최대 ${x.peak.precipitationProbabilityPercent}%(${koreanTime(x.peak.validAt)} 예보)`);
 const conditions=parts.length?`${parts.join(', ')}로 예보해요. 최대 확률의 대상 시각은 제공처마다 다를 수 있어요.`:'오늘 남은 시간의 강수확률은 확인하지 못했어요.';
 const atRisk=reports.some(x=>x.precip||(x.peak&&x.peak.precipitationProbabilityPercent>=30));
 const additionalRain=reports.filter(x=>x.precip&&!x.peak).map(x=>`${x.name}에서도 강수가 예보되어 있어요.`).join(' ');
 const advice=reports.some(x=>x.snow)?'눈 예보가 있으니, 나가기 전 우산을 챙겨두면 좋겠어요.':atRisk?'강수 가능성이 있어 나가기 전 우산을 챙겨두면 좋겠어요.':parts.length?'확인된 강수 가능성은 높지 않지만, 외출 전에는 최신 예보를 한 번 더 살펴봐 주세요.':'우산이 필요할지 판단하기 어려워요. 외출 전에 날씨를 다시 확인해 주세요.';
 const coverage=reports.length<2?' 현재 확인된 제공처의 자료만 반영했어요.':'';
 const clothing=outerwearAdvice(temperature);
 return `${beginning} ${conditions} ${additionalRain} ${advice}${coverage}${clothing?` 기온을 기준으로 ${clothing} 체감은 바람과 개인에 따라 달라질 수 있어요.`:''}`;
}

// 오늘 남은 예보에서 강수 가능성이 더 큰 쪽을 기준으로 간결하게 안내합니다.
export function weatherStatus(sources,now=new Date()){
 const available=(Array.isArray(sources)?sources:[]).filter(x=>x?.ok&&x.data).map(x=>x.data);
 if(!available.length)return null;
 const primary=available.find(x=>x.provider==='kma')||available[0];
 const validToday=available.flatMap(source=>(source.forecasts||[]).filter(f=>{const t=Date.parse(f.validAt);return Number.isFinite(t)&&t>=now.getTime()&&koreanDay(t)===koreanDay(now)}));
 const current=primary.current?.temperatureC,forecast=(primary.forecasts||[]).find(f=>Date.parse(f.validAt)>=now.getTime())?.temperatureC;
 const temp=Number.isFinite(current)?`현재 ${Math.round(current)}°`:Number.isFinite(forecast)?`예보 ${Math.round(forecast)}°`:'기온 미확인';
 const probabilities=validToday.map(f=>f.precipitationProbabilityPercent).filter(validProbability),peak=probabilities.length?Math.max(...probabilities):null;
 const precip=validToday.some(f=>['1','2','3','4'].includes(String(f.precipitationType||'0'))||f.precipitationAmountMm>0||/비|눈|rain|snow/i.test(f.providerDescription||'')||/^1[03]/.test(f.iconCode||''));
 const rain=peak===null?'강수 미확인':`강수 최대 ${Math.round(peak)}%`;
 const umbrella=precip||peak>=30?'우산 챙겨요':peak===null?'우산 확인해요':'우산 걱정 적어요';
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'numeric',hourCycle:'h23'}).format(now));
 return {title:hour>=5&&hour<12?'오늘 아침 날씨':'지금 날씨',text:`${temp} · ${rain} · ${umbrella}`};
}

export function routeBrief(routes,origin,destination){
 if(!routes.length)return '교통 탭에서 출발지와 목적지를 설정하면 경로를 비교해 드릴게요.';
 const sorted=[...routes].sort((a,b)=>a.route.durationSeconds-b.route.durationSeconds),best=sorted[0];
 const start=origin?.name||'출발지',end=destination?.name||'목적지';
 if(sorted.length===1)return `${start}에서 ${end}까지 ${best.name}은 현재 약 ${best.route.durationMinutes}분으로 예상해요. 다른 내비는 응답을 받지 못해 어느 쪽이 빠른지는 비교하지 못했어요. 교통 상황이 달라질 수 있으니 출발 전에 한 번 더 확인해 주세요.`;
 const options=sorted.map(x=>`${x.name} 약 ${x.route.durationMinutes}분`).join(', '),seconds=sorted[1].route.durationSeconds-best.route.durationSeconds,difference=Math.round(seconds/60);
 const recommendation=seconds===0?`${best.name}·${sorted[1].name}의 예상 시간이 같아요.`:difference<1?`${best.name}의 예상 시간이 조금 더 짧아요.`:`${best.name}${best.name==='티맵'?'이':'가'} 약 ${difference}분 더 빨라요.`;
 return `${start}에서 ${end}까지 현재 ${options}이에요. ${recommendation} 예상 시간은 조회 시점과 교통 상황에 따라 달라질 수 있으니, 출발 전에 다시 확인해 주세요.`;
}

// The greeting and paragraph layout are shared by the fallback and AI versions.
export function formatDailyBrief({name='',weather='',traffic='',news='',fortune='',encouragement='',narrative=''}){
 const clean=value=>String(value||'').replace(/\bOpenWeather(?:Map)?\b/gi,'오픈웨더').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();
 const safeName=String(name||'').trim();
 const greeting=safeName?`안녕하세요. ${safeName}님, 오늘의 브리프를 전해드릴게요.`:'안녕하세요. 오늘의 브리프를 전해드릴게요.';
 const paragraphs=[greeting];
 if(narrative){
  const text=clean(narrative),existing=text.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const sentences=text.replace(/\s*\n\s*/g,' ').split(/(?<=[.!?。！？])\s+/).filter(Boolean);
  const groups=existing.length>1?existing:Array.from({length:Math.ceil(sentences.length/2)},(_,i)=>sentences.slice(i*2,i*2+2).join(' '));
  groups.forEach((paragraph,i)=>paragraphs.push((i===0?'🌤️ ':'')+paragraph));
 }else{
  if(weather)paragraphs.push('🌤️ '+clean(weather));
  if(traffic)paragraphs.push('🚙 '+clean(traffic));
  if(news)paragraphs.push(clean(news));
 }
 if(fortune)paragraphs.push(clean(fortune));
 if(encouragement)paragraphs.push('✨ '+clean(encouragement));
 return paragraphs.join('\n\n');
}
