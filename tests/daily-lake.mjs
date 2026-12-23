import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyLakeOutlook} from '../public/forecast-source.js';
test('daily lake forecast distinguishes mixed winds, daily peaks and daylight',()=>{
  const sun=[3600,18000];
  const hour=(time,speed)=>({time,speed});
  assert.deepEqual(dailyLakeOutlook(9.9,sun,[],0),{kind:'ski',allDay:true});
  assert.deepEqual(dailyLakeOutlook(10,sun,[],0),{kind:'ski',allDay:true});
  const mixed=dailyLakeOutlook(24,sun,[hour(3600,7),hour(7200,15)],3605);
  assert.equal(mixed.kind,'ski');assert.equal(mixed.window.end,7200);
  assert.deepEqual(dailyLakeOutlook(24,sun,[hour(0,2)],3605),{kind:'chop'});
  assert.equal(dailyLakeOutlook(null,sun,[],0),null);
  assert.equal(dailyLakeOutlook(24,null,[],0),null);
  assert.equal(dailyLakeOutlook(8,sun,[],18000),null);
});
