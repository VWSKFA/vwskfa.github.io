import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {usable, outlookUrl, hasWindForecast, windDirection, skiWind, hourlyWindUrl, windHours} from '../public/forecast-source.js';

const {daily} = JSON.parse(await readFile(new URL('../public/data/outlook.json', import.meta.url)));
assert.ok(usable(daily));
const {sunrise, sunset, ...legacy} = daily;
assert.equal(usable(legacy), false, 'A previous deployment without daylight times cannot replace the fishing forecast');
assert.equal(usable({...daily, sunset:sunset.slice(1)}), false);

assert.equal(outlookUrl.searchParams.get('wind_speed_unit'),'kmh');
for (const field of ['wind_speed_10m_max','wind_gusts_10m_max','wind_direction_10m_dominant'])
  assert.ok(outlookUrl.searchParams.get('daily').split(',').includes(field));
assert.equal(hasWindForecast({...daily,wind_speed_10m_max:undefined}),false,'Older saved data still renders weather and triggers a wind refresh');
const wind={wind_speed_10m_max:Array(7).fill(0),wind_gusts_10m_max:Array(7).fill(0),wind_direction_10m_dominant:Array(7).fill(0)};
assert.equal(hasWindForecast(wind),true,'Calm is valid');
assert.equal(hasWindForecast({...wind,wind_speed_10m_max:Array(7).fill(null)}),false);
assert.deepEqual([0,90,193,270,330,360,null,-1,361].map(windDirection),['N','E','SSW','W','NNW','N','—','—','—']);

assert.deepEqual([null,undefined,-1,0,9.9,10,10.1].map(skiWind),[false,false,false,true,true,false,false]);
assert.equal(hourlyWindUrl.searchParams.get('timeformat'),'unixtime');
const start=Date.UTC(2026,10,28)/1000;
const h={time:[start-3600,start,start+3600,start+86400],wind_speed_10m:[0,9.9,null,5],wind_gusts_10m:[0,22,12,10],wind_direction_10m:[0,180,200,90]};
assert.deepEqual(windHours(h,start+1800).map(r=>[r.time,r.speed,r.gust]),[[start,9.9,22],[start+3600,null,12]]);
