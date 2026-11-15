const MIN_REFRESH_MS = 3 * 60 * 60 * 1000;
const USER_AGENT = 'TodayScore/1.0 (https://github.com/Joon20/commute-weather)';
const cache = new Map();

function describe(symbol = '') {
  if (symbol.includes('sleet')) return '비 또는 진눈깨비';
  if (symbol.includes('snow')) return '눈';
  if (symbol.includes('rain')) return '비';
  if (symbol.includes('fog')) return '안개';
  if (symbol.includes('cloudy') && !symbol.includes('partly')) return '흐림';
  if (symbol.includes('fair') || symbol.includes('partlycloudy')) return '구름 조금';
  if (symbol.includes('clear')) return '맑음';
  return '날씨 예보';
}

export function normalizeMetNorway(payload, {lat, lon, fetchedAt = new Date().toISOString()}) {
  const timeseries = payload?.properties?.timeseries;
  if (!Array.isArray(timeseries) || !timeseries.length) throw new Error('MET_NORWAY_INVALID_RESPONSE');
  const forecasts = timeseries.filter(item => Number.isFinite(Date.parse(item.time))).map(item => {
    const instant = item.data?.instant?.details || {};
    const period = item.data?.next_1_hours || item.data?.next_6_hours || item.data?.next_12_hours;
    const resolutionMinutes = item.data?.next_1_hours ? 60 : item.data?.next_6_hours ? 360 : item.data?.next_12_hours ? 720 : null;
    const amount = period?.details?.precipitation_amount;
    const symbol = period?.summary?.symbol_code || '';
    return {
      validAt: item.time, resolutionMinutes,
      temperatureC: Number.isFinite(instant.air_temperature) ? instant.air_temperature : null,
      humidityPercent: Number.isFinite(instant.relative_humidity) ? instant.relative_humidity : null,
      windSpeed: Number.isFinite(instant.wind_speed) ? instant.wind_speed : null,
      precipitationProbabilityPercent: Number.isFinite(period?.details?.probability_of_precipitation) ? period.details.probability_of_precipitation : null,
      precipitationAmountMm: Number.isFinite(amount) ? amount : null,
      precipitationAmountText: Number.isFinite(amount) && resolutionMinutes ? `${amount} mm / ${resolutionMinutes / 60}시간` : null,
      providerDescription: describe(symbol), symbolCode: symbol,
      commentary: {kind:'provider_description', text: describe(symbol)}
    };
  });
  if (!forecasts.length) throw new Error('MET_NORWAY_INVALID_RESPONSE');
  return {provider:'metnorway', providerName:'노르웨이 기상청', sourceUrl:'https://www.met.no/',
    issuedAt:payload.properties?.meta?.updated_at || null, fetchedAt, location:{type:'coordinates',lat,lon}, timezone:'UTC', forecasts};
}

// The three-hour limit applies to repeated identical global forecast requests.
// Coalesce concurrent calls and cache failures too, so repeated reloads cannot hammer the API.
export function createMetNorwayClient({fetchImpl = fetch, now = () => Date.now()} = {}) {
  const entries = fetchImpl === fetch && now === Date.now ? cache : new Map();
  return async function fetchMetNorway({lat, lon}) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('MET_NORWAY_INVALID_LOCATION');
    const truncate = n => Math.trunc(n * 10000) / 10000;
    const latitude = truncate(lat), longitude = truncate(lon), key = `${latitude},${longitude}`;
    const previous = entries.get(key), timestamp = now();
    if (previous?.pending) return previous.pending;
    if (previous && timestamp < previous.retryAt) {
      if (previous.error) throw new Error(previous.error);
      return previous.value;
    }
    for (const [k,v] of entries) if (!v.pending && v.retryAt <= timestamp && k !== key) entries.delete(k);
    const entry = {retryAt:timestamp + MIN_REFRESH_MS, value:previous?.value, lastModified:previous?.lastModified};
    entries.set(key,entry);
    entry.pending = (async () => {
      try {
        const url = new URL('https://api.met.no/weatherapi/locationforecast/2.0/compact');
        url.search = new URLSearchParams({lat:String(latitude),lon:String(longitude)}).toString();
        const headers = {'User-Agent':USER_AGENT,'Accept':'application/json','Accept-Encoding':'gzip, deflate'};
        if (entry.lastModified) headers['If-Modified-Since'] = entry.lastModified;
        const response = await fetchImpl(url,{headers,signal:AbortSignal.timeout(15000)});
        const expires = Date.parse(response.headers.get('expires') || '');
        entry.retryAt = Math.max(entry.retryAt, Number.isFinite(expires) ? expires : 0);
        if (response.status === 304 && entry.value) return entry.value;
        if (!response.ok) throw new Error(`MET_NORWAY_HTTP_${response.status}`);
        const payload = await response.json();
        entry.value = normalizeMetNorway(payload,{lat:latitude,lon:longitude,fetchedAt:new Date(now()).toISOString()});
        entry.lastModified = response.headers.get('last-modified');
        return entry.value;
      } catch (error) {
        if (entry.value) return entry.value;
        entry.error = /^MET_NORWAY_/.test(error?.message || '') ? error.message : 'MET_NORWAY_NETWORK_ERROR';
        throw new Error(entry.error);
      } finally { delete entry.pending; }
    })();
    return entry.pending;
  };
}
export const fetchMetNorway = createMetNorwayClient();
