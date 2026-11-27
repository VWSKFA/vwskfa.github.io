export const zone = 'Australia/Melbourne';
export const fields = ['weather_code', 'temperature_2m_min', 'temperature_2m_max', 'precipitation_probability_max', 'precipitation_sum'];
export const outlookUrl = new URL('https://api.open-meteo.com/v1/forecast');
outlookUrl.search = new URLSearchParams({
  latitude: '-36.555', longitude: '145.100', timezone: zone,
  daily: [...fields, 'sunrise', 'sunset'].join(','), forecast_days: '7'
});
export function usable(daily) {
  return Array.isArray(daily?.time) && daily.time.length === 7 &&
    daily.time.every(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) &&
    ['sunrise','sunset'].every(key => Array.isArray(daily[key]) && daily[key].length === 7 &&
      daily[key].every((value,i) => typeof value === 'string' && value.startsWith(daily.time[i]+'T') && Number.isFinite(Date.parse(value+'Z')))) &&
    fields.every(key => Array.isArray(daily[key]) && daily[key].length === 7) &&
    daily.temperature_2m_max.some(Number.isFinite);
}
