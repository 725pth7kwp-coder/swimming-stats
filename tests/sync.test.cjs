const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path'), test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const elements={},storage=new Map();const ctx={document:{getElementById:id=>elements[id]??={value:'',checked:false,textContent:''}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout,clearTimeout,MessageChannel};
vm.createContext(ctx);vm.runInContext(script.slice(0,script.indexOf("$('who').oninput="))+'\nthis.api={validateRemote,getPrivateResults,safeSyncWorker,merge,idOf,getAll:()=>all,disconnectSync};',ctx);
const api=ctx.api,repo='test/private-results',token='github_pat_mock';
const row={name:'Beispiel, Alex',date:'01.01.2019',bahn:'25',m:100,key:'100 m Brust',cs:7400,ok:true,meet:'Test',jg:'2002',kind:'individual'};
const payload={who:'Beispiel, Alex',results:[row]};
test('Private read via fixed GitHub API, with no store and omitted credentials',async()=>{
 const calls=[];const out=await api.getPrivateResults(repo,token,'Alex Beispiel',async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>calls.length===1?{private:true}:payload}});
 assert.equal(out.results.length,1);assert.equal(calls.length,2);
 for(const [u,o] of calls){assert.ok(u.startsWith('https://api.github.com/repos/test/private-results'));assert.equal(o.cache,'no-store');assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer '+token)}
});
test('Reject public database before fetching results',async()=>{
 let count=0;await assert.rejects(api.getPrivateResults(repo,token,'',async()=>{count++;return {ok:true,json:async()=>({private:false})}}),/private Repositories/);assert.equal(count,1)
});
test('Reject unsafe repo and broad token without network',async()=>{
 const unexpected=()=>assert.fail('network should not be called');
 await assert.rejects(api.getPrivateResults('https://other.invalid',token,'',unexpected),/Repository/);
 await assert.rejects(api.getPrivateResults(repo,'ghp_mock','',unexpected),/Fine-grained/);
});
test('Validate all records before merging',()=>{
 assert.throws(()=>api.validateRemote(payload,'Anderer Name'),/anderen Namen/);
 assert.throws(()=>api.validateRemote({...payload,results:[row,{...row,cs:-1}]},''),/ungültig/);
 assert.throws(()=>api.validateRemote({...payload,results:[{...row,kind:'relay-split',relayPosition:1,relaySize:4}]},''),/Staffelposition/);
});
test('Merge preserves prior starts and prevents duplicate entries',()=>{
 api.merge([{...row,cs:7500}]);api.merge(payload.results);api.merge(payload.results);assert.equal(api.getAll().length,2)
});
test('Disconnect removes token but keeps results',()=>{
 storage.set('swim-private-sync-v1','test');api.disconnectSync();assert.equal(storage.has('swim-private-sync-v1'),false);assert.equal(api.getAll().length,2)
});
test('Service worker requires positive safety handshake',async()=>{
 ctx.navigator={serviceWorker:{controller:{postMessage:(data,ports)=>ports[0].postMessage('SWIM_SYNC_SAFE_V1')}}};await api.safeSyncWorker();
 ctx.navigator.serviceWorker.controller.postMessage=(data,ports)=>ports[0].postMessage('OLD_WORKER');await assert.rejects(api.safeSyncWorker(),/neu laden/);
});
test('Service worker never intercepts external APIs or authenticated requests',()=>{
 const handlers={};const worker={self:{location:{origin:'https://test.github.io'},registration:{scope:'https://test.github.io/app/'},addEventListener:(name,fn)=>handlers[name]=fn},URL};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),worker);
 for(const [url,auth,cache] of [['https://api.github.com/repos/a/b',true,'no-store'],['https://test.github.io/app/index.html',true,'default'],['https://test.github.io/app/index.html',false,'no-store']]){
 handlers.fetch({request:{url,method:'GET',headers:{has:()=>auth},cache},respondWith:()=>assert.fail('must not intercept')})
 }
});
