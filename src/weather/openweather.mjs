export function normalizeOpenWeather(payload, { location, fetchedAt = new Date().toISOString() }) {
  if (!Array.isArray(payload?.list)) throw new Error('OPENWEATHER_INVALID_RESPONSE');
  return {
    provider: 'openweather', providerName: 'OpenWeather', sourceUrl: 'https://openweathermap.org/api/forecast5',
    issuedAt: null, fetchedAt, location: { type: 'coordinates', ...location }, timezone: 'UTC',
    forecasts: payload.list.map(item => {
      const valid = new Date(item.dt * 1000);
      return {
        validAt: valid.toISOString(), resolutionMinutes: 180,
        precipitationProbabilityPercent: Number.isFinite(item.pop) ? Math.round(item.pop * 100) : null,
        temperatureC: Number.isFinite(item.main?.temp) ? item.main.temp : null,
        humidityPercent: Number.isFinite(item.main?.humidity) ? item.main.humidity : null,
        windSpeedMps: Number.isFinite(item.wind?.speed) ? item.wind.speed : null,
        precipitationAmountText: Number(item.rain?.['3h'] || 0) > 0 ? `${item.rain['3h']} mm / 3시간` : null,
        providerDescription: item.weather?.[0]?.description ?? null,
        iconCode: /^(01|02|03|04|09|10|11|13|50)[dn]$/.test(item.weather?.[0]?.icon ?? '') ? item.weather[0].icon : null,
        commentary: { kind: 'provider_description', text: item.weather?.[0]?.description ?? '제공처 설명 없음' },
      };
    }),
  };
}

export async function fetchOpenWeather({ apiKey, lat, lon, fetchImpl = fetch }) {
  if (!apiKey?.trim()) throw new Error('MISSING_OPENWEATHER_API_KEY');
  const url = new URL('https://api.openweathermap.org/data/2.5/forecast');
  url.search = new URLSearchParams({ lat: String(lat), lon: String(lon), appid: apiKey, units: 'metric', lang: 'kr' }).toString();
  let response;
  try { response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error('OPENWEATHER_NETWORK_ERROR'); }
  if (!response.ok) throw new Error(`OPENWEATHER_HTTP_${response.status}`);
  let payload;
  try { payload = await response.json(); } catch { throw new Error('OPENWEATHER_NON_JSON_RESPONSE'); }
  return normalizeOpenWeather(payload, { location: { lat, lon } });
}

export async function fetchOpenWeatherCurrent({apiKey, lat, lon, fetchImpl = fetch}) {
  const url = new URL('https://api.openweathermap.org/data/2.5/weather');
  url.search = new URLSearchParams({lat:String(lat),lon:String(lon),appid:apiKey,units:'metric',lang:'kr'}).toString();
  const response = await fetchImpl(url, {signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('OPENWEATHER_CURRENT_ERROR');
  const data = await response.json();
  if (!Number.isFinite(data.main?.temp) || !Number.isFinite(data.dt)) throw new Error('OPENWEATHER_CURRENT_MISSING');
  return {temperatureC:data.main.temp, observedAt:new Date(data.dt*1000).toISOString(), iconCode:/^(01|02|03|04|09|10|11|13|50)[dn]$/.test(data.weather?.[0]?.icon??'')?data.weather[0].icon:null, providerDescription:data.weather?.[0]?.description??null};
}
