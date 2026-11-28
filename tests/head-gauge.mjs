import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHeadGaugeWeek} from '../lib/head-gauge.mjs';
import {headGaugeTrends} from '../public/storage-history.js';

const header='<th>405260 Waranga Basin Head Gauge<br>Observed Water Level<br>m</th><th>Calculated Volume<br>ML</th><th>Percentage full<br>%</th>';
const row=(day,level,pct)=>'<tr>'+[day,level,'400,000',pct].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
test('head gauge week uses seven calendar dates, preserves gaps and skips future rows and missing data',()=>{
  const html=header+row('24-12 10:00','101','81')+row('29-12 10:00','120.90','93.0')+row('31-12 10:00','120.91','-')+row('02-01 10:00','120.92','94.1')+row('03-01 10:00','-','-')+row('04-01 10:00','122','99');
  const week=parseHeadGaugeWeek(html,'2027-01-03');
  assert.deepEqual(week.map(r=>r[0]),['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02']);
  const trends=new Map(headGaugeTrends(week));
  assert.deepEqual(trends.get('gaugeLevel').values.map(r=>r[1]),[null,null,120.90,null,120.91,null,120.92]);
  assert.deepEqual(trends.get('gaugeCapacity').values.map(r=>r[1]),[null,null,93,null,null,null,94.1]);
  assert.deepEqual(headGaugeTrends(undefined),[]);
  assert.throws(()=>parseHeadGaugeWeek('different station','2027-01-03'));
});
