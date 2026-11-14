export function validWeatherPlace(place){
 return Boolean(place&&Number.isFinite(place.lat)&&Number.isFinite(place.lon)&&place.lat>=33&&place.lat<=39.8&&place.lon>=124&&place.lon<=132&&typeof place.name==='string'&&place.name.trim());
}
export function readWeatherPlace(storage){
 for(const key of ['weather-location','weather-origin']){
  try{const place=JSON.parse(storage.getItem(key)||'null');if(validWeatherPlace(place))return place}catch{}
 }
 return null;
}
