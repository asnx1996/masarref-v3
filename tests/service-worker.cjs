const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'sw.js'),'utf8');
function setup(broken=false){
  const events={},cache=new Map(),removed=[];let fetches=0,opens=0;
  const scope='https://local.test/app/';
  const ctx=vm.createContext({URL,Response,TextEncoder,TextDecoder,crypto:webcrypto,
    self:{registration:{scope},location:{origin:'https://local.test'},clients:{claim:async()=>{}},
      addEventListener:(name,fn)=>events[name]=fn,skipWaiting(){}},
    caches:{open:async()=>{opens++;return {put:async(k,v)=>cache.set(k,v),match:async k=>cache.get(k)?.clone()};},
      keys:async()=>['masareef-v67','masareef-v68','another-app'],delete:async k=>removed.push(k)},
    fetch:async url=>{
      fetches++; const p=new URL(url).pathname.slice('/app/'.length);
      const bytes=broken&&p==='app.js'?Buffer.from('wrong version'):fs.readFileSync(path.join(root,p));
      return new Response(bytes);
    }});
  vm.runInContext(source,ctx);
  const event=async(name,extra={})=>{
    let task;events[name]({...extra,waitUntil:p=>task=p,respondWith:p=>task=p});return await task;
  };
  return {event,cache,removed,get fetches(){return fetches;},get opens(){return opens;}};
}
(async()=>{
  const bad=setup(true);await assert.rejects(bad.event('install'),/Incomplete deployment/);
  assert.equal(bad.opens,0);console.log('PASS partial deployment never commits a cache');
  const good=setup();await good.event('install');
  const before=good.fetches;
  const res=await good.event('fetch',{request:{url:'https://local.test/app/app.js',method:'GET',mode:'cors'}});
  assert.equal(await res.text(),fs.readFileSync(path.join(root,'app.js'),'utf8'));
  assert.equal(good.fetches,before);console.log('PASS active shell is immutable; no background network replacement');
  await good.event('activate');assert.deepEqual(good.removed,['masareef-v67']);
  console.log('PASS unrelated caches are preserved');
  const tests=await good.event('fetch',{request:{url:'https://local.test/app/tests.html',method:'GET',mode:'navigate'}});
  assert.equal(tests,undefined);console.log('PASS unrelated navigation is not replaced by the app shell');
})().catch(e=>{console.error(e);process.exitCode=1;});
