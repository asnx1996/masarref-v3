// Optional dependency: @electric-sql/pglite (installed outside the repository).
// Tests actual migration SQL against an isolated PostgreSQL fixture, never production.
const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const db=new PGlite();
const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222';
const H='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', J='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const Q='33333333-3333-4333-8333-333333333333';
let count=0;
async function check(name,fn){await fn();count++;console.log('PASS '+name);}
async function scalar(sql,params=[]){return Object.values((await db.query(sql,params)).rows[0])[0];}
function definition(file,name){
  const s=read(file),a=s.indexOf('create or replace function public.'+name+'('),b=s.indexOf('$function$;',a);
  assert(a>=0&&b>a,name);return s.slice(a,b+'$function$;'.length);
}
(async()=>{
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('test.user_id',true),'')::uuid $$;
    create table households(id uuid primary key);
    create table profiles(id uuid primary key,household_id uuid,display_name text,is_admin boolean default false);
    create function public.my_household() returns uuid language sql stable security definer as $$
      select household_id from public.profiles where id=auth.uid() $$;
    create table budgets(household_id uuid,month text,salary1 numeric default 0,salary2 numeric default 0,
      locked boolean default false,title text,start_date text,end_date text,fixed_date text,primary key(household_id,month));
    create table categories(household_id uuid,month text,name text,amount numeric default 0,carried numeric default 0,
      type text,goal numeric default 0,closed boolean default false,primary key(household_id,month,name));
    create table salaries(household_id uuid,month text,person text,amount numeric,sort integer);
    create table budget_incomes(household_id uuid,month text,descr text,amount numeric);
    create table expenses(id uuid primary key default gen_random_uuid(),household_id uuid,month text,date text,
      amount numeric,descr text,category text,by_name text,kind text,link_id uuid,user_id uuid,created_at timestamptz default now());
    create table bills(id uuid primary key default gen_random_uuid(),household_id uuid,month text,name text,amount numeric,due_day integer);
    create function public.add_expense(p_month text,p_date text,p_amount numeric,p_descr text,p_category text,p_debt_account text)
    returns uuid language plpgsql security definer as $function$
    declare hh uuid:=public.my_household(); v uuid;
begin
      if hh is null then raise exception 'login required'; end if;
      if exists(select 1 from budgets where household_id=hh and month=p_month and locked) then
        raise exception 'period locked'; end if;
      insert into expenses(household_id,month,date,amount,descr,category,kind)
      values(hh,p_month,p_date,p_amount,p_descr,p_category,'spend') returning id into v;
      return v;
    end $function$;
    insert into auth.users values('${A}'),('${B}');
    insert into households values('${H}'),('${J}');
    insert into profiles(id,household_id,display_name) values('${A}','${H}','A'),('${B}','${J}','B');
    select set_config('test.user_id','${A}',false);
    insert into budgets(household_id,month) values('${H}','2026-10');
    insert into salaries values('${H}','2026-10','A',100,0);
    insert into categories(household_id,month,name,amount,carried,type) values
      ('${H}','2026-10','food',100,0,'spend'),('${H}','2026-10','fund',0,100,'save');
  `);
  for(const [file,name] of [
    ['sql/fund-simplify-advance.sql','fund_balance'],
    ['sql/advance-repay-from-category.sql','cat_rep'],
    ['sql/advance-repay-from-category.sql','cat_spent'],
    ['sql/advance-repay-from-category.sql','spend_total'],
    ['sql/withdrawal-covers-allocation.sql','cat_wd'],
    ['sql/advance-covers-next-allocation.sql','cat_avail'],
    ['sql/fund-simplify-advance.sql','surplus_of'],
    ['sql/fund-withdraw-kind.sql','withdraw_fund'],
    ['sql/advance-covers-next-allocation.sql','close_month']
  ]) await db.exec(definition(file,name));
  await db.exec('grant execute on function public.fund_balance(uuid,text,text) to authenticated');
  const migration=read('sql/2026-10-27-security-integrity.sql');
  await check('Migration installs and can be reapplied',async()=>{await db.exec(migration);await db.exec(migration);});
  const call=(q=Q,user=A,hh=H,amount=10)=>db.query(
    'select public.add_expense_once($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [q,user,hh,'2026-10','2026-10-27',amount,'test','food','']);
  await check('Same request writes exactly one expense, even after period locks',async()=>{
    await call();await call();assert.equal(await scalar('select count(*)::int from expenses'),1);
    await db.exec(`update budgets set locked=true where household_id='${H}'`);
    await call();assert.equal(await scalar('select count(*)::int from expenses'),1);
    await db.exec(`update budgets set locked=false where household_id='${H}'`);
  });
  await check('Cross-account and cross-household queued requests rejected',async()=>{
    await assert.rejects(call(Q,B,H));await assert.rejects(call(Q,A,J));
    assert.equal(await scalar('select count(*)::int from expenses'),1);
  });
  await check('Changed payload and nonfinite/negative amounts rejected',async()=>{
    await assert.rejects(call(Q,A,H,11));await assert.rejects(call(Q,A,H,-1));
    await assert.rejects(call(Q,A,H,'NaN'));await assert.rejects(call(Q,A,H,'Infinity'));
  });
  await check('Rejected expense rolls back its request record',async()=>{
    await db.exec(`update budgets set locked=true where household_id='${H}'`);
    await assert.rejects(call('44444444-4444-4444-8444-444444444444'));
    assert.equal(await scalar('select count(*)::int from expense_requests'),1);
    await db.exec(`update budgets set locked=false where household_id='${H}'`);
  });
  await check('Internal helpers and outbox inaccessible to ordinary roles',async()=>{
    assert.equal(await scalar("select has_function_privilege('authenticated','public.fund_balance(uuid,text,text)','execute')"),false);
    assert.equal(await scalar("select has_table_privilege('authenticated','public.expense_requests','select')"),false);
    assert.equal(await scalar("select has_function_privilege('anon','public.add_expense_once(uuid,uuid,uuid,text,text,numeric,text,text,text)','execute')"),false);
  });
  await check('Actual financial RPC bodies contain lock before balance reads',async()=>{
    for(const name of ['withdraw_fund','close_month','add_expense']){
      const body=await scalar('select prosrc from pg_proc where proname=$1',[name]);
      assert.match(body,/audit-lock-20261027/);assert.match(body,/perform public.lock_financial_household\(\)/);
    }
  });
  await check('Direct close RPC enforces zero remaining funds',async()=>{
    await assert.rejects(db.query("select public.close_month('2026-10')"));
    assert.equal(await scalar(`select locked from budgets where household_id='${H}' and month='2026-10'`),false);
  });
  await check('Actual withdrawal rejects an overdraw',async()=>{
    await db.query("select public.withdraw_fund('2026-10','2026-10-27',80,'test','fund','','food','cover')");
    await assert.rejects(db.query("select public.withdraw_fund('2026-10','2026-10-27',80,'test','fund','','food','cover')"));
    assert.equal(Number(await scalar(`select public.fund_balance('${H}','2026-10','fund')`)),20);
  });
  await check('Clear removes salaries but preserves funds with movements and zero carry',async()=>{
    await db.exec(`insert into categories(household_id,month,name,amount,carried,type)
      values('${H}','2026-10','new-fund',50,0,'save');
      insert into expenses(household_id,month,date,amount,category,kind)
      values('${H}','2026-10','2026-10-27',10,'new-fund','fund_plain');`);
    await db.query("select public.clear_month('2026-10')");
    assert.equal(await scalar('select count(*)::int from salaries'),0);
    assert.equal(Number(await scalar(`select public.fund_balance('${H}','2026-10','new-fund')`)),40);
    assert.equal(await scalar("select count(*)::int from categories where name='food'"),1);
  });
  await check('Bill editing rejects locked periods and negative amounts',async()=>{
    const id=await scalar(`insert into bills(household_id,month,name,amount) values('${H}','2026-10','test',10) returning id`);
    await assert.rejects(db.query('select public.edit_bill($1,$2,$3,$4)',[id,'test',-1,1]));
    await db.exec(`update budgets set locked=true where household_id='${H}'`);
    await assert.rejects(db.query('select public.edit_bill($1,$2,$3,$4)',[id,'test',20,1]));
  });
  console.log(`PASS ${count} PostgreSQL fixture groups (not production or concurrent-connection tests)`);
  await db.close();
})().catch(async e=>{console.error(e.message);await db.close();process.exitCode=1;});
