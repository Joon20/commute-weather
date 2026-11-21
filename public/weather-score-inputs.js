// Call with forecasts already aligned to the same approximate time window.
export function weatherScoreInputs(forecasts){
 const probabilities=forecasts.map(f=>f.precipitationProbabilityPercent).filter(n=>Number.isFinite(n)&&n>=0&&n<=100);
 const winds=forecasts.map(f=>f.windSpeedMps??f.windSpeed).filter(n=>Number.isFinite(n)&&n>=0);
 let precipitation=null;
 for(const f of forecasts){
  const type=String(f.precipitationType??''),symbol=String(f.symbolCode??'').toLowerCase(),icon=String(f.iconCode??'');
  const snow=['2','3','6','7'].includes(type)||/snow|sleet/.test(symbol)||/^13[dn]$/.test(icon);
  const rain=['1','4','5'].includes(type)||/rain/.test(symbol)||/^(09|10|11)[dn]$/.test(icon)||Number.isFinite(f.precipitationAmountMm)&&f.precipitationAmountMm>0;
  if(snow)precipitation='snow';else if(rain&&precipitation!=='snow')precipitation='rain';
 }
 return {rain:probabilities.length?Math.max(...probabilities):null,wind:winds.length?Math.max(...winds):null,precipitation};
}
