import test from 'node:test';
import assert from 'node:assert/strict';
import {endingDay,summary,parts} from '../public/history-format.js';
test('observations close at 9 local in either offset',()=>{
  for(const [a,expected] of [['2026-11-27T09:00:00+11:00','2026-11-27'],['2026-06-27T09:00:00+10:00','2026-06-27']]){
    const t=Date.parse(a)/1000;
    assert.equal(endingDay(t),expected);
    assert.notEqual(endingDay(t+3600),expected);
    assert.equal(summary([[t,null,null,null,null,null,null,null,4.2]]).rain,4.2);
    assert.equal(summary([[t+3600,null,null,null,null,null,null,null,null]]).rain,null);
  }
});
test('autumn repeated hour has distinct timestamps',()=>{
 const a=Date.parse('2026-04-05T02:00:00+11:00')/1000,b=a+3600;
 assert.equal(parts(a).clock,parts(b).clock);assert.equal(endingDay(a),endingDay(b));
});
