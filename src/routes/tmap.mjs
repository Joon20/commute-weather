const ENDPOINT='https://apis.openapi.sk.com/tmap/routes?version=1';
export function normalizeTmap(payload, fetchedAt=new Date().toISOString()) {
  if (!Array.isArray(payload?.features)) throw new Error('TMAP_INVALID_RESPONSE');
  const summary=payload.features.find(f=>Number.isFinite(f?.properties?.totalTime)&&Number.isFinite(f?.properties?.totalDistance))?.properties;
  if (!summary) throw new Error('TMAP_NO_ROUTE');
  const points=payload.features.filter(f=>f?.geometry?.type==='Point');
  const validName=name=>typeof name==='string'&&name.trim()&&!['일반도로','교차로'].includes(name.trim());
  const distances=new Map(),encountered=[];let lastRoad=null;
  for(const feature of payload.features){const props=feature?.properties||{};if(feature?.geometry?.type==='Point'&&validName(props.nextRoadName)){lastRoad=props.nextRoadName.trim();encountered.push(lastRoad)}else if(feature?.geometry?.type==='LineString'){const name=validName(props.name)?props.name.trim():lastRoad;if(name){encountered.push(name);if(Number.isFinite(props.distance)&&props.distance>0)distances.set(name,(distances.get(name)||0)+props.distance)}}}
  const roadOrder=[...new Set(encountered)];
  const selected=distances.size?new Set([...distances].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([name])=>name)):new Set(roadOrder.filter((_,i)=>i===0||i===roadOrder.length-1||(roadOrder.length>3&&(i===Math.floor((roadOrder.length-1)/3)||i===Math.floor(2*(roadOrder.length-1)/3)))));
  const majorRoads=roadOrder.filter(name=>selected.has(name)).slice(0,4);
  const directions=[...new Set(points.map(f=>f.properties?.description).filter(text=>typeof text==='string'&&text.includes('방면')))].slice(0,6);
  return {provider:'tmap',providerName:'티맵',fetchedAt,departureBasis:'current',routes:[{id:'tmap-0',durationSeconds:summary.totalTime,durationMinutes:Math.ceil(summary.totalTime/60),distanceMeters:summary.totalDistance,tollKrw:Number.isFinite(summary.totalFare)?summary.totalFare:null,majorRoads,directions}]};
}
export async function fetchTmap({apiKey,origin,destination,departureTime=null,searchOption=0,fetchImpl=fetch}) {
  if(!apiKey?.trim()) throw new Error('MISSING_TMAP_APP_KEY');
  const points=[origin?.lat,origin?.lon,destination?.lat,destination?.lon];
  if(points.some((x,i)=>!Number.isFinite(x)||x<(i%2?124:33)||x>(i%2?132:39.8))) throw new Error('TMAP_INVALID_COORDINATES');
  if(![0,10].includes(searchOption))throw new Error('TMAP_INVALID_OPTIONS');
  let url=ENDPOINT,body={startX:origin.lon,startY:origin.lat,endX:destination.lon,endY:destination.lat,reqCoordType:'WGS84GEO',resCoordType:'WGS84GEO',searchOption,carType:1,trafficInfo:'Y',mainRoadInfo:'Y'};
  if(departureTime){if(!/^\d{12}$/.test(departureTime))throw new Error('TMAP_INVALID_DEPARTURE_TIME');const formatted=`${departureTime.slice(0,4)}-${departureTime.slice(4,6)}-${departureTime.slice(6,8)}T${departureTime.slice(8,10)}:${departureTime.slice(10,12)}:00+0900`;const when=Date.parse(formatted);if(!Number.isFinite(when)||when<=Date.now())throw new Error('TMAP_INVALID_DEPARTURE_TIME');url='https://apis.openapi.sk.com/tmap/routes/prediction?version=1&reqCoordType=WGS84GEO&resCoordType=WGS84GEO';body={routesInfo:{departure:{name:'출발지',lon:String(origin.lon),lat:String(origin.lat),depSearchFlag:'03'},destination:{name:'목적지',lon:String(destination.lon),lat:String(destination.lat),destSearchFlag:'03'},predictionType:'arrival',predictionTime:formatted,searchOption:String(searchOption).padStart(2,'0'),tollgateCarType:'car',trafficInfo:'N'}};}
  let r;
  try {r=await fetchImpl(url,{method:'POST',headers:{appKey:apiKey,'content-type':'application/json',accept:'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});} catch {throw new Error('TMAP_NETWORK_ERROR')}
  if(!r.ok)throw new Error(`TMAP_HTTP_${r.status}`);
  let payload;try{payload=await r.json()}catch{throw new Error('TMAP_NON_JSON_RESPONSE')}
  const result=normalizeTmap(payload);result.searchOption=searchOption;if(departureTime){const details=payload.features?.find(f=>Number.isFinite(f?.properties?.totalTime))?.properties;const returned=Date.parse(details?.departureTime);const requested=Date.parse(`${departureTime.slice(0,4)}-${departureTime.slice(4,6)}-${departureTime.slice(6,8)}T${departureTime.slice(8,10)}:${departureTime.slice(10,12)}:00+09:00`);if(!Number.isFinite(returned)||Math.abs(returned-requested)>60000)throw new Error('TMAP_DEPARTURE_MISMATCH');result.departureBasis='future';result.departureTime=departureTime;}return result;
}
