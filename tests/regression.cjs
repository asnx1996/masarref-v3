const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const root = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const app = read('app.js'), core = read('core.js');
const cut = (start,end) => {
  const a=app.indexOf(start), b=app.indexOf(end,a+start.length);
  assert(a>=0 && b>a,start); return app.slice(a,b);
};
function storage(){
  const m=new Map();
  return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,
    getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
function context(extra={}){
  const nodes=new Map();
  const c=vm.createContext({console,crypto,navigator:{onLine:true},localStorage:storage(),
    setTimeout:()=>0,clearTimeout(){},window:{addEventListener(){}},
    document:{querySelectorAll:()=>[],getElementById(id){
      if(!nodes.has(id)) nodes.set(id,{value:'',style:{},className:'',setAttribute(){},removeAttribute(){},
        replaceChildren(){this.innerHTML='';},classList:{add(){},remove(){},contains:()=>false}});
      return nodes.get(id);
    }},...extra});
  vm.runInContext(core,c); return c;
}
const run=(c,code)=>vm.runInContext(code,c);
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}
function queueContext(extra={}){
  const c=context({session:{userId:'A',hh:'family-A'},sessionEpoch:1,state:{month:'2026-10',ready:true},
    renderExpenseList(){},loadMonth:async()=>{},modalClose(){},sb:{rpc:async()=>({data:'ok'})},
    rpcFail:e=>({ok:false,error:e.message}),...extra});
  run(c,cut('let offlineFlushing = false;','/* ---------- سلفة الفترة الماضية:'));
  return c;
}
(async()=>{
  await test('All application JS parses',()=>{
    for(const f of fs.readdirSync(root).filter(x=>x.endsWith('.js')))new vm.Script(read(f),{filename:f});
  });
  await test('Existing browser core suite (101 tests)',()=>{
    const c=context(); run(c,read('tests.html').match(/<script>([\s\S]*?)<\/script>/)[1]);
    assert.equal(run(c,'results.length'),101);
    assert.equal(run(c,'results.filter(x=>!x.ok).length'),0,JSON.stringify(run(c,'results.filter(x=>!x.ok)')));
  });
  await test('Arabic/Persian decimals and negative rejection',()=>{
    const c=context(); assert.equal(run(c,"num('١٬٢٥٠٫٥')"),1250.5);
    assert.equal(run(c,"num('۱۲۵۰.۵')"),1250.5);assert.equal(run(c,"num('-100')"),0);
    assert.equal(run(c,"num('12.5.3')"),0);
    assert.equal(run(c,`(()=>{const f={value:'',setAttribute(){},events:{},addEventListener(k,v){this.events[k]=v;}};
      liveFormat(f);for(const key of '1.5'){f.value+=key;f.events.input?.();}f.events.blur();return f.value;})()`),'1.5');
  });
  await test('Blocked financial storage throws without claiming success',()=>{
    const c=context({localStorage:{getItem:()=>null,setItem(){throw Error('QuotaExceeded');}}});
    assert.throws(()=>run(c,"offlineAdd({amount:10},{userId:'A',hh:'H'})"),/QuotaExceeded/);
  });
  await test('Legacy queue is quarantined and account B cannot upload A',async()=>{
    let calls=0; const c=queueContext({sb:{rpc:async()=>{calls++;return {data:'ok'};}}});
    run(c,`localStorage.setItem(OFFLINE_KEY,'[{"amount":99}]');offlineAdd({amount:10,month:'2026-10'});
      session={userId:'B',hh:'family-B'};`);
    await run(c,'flushOffline()'); assert.equal(calls,0);
    assert.equal(run(c,"offlineList({userId:'A',hh:'family-A'}).length"),1);
    assert(run(c,'localStorage.getItem(OFFLINE_KEY)'));
  });
  await test('Rejected record is retained with reason and is not auto-retried',async()=>{
    let calls=0;const c=queueContext({sb:{rpc:async()=>{calls++;return {error:{message:'period locked'}};}}});
    run(c,"offlineAdd({amount:10,month:'2026-10'})");
    await run(c,'flushOffline()');await run(c,'flushOffline()');
    assert.equal(calls,1);assert.equal(run(c,'offlineList()[0].status'),'failed');
    assert.equal(run(c,'offlineList()[0].error'),'period locked');
  });
  await test('Lost server response reuses UUID; simulated server inserts once',async()=>{
    const committed=new Set(), requests=[];
    const c=queueContext({sb:{rpc:async(name,p)=>{
      requests.push(p);committed.add(p.p_request_id);
      return requests.length===1?{error:{message:'Failed to fetch'}}:{data:'ok'};
    }}});
    const res=await run(c,"submitExpense({month:'2026-10',amount:10,date:'2026-10-27'})");
    assert.equal(res.pending,true);await run(c,'flushOffline()');
    assert.equal(committed.size,1);assert.equal(requests[0].p_user_id,'A');
    assert.equal(requests[0].p_household,'family-A');assert.equal(run(c,'offlineList().length'),0);
  });
  await test('Double submit shares one durable operation',async()=>{
    let resolve,calls=0;const c=queueContext({sb:{rpc:()=>{calls++;return new Promise(r=>resolve=r);}}});
    const a=run(c,"submitExpense({month:'2026-10',amount:10})");
    const b=run(c,"submitExpense({month:'2026-10',amount:10})");
    assert.equal(calls,1);resolve({data:'ok'});await Promise.all([a,b]);
  });
  await test('Account switch during upload retains A record, never sends next as B',async()=>{
    let resolve,calls=0;const c=queueContext({sb:{rpc:()=>{calls++;return new Promise(r=>resolve=r);}}});
    run(c,"offlineAdd({amount:10});offlineAdd({amount:20});");
    const p=run(c,'flushOffline()');run(c,"session={userId:'B',hh:'family-B'};sessionEpoch++;");
    resolve({data:'ok'});await p;assert.equal(calls,1);
    assert.equal(run(c,"offlineList({userId:'A',hh:'family-A'}).length"),2);
  });
  await test('Two tabs cannot overwrite separate queue additions',()=>{
    const shared=storage(),a=queueContext({localStorage:shared}),b=queueContext({localStorage:shared});
    run(a,'offlineAdd({amount:10})');run(b,'offlineAdd({amount:20})');assert.equal(run(a,'offlineList().length'),2);
  });
  await test('Late month result ignored and failed next month clears old state',async()=>{
    const pending={};
    const c=context({session:{userId:'A'},sessionEpoch:1,monthRequest:0,state:{},
      apiReady:()=>true,applyLock(){},showSkeleton(){},guardAuth:()=>false,bumpData(){},render(){},
      dataSigOf:JSON.stringify,apiGet:m=>new Promise(r=>pending[m]=r)});
    run(c,cut('async function loadMonth(month){','/* ---------- الرسم الدائري'));
    const a=run(c,"loadMonth('2026-09')"),b=run(c,"loadMonth('2026-10')");
    pending['2026-10']({ok:true,budget:{month:'2026-10'},expenses:[]});await b;
    pending['2026-09']({ok:true,budget:{month:'2026-09'},expenses:[]});await a;
    assert.equal(c.state.budget.month,'2026-10');assert.equal(c.state.ready,true);
    const bad=run(c,"loadMonth('2026-11')");pending['2026-11']({ok:false,error:'offline'});await bad;
    assert.equal(c.state.budget,null);assert.equal(c.state.ready,false);
  });
  await test('Unchanged month still reloads independent realtime lists',async()=>{
    const calls=[];
    const c=context({session:{},sessionEpoch:1,monthRequest:1,remoteRequest:0,state:{month:'2026-10',ready:true},rtDirty:true,inFlight:false,
      requestContext:()=>({}),contextCurrent:()=>true,
      apiGet:async()=>({ok:true,budget:{},expenses:[],debts:[]}),
      loadQuick:()=>calls.push('quick'),loadBills:()=>calls.push('bills'),loadRecons:()=>calls.push('recons')});
    c.document.getElementById('tab-bills').classList.contains=()=>true;
    c.document.getElementById('tab-recon').classList.contains=()=>true;
    run(c,cut('function dataSigOf(res){','let rtDirty = false,'));
    run(c,'lastDataSig=dataSigOf({budget:{},expenses:[],debts:[]});');
    run(c,cut('async function pumpRemote(){','/* ---------- API'));
    await run(c,'pumpRemote()');assert.deepEqual(calls,['quick','bills','recons']);
  });
  console.log(`PASS ${passed} regression groups (including 101 core tests)`);
})().catch(e=>{console.error(e);process.exitCode=1;});
