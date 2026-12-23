import test from 'node:test';
import assert from 'node:assert/strict';
import * as forecast from '../public/forecast-source.js';
test('slalom and wakeboard boundaries, gaps, sunset and adjacent changes',()=>{
 const speed=[0,9.9,10,10.1,15,15.1,null,-1,NaN];
 assert.deepEqual(speed.map(forecast.skiWind),[true,true,true,true,true,false,false,false,false]);
 assert.deepEqual(speed.map(forecast.waterSport),['both','both','both','wake','wake',null,null,null,null]);
 const hours=[10,15,11,9,16].map((speed,i)=>({time:i*3600,speed}));
 const view=now=>forecast.skiOutlook(hours,[[100,12600]],now).window;
 assert.equal(view(0).start,100);
 assert.equal(view(0).end,3600);
 assert.equal(view(3600).end,10800);
 assert.equal(view(10800).end,12600);
 assert.equal(view(12600),null);
 assert.equal(forecast.dailyLakeOutlook(15,[0,7200],[],0).kind,'wake');
 assert.equal(forecast.dailyLakeOutlook(15.1,[0,7200],[],0).kind,'chop');
});
