import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {usable} from '../public/forecast-source.js';

const {daily} = JSON.parse(await readFile(new URL('../public/data/outlook.json', import.meta.url)));
assert.ok(usable(daily));
const {sunrise, sunset, ...legacy} = daily;
assert.equal(usable(legacy), false, 'A previous deployment without daylight times cannot replace the fishing forecast');
assert.equal(usable({...daily, sunset:sunset.slice(1)}), false);
