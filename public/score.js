// 초기 사용성 검증을 위한 참고 점수입니다. 교통 혼잡도를 측정하지 않습니다.
export function weatherPoints({temperature,humidity,rain,wind,precipitation}){
 const parts=[];
 if(Number.isFinite(temperature)){const distance=Math.max(0,10-temperature,temperature-20);parts.push({key:'기온',points:Math.max(0,Math.round(35-distance*1.5)),max:35})}
 if(Number.isFinite(humidity)&&humidity>=0&&humidity<=100){const distance=Math.max(0,40-humidity,humidity-60);parts.push({key:'습도',points:Math.max(0,Math.round(10-distance*.2)),max:10})}
 if((Number.isFinite(rain)&&rain>=0&&rain<=100)||precipitation==='rain'||precipitation==='snow'){
  let points=Number.isFinite(rain)&&rain>=0&&rain<=100?35*(1-rain/100):35;
  if(precipitation==='rain')points=Math.min(points,14);
  if(precipitation==='snow')points=Math.min(points,7);
  parts.push({key:'강수',points:Math.round(points),max:35});
 }
 if(Number.isFinite(wind)&&wind>=0)parts.push({key:'바람',points:Math.max(0,Math.round(20-Math.max(0,wind-3)*2.5)),max:20});
 const gained=parts.reduce((n,p)=>n+p.points,0),weight=parts.reduce((n,p)=>n+p.max,0);
 const rawScore=weight>=55?Math.round(gained/weight*100):null;
 const cap=precipitation==='snow'?54:precipitation==='rain'?59:null;
 const score=rawScore===null?null:cap===null?rawScore:Math.min(rawScore,cap);
 return {parts,gained,weight,rawScore,cap,score};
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
