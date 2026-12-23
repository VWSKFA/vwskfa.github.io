import assert from 'node:assert/strict';
import test from 'node:test';
import {daylightPeriods, skiPeriod} from '../public/forecast-source.js';

const epoch = text=>Date.parse(text)/1000;
test('retained 28 November light winds stop at sunset and disappear overnight',()=>{
  const daily={time:['2026-11-28'],sunrise:['2026-11-28T05:55'],sunset:['2026-11-28T20:19']};
  const [sun]=daylightPeriods(daily);
  const at=t=>epoch('2026-11-28T'+t+':00+11:00');
  assert.deepEqual(skiPeriod(8.9,at('20:00'),at('21:00'),sun),[at('20:00'),at('20:19')]);
  assert.equal(skiPeriod(7.3,at('22:00'),at('23:00'),sun),null);
  assert.equal(skiPeriod(8.9,at('20:19'),at('21:00'),sun),null);
  assert.deepEqual(skiPeriod(9.9,at('05:00'),at('06:00'),sun),[at('05:55'),at('06:00')]);
  assert.deepEqual(skiPeriod(10,at('06:00'),at('07:00'),sun),[at('06:00'),at('07:00')]);
  assert.equal(skiPeriod(null,at('06:00'),at('07:00'),sun),null);
  assert.deepEqual(daylightPeriods({...daily,sunset:[null]}),[null]);
  assert.equal(skiPeriod(5,at('06:00'),at('07:00'),null),null);
});
test('uses Melbourne daylight and standard time regardless of the viewing timezone',()=>{
  for (const [date,offset] of [['2026-04-05','+10:00'],['2026-10-04','+11:00']]){
    const rise=date+'T06:30',set=date+'T18:31';
    assert.deepEqual(daylightPeriods({time:[date],sunrise:[rise],sunset:[set]}),[[epoch(rise+offset),epoch(set+offset)]]);
  }
});

test('overview distinguishes the next window from a window in progress and ends it at sunset',async()=>{
  const {skiOutlook}=await import('../public/forecast-source.js');
  const hours=[{time:0,speed:15.1,gust:22},{time:3600,speed:9,gust:17},{time:7200,speed:8,gust:19}];
  const sunlight=[[0,7500]];
  assert.deepEqual(skiOutlook(hours,sunlight,100).window,{start:3600,end:7500,active:false,speed:9,gust:17});
  assert.deepEqual(skiOutlook(hours,sunlight,7400).window,{start:7400,end:7500,active:true,speed:8,gust:19});
  assert.equal(skiOutlook(hours,sunlight,7500).window,null);
  assert.equal(skiOutlook(hours,[],100).window,null);
});
