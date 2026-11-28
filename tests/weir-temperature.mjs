import assert from 'node:assert/strict';
import {weirTemperature} from '../lib/weir-temperature.mjs';
const row={time:'20261128130000',v:'19.8',q:3};
function parse(sample){return weirTemperature({error_num:0,return:{405259:[{varfrom:'450.00',varto:'450.00',values:[sample]}]}});}
assert.deepEqual(parse(row),{celsius:19.8,time:'2026-11-28T03:00:00.000Z'});
assert.equal(parse({...row,v:'0.0'}).celsius,0);
for(const v of [null,undefined,'','  ','--'])assert.throws(()=>parse({...row,v}));
assert.throws(()=>parse({...row,time:'20260230130000'}));
assert.throws(()=>parse({...row,q:255}));
assert.throws(()=>weirTemperature({error_num:0,return:{}}));
