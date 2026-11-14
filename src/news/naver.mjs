export async function searchNaverNews({clientId,clientSecret,query,start=1,fetchImpl=fetch}){
 if(!clientId?.trim()||!clientSecret?.trim())throw Error('NAVER_NEWS_NOT_CONFIGURED');
 const q=typeof query==='string'?query.trim():'';
 if(!q||q.length>100||!Number.isInteger(start)||start<1||start>1000)throw Error('NAVER_NEWS_INVALID_REQUEST');
 const url=new URL('https://openapi.naver.com/v1/search/news.json');
 url.search=new URLSearchParams({query:q,display:'10',start:String(start),sort:'date'});
 let response;try{response=await fetchImpl(url,{headers:{'X-Naver-Client-Id':clientId,'X-Naver-Client-Secret':clientSecret},signal:AbortSignal.timeout(10000)})}catch{throw Error('NAVER_NEWS_NETWORK_ERROR')}
 if(!response.ok)throw Error('NAVER_NEWS_UPSTREAM_ERROR');
 const data=await response.json();if(!Array.isArray(data.items))throw Error('NAVER_NEWS_INVALID_RESPONSE');
 return {total:Number.isFinite(data.total)?data.total:0,start,items:data.items.map(x=>({title:typeof x.title==='string'?x.title:'',link:typeof x.link==='string'?x.link:'',originallink:typeof x.originallink==='string'?x.originallink:'',pubDate:typeof x.pubDate==='string'?x.pubDate:''}))};
}
