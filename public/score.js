// 초기 사용성 검증을 위한 참고 점수입니다. 교통 혼잡도를 측정하지 않습니다.
export function weatherPoints({temperature,humidity,rain}){
 const parts=[];
 if(Number.isFinite(temperature)){const points=temperature>=18&&temperature<=24?25:temperature>=10&&temperature<=28?22:temperature>=3&&temperature<=32?18:12;parts.push({key:'기온',points,max:25})}
 if(Number.isFinite(humidity)){const points=humidity>=40&&humidity<=60?20:humidity>=30&&humidity<=70?18:14;parts.push({key:'습도',points,max:20})}
 if(Number.isFinite(rain)){const points=rain<=10?30:rain<=30?26:rain<=50?20:rain<=70?12:4;parts.push({key:'강수 확률',points,max:30})}
 const gained=parts.reduce((n,p)=>n+p.points,0),weight=parts.reduce((n,p)=>n+p.max,0);
 return {parts,gained,weight,score:weight>=55?Math.round(gained/weight*100):null};
}
export function trafficSpeedScore(speed){
 if(!Number.isFinite(speed)||speed<0)return null;
 return Math.min(100,Math.round(speed<=5?speed*10:50+(speed-5)*4/3));
}

// 한국어 제목의 어휘 규칙을 이용하는 참고 분류입니다. 형태소 분석기는 아닙니다.
const POSITIVE=['개선','회복','성장','증가','확대','돌파','호전','성공','수상','흑자','해결','완화','지원','안정','상승','합의','신기록'];
const NEGATIVE=['악화','급락','하락','위기','부진','적자','폭락','감소','추락','사망','부상','폭우','화재','사고','피해','우려','갈등','분쟁','실패','중단','논란','경고','위반','감염','침체','폭등'];
export function classifyHeadline(title){
 const normalized=String(title||'').normalize('NFKC').replace(/\s+/g,' ').trim();
 if(!normalized)return {label:'neutral',positive:[],negative:[]};
 const find=words=>words.filter(word=>{
  const index=normalized.indexOf(word);if(index<0)return false;
  if(word==='수상'&&/^수상(?:한|하|쩍)/.test(normalized.slice(index)))return false;
  // 부정된 표현은 극성을 추측하지 않고 해당 단서를 제외합니다.
  return !/^(?:\s|[이가은는을를도] ?)*(?:없|아니|않|못 |안 )/.test(normalized.slice(index+word.length,index+word.length+10));
 });
 const positive=find(POSITIVE),negative=find(NEGATIVE);
 return {label:positive.length&&negative.length?'mixed':positive.length?'positive':negative.length?'negative':'neutral',positive,negative};
}
export function newsSentimentScore(titles){
 const items=titles.map(classifyHeadline),positive=items.filter(x=>x.label==='positive').length,negative=items.filter(x=>x.label==='negative').length,mixed=items.filter(x=>x.label==='mixed').length,neutral=items.length-positive-negative-mixed,classified=positive+negative;
 // 명확한 긍정 또는 부정 표현이 없는 경우 점수를 만들지 않습니다.
 const score=classified?Math.round(50+30*(positive-negative)/classified):null;
 return {score,items,positive,negative,mixed,neutral};
}
