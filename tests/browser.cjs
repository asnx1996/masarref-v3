// Local-only Chromium smoke test. Supply PLAYWRIGHT_MODULE and CHROME_PATH if needed.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json',
  '.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+(p==='/'?'/index.html':decodeURIComponent(p)));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{
    const bytes=fs.readFileSync(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream',
      'Content-Security-Policy':"frame-ancestors 'none'",'X-Frame-Options':'DENY'});res.end(bytes);
  }catch(_){res.writeHead(404);res.end();}
});
let browser;
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const context=await browser.newContext();
  // No live Supabase requests are permitted in this test.
  await context.route('https://**/*',route=>route.abort());
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('#loginScreen.show').waitFor();
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
  console.log('PASS real browser startup and verified service worker installation');
  await page.goto(url+'/tests.html');
  await page.waitForFunction(()=>document.querySelector('#summary')?.classList.contains('ok'));
  assert.match(await page.locator('#summary').textContent(),/101/);
  console.log('PASS 101 core tests in Chromium DOM/localStorage');
  await page.goto(url);await page.locator('#loginScreen.show').waitFor();
  await context.setOffline(true);await page.reload();
  await page.locator('#loginScreen.show').waitFor();
  assert.equal(await page.evaluate(()=>typeof supabase.createClient),'function');
  console.log('PASS offline reload with local Supabase library');
  const queued=await page.evaluate(async()=>{
    session={userId:'11111111-1111-4111-8111-111111111111',hh:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',name:'Test'};
    state={month:'2026-10',ready:true,locked:false,expenses:[],debts:[],budget:{month:'2026-10',
      salaries:[{person:'Test',amount:100}],categories:[{name:'food',amount:100,carried:0,type:'spend'}],incomes:[]}};
    showApp();bumpData();render();
    const input=$('expAmount');
    for(const key of '1.5'){input.value+=key;input.dispatchEvent(new Event('input',{bubbles:true}));}
    input.dispatchEvent(new Event('blur'));
    const typed=input.value;
    $('expDesc').value='Offline smoke';$('expDate').value='2026-10-27';
    await $('btnAddExp').onclick();
    return {typed,items:offlineList(),input:input.value};
  });
  assert.equal(queued.typed,'1.5');assert.equal(queued.items.length,1);
  assert.equal(queued.items[0].amount,1.5);assert.equal(queued.input,'');
  console.log('PASS full render, decimal entry and durable offline submission');
  const clean=await page.evaluate(()=>{
    session={userId:'test-A',hh:'test-family'};
    state.budget={secret:'private'};
    modalOpen('<h2>Private expense</h2><input value="secret">');
    clearSessionView();
    return {session:session,budget:state.budget,modal:$('modal').classList.contains('show'),body:$('modalCard').textContent};
  });
  assert.equal(clean.session,null);assert.equal(clean.budget,null);assert.equal(clean.modal,false);assert.equal(clean.body,'');
  console.log('PASS logout clears modal and session data in real DOM');
  assert.deepEqual(errors,[]);
  await browser.close();server.close();
})().catch(async e=>{console.error(e.message);if(browser)await browser.close();server.close();process.exitCode=1;});
