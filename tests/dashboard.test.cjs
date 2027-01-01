const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ctx={document:{getElementById:()=>({})},localStorage:{getItem:()=>null}};
vm.createContext(ctx);vm.runInContext(script.slice(0,script.indexOf("$('who').oninput="))+'\nthis.api={personalRows,dataGroups,bestOf,pbEligible};',ctx);
const {personalRows,dataGroups,bestOf,pbEligible}=ctx.api;
const r={name:'Beispiel, Alex',date:'01.01.2019',bahn:'25',m:100,key:'100 m Brust',cs:7400,ok:true,meet:'Test',jg:'2002',kind:'individual'};
const lead={...r,cs:7100,kind:'relay-lead',relayPosition:1,relaySize:4,mixed:false};
const split={...r,cs:6900,kind:'relay-split',relayPosition:2,relaySize:4,mixed:false};
const long={...r,bahn:'50',cs:7600};
test('Dashboard view separates individual races and all relay starts',()=>{
 const records=[r,lead,split,long];const solo=dataGroups(records,'single','all'),relay=dataGroups(records,'relay','all');
 assert.equal(solo.length,2);assert.equal(relay.length,1);assert.equal(relay[0].rows.length,2);assert.equal(bestOf(solo[0].rows).cs,7400);assert.equal(bestOf(relay[0].rows).cs,6900);assert.equal(bestOf(relay[0].rows.filter(pbEligible)).cs,7100);
});
test('Pool filters keep 25m and 50m separate',()=>{
 const records=[r,lead,split,long];assert.equal(dataGroups(records,'single','25')[0].rows[0].cs,7400);assert.equal(dataGroups(records,'single','50')[0].rows[0].cs,7600);assert.equal(dataGroups(records,'relay','50').length,0)
});
test('Dashboard excludes invalid results and deduplicates without conflating relay and individual',()=>{
 const records=[r,r,{...r,name:'Other',cs:1},{...r,ok:false,cs:1},{...r,kind:'relay-lead',relayPosition:1,relaySize:4,mixed:false}];assert.equal(personalRows(records,'Alex Beispiel').length,2)
});
