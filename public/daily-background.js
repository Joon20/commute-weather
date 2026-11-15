// The same colour stops drive both the animated daily background and sharing.
const palette=[
 {at:0,colors:['#101a32','#254677','#4e2b69','#145076']},
 {at:39,colors:['#201b39','#344781','#593477','#245375']},
 {at:40,colors:['#261e40','#3f4a88','#71388f','#704170']},
 {at:50,colors:['#614c75','#aa7cba','#64459a','#bb779c']},
 {at:54,colors:['#7e6689','#b894c5','#886aab','#cd8cae']},
 {at:59,colors:['#b5a0c0','#ebc0d6','#bda8df','#f0c6da']},
 {at:60,colors:['#d2b5cc','#efb8cc','#b9ade9','#f9d7bd']},
 {at:74,colors:['#edc4d6','#f9bac9','#cbb1e7','#fbd9ba']},
 {at:75,colors:['#efc2c5','#ffb893','#ee8fb2','#ffd996']},
 {at:89,colors:['#f4beaa','#ffc08a','#ee92ae','#ffe199']},
 {at:90,colors:['#f7dba4','#ffe486','#f3aa86','#fff1ad']},
 {at:100,colors:['#ffe6ab','#ffe679','#f7a886','#fff3ae']}
];
const blend=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function dailyBackground(score){
 const n=Math.max(0,Math.min(100,Number.isFinite(score)?score:60));
 let index=palette.findIndex(p=>p.at>=n);if(index<0)index=palette.length-1;
 const hi=palette[index],lo=palette[Math.max(0,index-1)],t=hi.at===lo.at?0:(n-lo.at)/(hi.at-lo.at);
 return {colors:hi.colors.map((color,i)=>blend(lo.colors[i],color,t)),dark:n<56,sunny:n>=75};
}
// Recreate the current animated colour fields in the exported still image.
export function paintDailyBackground(ctx,width,height,{base,orbs,sunny}){
 ctx.fillStyle=base;ctx.fillRect(0,0,width,height);
 for(const orb of orbs){
  if(!orb.width||!orb.height||!orb.color)continue;
  ctx.save();ctx.globalAlpha=orb.opacity;ctx.translate(orb.x*width,orb.y*height);ctx.scale(orb.width*width*.68,orb.height*height*.68);
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,orb.color);glow.addColorStop(.46,orb.color);glow.addColorStop(1,'transparent');ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 if(sunny){const light=ctx.createRadialGradient(width*.5,0,0,width*.5,0,height*.55);light.addColorStop(0,'rgba(255,235,174,.28)');light.addColorStop(1,'rgba(255,235,174,0)');ctx.fillStyle=light;ctx.fillRect(0,0,width,height)}
}

// A lighter, gentle version of the score palette keeps shared images clear.
export function paintShareBackground(ctx,width,height,score){
 const {colors,dark}=dailyBackground(score),mix=dark?.78:.46;
 const background=ctx.createLinearGradient(0,0,width,height);
 background.addColorStop(0,blend(colors[1],'#fffafa',mix));
 background.addColorStop(1,blend(colors[2],'#fffafa',mix));
 ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
}

// Preview controls are restricted to loopback development pages.
export function isLocalPreviewOrigin(hostname,protocol){return ['localhost','127.0.0.1','[::1]','::1'].includes(hostname)&&['http:','https:'].includes(protocol)}
