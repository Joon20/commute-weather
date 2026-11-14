// Percent difference from the average, not a percentile ranking.
export function scoreComparison(score,average){
 if(!Number.isFinite(score)||!Number.isFinite(average))return '';
 if(average===0)return score===0?'오늘 평균과 같아요':'오늘 평균보다 높아요';
 const difference=Math.round((score-average)/average*100);
 if(difference===0)return '오늘 평균과 비슷해요';
 return `오늘 평균보다 ${Math.abs(difference)}% ${difference>0?'높아요':'낮아요'}`;
}
