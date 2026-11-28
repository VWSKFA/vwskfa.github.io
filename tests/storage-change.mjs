import test from 'node:test';
import assert from 'node:assert/strict';
import {recordStorageReport} from '../lib/basin.mjs';

test('GMW daily change follows consecutive report dates, including revisions and gaps', () => {
  const history={};
  const put=(date,level,pct)=>recordStorageReport(history,{date,level,pct});
  assert.equal(put('26 November 2026',120.93,94.24),null);
  const up=put('27 November 2026',120.96,94.73);
  assert.deepEqual(up,{reportDate:'27 November 2026',previousDate:'2026-11-26',levelCm:3,capacityPoints:.49});
  assert.deepEqual(put('27 November 2026',120.96,94.73),up);
  assert.equal(put('27 November 2026',120.92,94.1).levelCm,-1);
  assert.equal(put('28 November 2026',120.92,94.1).capacityPoints,0);
  assert.equal(put('30 November 2026',120.90,94),null);
  assert.equal(put('1 December 2026',120.92,94.1).levelCm,2);
  assert.equal(put('2 December 2026',null,0),null);
  assert.equal(put('31 November 2026',1,1),null);
});

import {parkStorageTrends} from '../public/storage-history.js';

test('park chart uses dated GMW values, shows missing days and accepts a revised report',()=>{
  const history={'2026-11-26':{level:120.93,pct:94.24},'2026-11-28':{level:121,pct:94.8}};
  const report={date:'28 November 2026',level:121.01,pct:94.81};
  const trends=new Map(parkStorageTrends(history,report));
  assert.deepEqual(trends.get('parkCapacity').values,[['26 Nov 2026',94.24],['27 Nov 2026',null],['28 Nov 2026',94.81]]);
  assert.deepEqual(trends.get('parkLevel').values.map(row=>row[1]),[120.93,null,121.01]);
  assert.deepEqual(new Map(parkStorageTrends(undefined,report)).get('parkLevel').values,[['28 Nov 2026',121.01]]);
});
