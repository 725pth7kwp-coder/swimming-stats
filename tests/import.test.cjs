const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const test = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const sandbox = {document: {getElementById: () => ({})}, localStorage: {getItem: () => null}};
vm.createContext(sandbox);
vm.runInContext(script.slice(0,script.indexOf("$('who').oninput="))+'\nthis.testApi={parse,parsePdfLines,pbEligible,idOf,merge,getAll:()=>all};',sandbox);
const {parse,parsePdfLines,pbEligible,idOf,merge,getAll}=sandbox.testApi;
const person='Beispiel, Alex';
const rows=[
 'Protokoll','Testwettkampf','am 17.06.2023','6 Bahnen á 50m','Handzeitnahme',
 'Abschnitt 1 - Samstag 17.06.2023','Wettkampf 1 - 4x100m Lagen mixed',
 '1. 1. Mannschaft 2000 Testverein 04:35,98',
 'Anders, A 2000 (M) 100m: 01:09,56 (01:09,56)',
 'Anders, B 2000 (M) 200m: 02:24,97 (01:15,41)',
 'Beispiel, Alex 2002 (M) 300m: 03:29,95 (01:04,98)',
 'Anders, D 2000 (W) 400m: 04:35,98 (01:06,03)',
 'Wettkampf 2 - 100m Schmetterling männlich',
 '1. Alex Beispiel 2002 Testverein 01:06,00'
];
test('EasyWk: mixed medley and individual results, name in both orders',()=>{
 const r=parsePdfLines(rows,person,'test.pdf');
 assert.equal(r.length,2);assert.equal(r[0].key,'100 m Schmetterling');assert.equal(r[0].cs,6498);
 assert.equal(r[0].relayPosition,3);assert.equal(r[0].kind,'relay-split');assert.equal(r[0].mixed,true);
 assert.equal(r[0].bahn,'50');assert.equal(r[0].date,'17.06.2023');assert.equal(r[0].hand,true);assert.equal(pbEligible(r[0]),false);assert.equal(pbEligible(r[1]),true);
});
test('Do not mistake the team total for the final swimmer time',()=>{
 const bad=[...rows.slice(0,8),'Anders, A 2000 (M)','Anders, B 2000 (M)','Anders, C 2000 (M)','Beispiel, Alex 2002 (M) 400m: 04:35,98 (04:35,98)'];
 const notes=[];assert.equal(parsePdfLines(bad,person,'test.pdf',notes).length,0);assert.ok(notes.length);
});
test('Titanium: cumulative time difference and 50m course',()=>{
 const r=parsePdfLines(['Protokoll','Testwettkampf','Das Wettkampfbecken ist 50 Meter lang',
 '3. Abschnitt - Freitag, 24. Juni 2022','Wettkampf-Nr. 18','4 x 100m Lagen Männer',
 '20 1. Mannschaft Testverein 4:20.82','A A 2000 + 0.73 31.55 1:06.96','B B 2000 + 0.56 1:41.07 2:20.40',
 'Alex BEISPIEL 2002 + 0.35 2:48.81 3:23.27','D D 2000 + 0.59 3:50.33 4:20.82'],person,'test.pdf');
 assert.equal(r.length,1);assert.equal(r[0].cs,6287);assert.equal(r[0].key,'100 m Schmetterling');assert.equal(r[0].date,'24.06.2022');assert.equal(r[0].bahn,'50');
});
test('Mixed lead-off date rule and standard start classification',()=>{
 const r={kind:'relay-lead',mixed:false,date:'01.01.2019'};
 assert.equal(pbEligible(r),true);assert.equal(pbEligible({...r,mixed:true}),false);
 assert.equal(pbEligible({...r,mixed:true,date:'25.03.2026'}),true);
 assert.equal(pbEligible({...r,mixed:null}),false);assert.equal(pbEligible({}),true);
});
const dsv=(version,full=true,invalid=false,missing=false)=>[
 'FORMAT:'+(full?'WETTKAMPFERGEBNISLISTE':'VEREINSERGEBNISLISTE')+';'+version+';',
 'VERANSTALTUNG:Testwettkampf;Teststadt;25;HANDZEIT;',
 'ABSCHNITT:1;14.12.2019;10:00;;','WETTKAMPF:1;E;1;4;100;L;GL;M;SW;;;','WETTKAMPF:2;E;1;;100;S;GL;M;SW;;;',
 full?'STERGEBNIS:1;E;1;'+(invalid?'0;DS':'1;')+';1;100;Testverein;1234;00:04:20,82;;;;':
 'STAFFELERGEBNIS:100;1;E;1;'+(invalid?'0':'1')+';00:04:20,82;'+(invalid?'DS':'')+';;;;',
 'STAFFELPERSON:100;1;E;A, A;123450;1;M;2002;;',
 'STAFFELPERSON:100;1;E;B, B;123451;2;M;2002;;',
 'STAFFELPERSON:100;1;E;Beispiel, Alex;123452;3;M;2002;;',
 'STAFFELPERSON:100;1;E;D, D;123453;4;M;2002;;',
 'STZWISCHENZEIT:100;1;E;1;100;00:01:06,96;',
 missing?'':'STZWISCHENZEIT:100;1;E;2;200;00:02:20,40;',
 'STZWISCHENZEIT:100;1;E;3;250;00:02:48,81;',
 'STZWISCHENZEIT:100;1;E;3;300;00:03:23,27;',
 'STZWISCHENZEIT:100;1;E;4;400;00:04:20,82;',
 full?'PNERGEBNIS:2;E;2;1;;Beispiel, Alex;123452;111;M;2002;;Testverein;1234;00:01:05,00;;;;;':
 'PERSON:Beispiel, Alex;123452;111;M;2002;;GER;;;\nPERSONENERGEBNIS:111;2;E;2;1;00:01:05,00;;;;;',
 'DATEIENDE'].join('\n');
for(const version of [6,7,8])for(const full of [true,false])test('DSV'+version+' '+(full?'Wettkampf':'Verein'),()=>{
 const r=parse(dsv(version,full),'test.dsv').filter(r=>r.name===person);
 assert.equal(r.length,2);const leg=r.find(x=>x.kind==='relay-split');assert.equal(leg.cs,6287);assert.equal(leg.key,'100 m Schmetterling');assert.equal(leg.relayPosition,3);assert.equal(r.find(x=>x.kind==='individual').cs,6500);
});
test('DSV skips disqualified teams and missing leg boundaries',()=>{
 for(const r of [parse(dsv(8,true,true),'test'),parse(dsv(8,true,false,true),'test')])assert.equal(r.filter(x=>x.kind==='relay-split'&&x.name===person).length,0);
});
test('Same time as single is still a distinct relay entry; legacy dedup',()=>{
 const r=parsePdfLines(rows,person,'test.pdf')[0];
 const single={...r,kind:undefined,relayPosition:undefined,relaySize:undefined};assert.notEqual(idOf(single),idOf(r));merge([single,r,r]);assert.equal(getAll().length,2);
});
test('Date footer and aggregate ranking are not misattributed',()=>{
 const r=parsePdfLines(['Protokoll','Testwettkampf','vom 29.06.2019 bis 30.06.2019','6 Bahnen á 50m',
 'Wettkampf 1 - 50m Freistil männlich','1. Beispiel, Alex 2002 Testverein 00:27,00','Platz Schwimmer Jg. Verein Gesamtzeit','1. Beispiel, Alex 2002 Testverein 02:00,00','Teststadt, den 29.06.2019','Abschnittende: 11:00 Uhr'],person,'test.pdf');
 assert.equal(r.length,1);assert.equal(r[0].date,'29.06.2019');assert.equal(r[0].cs,2700);
});
