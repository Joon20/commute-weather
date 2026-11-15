// Use the same headline classifications that determine the world score.
export function groupWorldNews(items,classifications){
 const groups={positive:[],negative:[],neutral:[]};
 items.forEach((item,index)=>{
  const label=classifications[index]?.label;
  groups[label==='positive'||label==='negative'?label:'neutral'].push(item);
 });
 return groups;
}
