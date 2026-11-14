// Publish a daily aggregate only when enough distinct users contributed a score.
export function publicScoreAverage({count,average},date){
 if(count<10||!Number.isFinite(average))return {available:false,date};
 return {available:true,date,average:Math.round(average)};
}
