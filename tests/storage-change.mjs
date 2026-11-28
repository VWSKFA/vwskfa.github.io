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
