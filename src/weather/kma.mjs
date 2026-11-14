const BASE_URL = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0';
const KST = 9 * 60 * 60 * 1000;
const RELEASE_HOURS = [2, 5, 8, 11, 14, 17, 20, 23];

// Allow 40 minutes for publication; report the selected issue time explicitly.
export function latestIssue(now = new Date()) {
  const local = new Date(now.getTime() + KST - 40 * 60 * 1000);
  let hour = RELEASE_HOURS.filter(h => h <= local.getUTCHours()).at(-1);
  if (hour === undefined) {
    local.setUTCDate(local.getUTCDate() - 1);
    hour = 23;
  }
  return { date: local.toISOString().slice(0, 10).replaceAll('-', ''), time: `${String(hour).padStart(2, '0')}00` };
}

function timestamp(date, time) {
  if (!/^\d{8}$/.test(date) || !/^\d{4}$/.test(time)) throw new Error('INVALID_KMA_TIMESTAMP');
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T${time.slice(0, 2)}:${time.slice(2)}:00+09:00`;
}

function numberOrNull(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizeKma(payload, { grid, fetchedAt = new Date().toISOString() }) {
  const response = payload?.response;
  if (response?.header?.resultCode !== '00') throw new Error('KMA_API_ERROR');
  const items = response?.body?.items?.item;
  if (!Array.isArray(items) || !items.length) throw new Error('KMA_EMPTY_FORECAST');
  const rows = new Map();
  const first = items[0];
  for (const item of items) {
    if (item.baseDate !== first.baseDate || item.baseTime !== first.baseTime) throw new Error('KMA_MIXED_ISSUES');
    const key = timestamp(item.fcstDate, item.fcstTime);
    if (!rows.has(key)) rows.set(key, {});
    rows.get(key)[item.category] = item.fcstValue;
  }
  return {
    provider: 'kma', providerName: '기상청', sourceUrl: 'https://www.data.go.kr/data/15084084/openapi.do',
    issuedAt: timestamp(first.baseDate, first.baseTime), fetchedAt,
    location: { type: 'kma_grid', ...grid }, timezone: 'Asia/Seoul',
    forecasts: [...rows.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([validAt, values]) => {
      const pop = numberOrNull(values.POP);
      const probability = pop !== null && pop >= 0 && pop <= 100 ? pop : null;
      return {
        validAt, resolutionMinutes: 60,
        skyCode: values.SKY ?? null, precipitationType: values.PTY ?? null,
        precipitationProbabilityPercent: probability,
        temperatureC: numberOrNull(values.TMP), humidityPercent: numberOrNull(values.REH), windSpeedMps: numberOrNull(values.WSD),
        precipitationAmountText: values.PCP ?? null,
        commentary: {
          kind: 'app_generated_from_data',
          text: probability === null ? '이 시각의 강수확률 자료가 없습니다.' : `기상청의 해당 시각 강수확률은 ${probability}%입니다.${values.PCP ? ` 강수량 표기는 ‘${values.PCP}’입니다.` : ''}`,
        },
      };
    }),
  };
}

export async function fetchKma({ serviceKey, grid, now = new Date(), fetchImpl = fetch }) {
  if (!serviceKey?.trim()) throw new Error('MISSING_KMA_SERVICE_KEY');
  if (!Number.isInteger(grid?.nx) || !Number.isInteger(grid?.ny)) throw new Error('INVALID_KMA_GRID');
  const issue = latestIssue(now);
  const url = new URL(`${BASE_URL}/getVilageFcst`);
  url.search = new URLSearchParams({ serviceKey, pageNo: '1', numOfRows: '2000', dataType: 'JSON', base_date: issue.date, base_time: issue.time, nx: String(grid.nx), ny: String(grid.ny) }).toString();
  let response;
  try { response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error('KMA_NETWORK_ERROR'); }
  if (!response.ok) throw new Error(`KMA_HTTP_${response.status}`);
  let payload;
  try { payload = await response.json(); } catch { throw new Error('KMA_NON_JSON_RESPONSE'); }
  const body = payload?.response?.body;
  if (Number(body?.totalCount) > Number(body?.numOfRows)) throw new Error('KMA_PAGINATION_REQUIRED');
  return normalizeKma(payload, { grid });
}

export async function fetchKmaCurrent({ serviceKey, grid, now = new Date(), fetchImpl = fetch }) {
  const shifted = new Date(now.getTime() + KST - 45 * 60 * 1000);
  const date = shifted.toISOString().slice(0, 10).replaceAll('-', '');
  const time = String(shifted.getUTCHours()).padStart(2, '0') + '00';
  const url = new URL(`${BASE_URL}/getUltraSrtNcst`);
  url.search = new URLSearchParams({serviceKey, pageNo:'1', numOfRows:'100', dataType:'JSON', base_date:date, base_time:time, nx:String(grid.nx), ny:String(grid.ny)}).toString();
  const response = await fetchImpl(url, {signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('KMA_CURRENT_ERROR');
  const data = await response.json();
  if (data.response?.header?.resultCode !== '00') throw new Error('KMA_CURRENT_ERROR');
  const item = data.response?.body?.items?.item?.find(x => x.category === 'T1H');
  const temperatureC = numberOrNull(item?.obsrValue);
  if (temperatureC === null) throw new Error('KMA_CURRENT_MISSING');
  return {temperatureC, observedAt:timestamp(item.baseDate, item.baseTime)};
}
