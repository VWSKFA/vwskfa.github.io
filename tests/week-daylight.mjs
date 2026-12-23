import test from 'node:test';
import assert from 'node:assert/strict';
import {hourlyWindUrl,windHours,daylightPeriods,dailyLakeOutlook,skiOutlook} from '../public/forecast-source.js';

test('28 Dec 2026, 15.9 midnight peak, split daylight bands on day six and day seven',()=>{
 const now=Date.parse('2026-12-23T17:18:00+11:00')/1000;
 const start=Date.parse('2026-12-23T00:00:00+11:00')/1000;
 const time=Array.from({length:168},(_,i)=>start+i*3600);
 const raw={time,wind_speed_10m:Array(168).fill(18)};
 // Retained 23 Dec Open-Meteo response for the 28th, Melbourne hours.
 raw.wind_speed_10m.splice(120,24,15.9,15.7,15.3,14.6,13.5,12.2,10.8,9.4,7.2,4.3,1,2.3,4.8,6.9,8.1,7.9,6.9,5.8,4.6,3.4,2.8,2.7,2.7,3.1);
 raw.wind_speed_10m[144+13]=10;
 const [sun,last]=daylightPeriods({time:['2026-12-28','2026-12-29'],sunrise:['2026-12-28T06:01','2026-12-29T06:02'],sunset:['2026-12-28T20:40','2026-12-29T20:40']});
 assert.equal(hourlyWindUrl.searchParams.get('forecast_days'),'7');
 assert.equal(hourlyWindUrl.searchParams.has('forecast_hours'),false);
 assert.equal(windHours(raw,now).length,24);
 const all=windHours(raw,now,7*24);
 const result=dailyLakeOutlook(15.9,sun,all,now);
 assert.deepEqual(result.windows.map(w=>[w.start,w.end,w.speed]),[[sun[0],time[127],10.8],[time[127],sun[1],9.4]]);
 assert.equal(skiOutlook(all,[sun,last],now).window.start,sun[0]);
 assert.equal(dailyLakeOutlook(18,last,all,now).window.start,time[157]);
 assert.equal(dailyLakeOutlook(15.9,sun,all,sun[1]),null);
 const after=dailyLakeOutlook(15.9,sun,all,time[128]+1800);
 assert.equal(after.windows.length,1);assert.equal(after.window.active,true);assert.equal(after.window.start,time[128]+1800);
});
test('missing readings and gaps never join consecutive daylight windows',()=>{
 const input=[0,1,2,3,5,6].map((t,i)=>({time:t*3600,speed:[9,null,10,15,15,16][i]}));
 const day=dailyLakeOutlook(20,[1800,25200],input,0);
 assert.deepEqual(day.windows.map(w=>[w.start,w.end]),[[1800,3600],[7200,10800],[10800,14400],[18000,21600]]);
 assert.equal(dailyLakeOutlook(8,[0,3600],[{time:0,speed:null}],0),null);
});
