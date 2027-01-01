// فحص منطق voice-expense ويّا خدمات وهمية — بدون نت وبدون مفاتيح. يحتاج Node 22.18+ (يقرا TypeScript)
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const m=await import(pathToFileURL(path.join(__dirname,'../supabase/functions/voice-expense/core.ts')));
  let n=0;const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name);};
  const form=(o={})=>{const f=new FormData();f.append('audio',o.audio||new File(['x'.repeat(2000)],'e',{type:o.type||'audio/webm'}));
    f.append('today',o.today||'2027-01-01');f.append('currency',o.currency||'iqd');f.append('categories',o.categories||'["بنزين","أكل"]');return f;};
  const input=m.readInput(form());
  const claude=(...out)=>{const calls=[];return{calls,beta:{messages:{create:async b=>{calls.push(b);const o=out[Math.min(calls.length,out.length)-1];
    return o.stop_reason?{content:[],...o}:{stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(o)}]};}}}};};
  const good={amount:5000,desc:'بنزين السيارة',category:'بنزين',date:'2026-12-31',amount_unsure:false,more_than_one:false};
  await check('Bad uploads are refused before any paid call',async()=>{
    for(const o of [{audio:new File([],'e',{type:'audio/webm'})},{audio:new File(['x'.repeat(m.MAX_AUDIO_BYTES+1)],'e',{type:'audio/webm'})},
      {type:'text/html'},{today:'2027-02-30'},{categories:'{"a":1}'},{categories:'nope'}]) assert.throws(()=>m.readInput(form(o)),m.UserError);
  });
  await check('iPhone mp4 and USD accepted',async()=>{const i=m.readInput(form({type:'audio/mp4',currency:'usd'}));assert.equal(i.currency,'usd');});
  await check('Transcription request shape; empty speech is a readable error',async()=>{
    let seen;const f=async(u,o)=>{seen={u,o};return Response.json({text:' خمسة آلاف بنزين '});};
    assert.equal(await m.transcribe(input,'k',f),'خمسة آلاف بنزين');
    assert.equal(seen.u,'https://api.openai.com/v1/audio/transcriptions');assert.equal(seen.o.headers.Authorization,'Bearer k');
    assert.equal(seen.o.body.get('model'),'gpt-transcribe');assert.equal(seen.o.body.get('languages[]'),'ar');assert.equal(seen.o.body.get('file').name,'expense.webm');
    await assert.rejects(m.transcribe(input,'k',async()=>Response.json({text:''})),m.UserError);
    await assert.rejects(m.transcribe(input,'k',async()=>new Response('no',{status:401})),e=>!(e instanceof m.UserError));
  });
  await check('Good reply fills every field',async()=>{const c=claude(good);
    assert.deepEqual(await m.extract('خمسة آلاف بنزين',input,c),{heard:'خمسة آلاف بنزين',amount:5000,desc:'بنزين السيارة',category:'بنزين',date:'2026-12-31',check:false,more:false});
    assert.equal(c.calls[0].model,'claude-sonnet-5-6');});
  await check('Invented category, future date and bad amounts never reach the form',async()=>{
    let r=await m.extract('x',input,claude({...good,category:'سفر',date:'2027-06-01'}));
    assert.equal(r.category,'');assert.equal(r.date,'2027-01-01');assert.equal(r.check,true);
    for(const amount of [-5,0,null,'5000',1e15]){r=await m.extract('x',input,claude({...good,amount}));assert.equal(r.amount,null);assert.equal(r.check,true);}
  });
  await check('Schema failure retried once; other stops fail',async()=>{
    const c=claude({stop_reason:'schema_enforcement_failed'},good);assert.equal((await m.extract('x',input,c)).amount,5000);assert.equal(c.calls.length,2);
    await assert.rejects(m.extract('x',input,claude({stop_reason:'schema_enforcement_failed'})));
    await assert.rejects(m.extract('x',input,claude({stop_reason:'refusal'})));await assert.rejects(m.extract('x',input,claude({stop_reason:'max_tokens'})));
  });
  console.log(`PASS ${n} voice groups (fake services, not real speech)`);
})().catch(e=>{console.error(e);process.exitCode=1;});
