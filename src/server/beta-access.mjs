import {createHash,timingSafeEqual} from 'node:crypto';
const digest=value=>createHash('sha256').update(value).digest();
export function validBetaAuthorization(header,password){
 if(!password||typeof header!=='string'||!header.startsWith('Basic '))return false;
 let credentials;try{credentials=Buffer.from(header.slice(6),'base64').toString('utf8')}catch{return false}
 const separator=credentials.indexOf(':');if(separator<0)return false;
 const username=credentials.slice(0,separator),supplied=credentials.slice(separator+1);
 return timingSafeEqual(digest(username),digest('beta'))&&timingSafeEqual(digest(supplied),digest(password));
}
export function createBetaLimits({now=()=>Date.now()}={}){
 const buckets=new Map();return (kind,limit,windowMs)=>{const time=now(),entry=buckets.get(kind);if(!entry||time>=entry.reset){buckets.set(kind,{count:1,reset:time+windowMs});return true}entry.count++;return entry.count<=limit};
}
