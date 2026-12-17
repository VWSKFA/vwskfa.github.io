import test from 'node:test';
import assert from 'node:assert/strict';
import {district,forecastDates,declaration,districtForecast} from '../lib/cfa.mjs';
globalThis.location = {hostname:'preview.invalid'};
const {declaredOn,melbourneDay} = await import('../public/fire-ban.js');
const start='2026-12-17', now=Date.parse('2026-12-17T02:00Z')/1000;
const yes={DistrictName:district,IssueDate:start+'T00:00:00',DistrictData:'YES - TOTAL FIRE BAN IN FORCE',Status:'Y'};
const no={...yes,DistrictData:'NO - RESTRICTIONS MAY APPLY',Status:'N',DistrictRating:'EXTREME',ForeCastInformation:'Total Fire Ban elsewhere',WSFireRestrictionsResponse:[{status:'ACTIVE'}]};
test('only a positive, matching district declaration qualifies',()=>{
 assert.equal(declaration([yes],start),true);
 assert.equal(declaration([no],start),false);
 for(const bad of [null,[],[yes,yes],[{...yes,Status:'N'}],[{...yes,DistrictName:'North Central'}],[{...yes,IssueDate:'2026-12-18T00:00:00'}],[{...yes,DistrictData:null}]]){
  assert.throws(()=>declaration(bad,start));
 }
});
test('Melbourne midnight, daylight saving and year boundaries',()=>{
 assert.equal(melbourneDay(Date.parse('2026-12-17T12:59:59Z')),start);
 assert.equal(melbourneDay(Date.parse('2026-12-17T13:00Z')),'2026-12-18');
 assert.equal(melbourneDay(Date.parse('2026-06-17T13:00Z')),'2026-06-17');
 assert.deepEqual(forecastDates('2026-12-30'),['2026-12-30','2026-12-31','2027-01-01','2027-01-02']);
 assert.equal(forecastDates('2026-04-04')[2],'2026-04-06');
});
test('individual days, missed checks, expiry and withdrawal',async()=>{
 const read=async(_,options)=>{
   const {IssueDate,DistrictName}=JSON.parse(options.body);assert.equal(DistrictName,district);
   return [{...(IssueDate===start?yes:no),IssueDate:IssueDate+'T00:00:00'}];
 };
 const {report,failed}=await districtForecast(start,null,now,read);
 assert.deepEqual(failed,[]);
 assert.equal(declaredOn(report,start,now*1000),true);
 assert.equal(declaredOn(report,'2026-12-18',now*1000),false);
 assert.equal(declaredOn({...report,district:'Mallee'},start,now*1000),false);
 assert.equal(declaredOn(report,start,(now-1)*1000),false);
 const retry=await districtForecast(start,report,now+300,async()=>{throw Error()});
 assert.equal(retry.failed.length,4);
 assert.equal(retry.report.days[start].checked,now);
 assert.equal(declaredOn(retry.report,start,(now+1200)*1000),false);
 const update=await districtForecast(start,report,now+600,async()=>[no]);
 assert.equal(update.failed.length,3);
 assert.equal(declaredOn(update.report,start,(now+600)*1000),false);
});
