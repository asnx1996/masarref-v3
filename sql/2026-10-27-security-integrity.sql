-- Apply AFTER all existing feature migrations and BEFORE deploying the new client.
-- Run first on a staging clone. This is not a replacement for auditing RLS.
-- All changes are transactional; original function definitions are retained.
begin;

create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;
create table if not exists backup.audit_20261027_functions (
  signature text primary key, definition text not null
);
insert into backup.audit_20261027_functions
select p.oid::regprocedure::text, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
  and p.proname in ('clear_month','edit_bill','add_expense','edit_expense',
    'delete_expense','save_budget','close_month','close_month_carry','unlock_month',
    'withdraw_fund','edit_withdrawal','delete_withdrawal','transfer_fund',
    'transfer_category','add_deposit','add_loan','return_debt','cancel_debt',
    'set_repay_category','set_period','set_budget_fixed','set_fund_closed',
    'add_bill','toggle_bill','delete_bill','copy_bills')
on conflict (signature) do nothing;

create or replace function public.lock_financial_household()
returns void language plpgsql security definer set search_path = public, pg_temp
as $function$
declare hh uuid := public.my_household();
begin
  if auth.uid() is null or hh is null then raise exception 'الدخول مطلوب'; end if;
  -- All financial writers for this household share the same transaction lock.
  -- Locking only inserts is too late: callers must lock BEFORE reading balances.
  perform pg_advisory_xact_lock(hashtextextended(hh::text, 20261027));
end
$function$;
revoke all on function public.lock_financial_household() from public, anon, authenticated;

create table if not exists public.expense_requests (
  household_id uuid not null references public.households(id) on delete cascade,
  request_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (household_id, request_id)
);
alter table public.expense_requests enable row level security;
revoke all on public.expense_requests from public, anon, authenticated;

create or replace function public.add_expense_once(
  p_request_id uuid, p_user_id uuid, p_household uuid,
  p_month text, p_date text, p_amount numeric,
  p_descr text default '', p_category text default '', p_debt_account text default ''
) returns uuid language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  hh uuid := public.my_household();
  body jsonb;
  previous public.expense_requests%rowtype;
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid()
     or hh is null or p_household is distinct from hh then
    raise exception 'الحساب أو العائلة تغيّرت؛ ارجع للحساب صاحب المصروف';
  end if;
  if p_request_id is null then raise exception 'معرف العملية مطلوب'; end if;
  if p_amount is null or p_amount <= 0 or p_amount::text in ('NaN','Infinity','-Infinity') then
    raise exception 'المبلغ لازم يكون موجب وصالح';
  end if;
  perform public.lock_financial_household();
  body := jsonb_build_object('month',p_month,'date',p_date,'amount',p_amount,
    'descr',coalesce(p_descr,''),'category',coalesce(p_category,''),
    'debt_account',coalesce(p_debt_account,''));
  select * into previous from public.expense_requests
    where household_id = hh and request_id = p_request_id;
  if found then
    if previous.user_id is distinct from auth.uid() or previous.payload is distinct from body then
      raise exception 'معرف العملية مستخدم لبيانات مختلفة؛ راجع سجل المصاريف';
    end if;
    return p_request_id; -- Also works after the period was locked or the expense deleted.
  end if;
  perform public.add_expense(p_month,p_date,p_amount,coalesce(p_descr,''),
    coalesce(p_category,''),coalesce(p_debt_account,''));
  insert into public.expense_requests(household_id,request_id,user_id,payload)
    values(hh,p_request_id,auth.uid(),body);
  return p_request_id;
end
$function$;
revoke all on function public.add_expense_once(uuid,uuid,uuid,text,text,numeric,text,text,text) from public, anon;
grant execute on function public.add_expense_once(uuid,uuid,uuid,text,text,numeric,text,text,text) to authenticated;

create or replace function public.clear_month(p_month text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $function$
declare hh uuid := public.my_household();
begin
  perform public.lock_financial_household();
  if exists(select 1 from public.budgets where household_id=hh and month=p_month and locked) then
    raise exception 'هذا الشهر مقفل، ما تكدر تفرّغه';
  end if;
  insert into public.budgets(household_id,month,salary1,salary2,locked)
  values(hh,p_month,0,0,false)
  on conflict(household_id,month) do update set salary1=0,salary2=0;
  delete from public.salaries where household_id=hh and month=p_month;
  delete from public.budget_incomes where household_id=hh and month=p_month;
  -- Preserve funds with movements, including their contribution; otherwise their
  -- recorded balance changes simply because the budget form was cleared.
  update public.categories c set amount=0
  where c.household_id=hh and c.month=p_month
    and not (c.type='save' and exists(select 1 from public.expenses e
      where e.household_id=hh and e.month=p_month and e.category=c.name));
  delete from public.categories c
  where c.household_id=hh and c.month=p_month and coalesce(c.carried,0)=0
    and not exists(select 1 from public.expenses e
      where e.household_id=hh and e.month=p_month and e.category=c.name);
end
$function$;

create or replace function public.edit_bill(p_id uuid,p_name text,p_amount numeric,p_due_day integer default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $function$
declare hh uuid := public.my_household(); v_month text;
begin
  perform public.lock_financial_household();
  if trim(coalesce(p_name,''))='' then raise exception 'اسم الفاتورة مطلوب'; end if;
  if p_amount is null or p_amount<0 or p_amount::text in ('NaN','Infinity','-Infinity') then
    raise exception 'مبلغ الفاتورة غير صالح';
  end if;
  if p_due_day is not null and (p_due_day<1 or p_due_day>31) then raise exception 'يوم الاستحقاق بين 1 و31'; end if;
  select month into v_month from public.bills where id=p_id and household_id=hh;
  if not found then raise exception 'الفاتورة غير موجودة'; end if;
  if exists(select 1 from public.budgets where household_id=hh and month=v_month and locked) then
    raise exception 'هذه الفترة مقفلة';
  end if;
  update public.bills set name=trim(p_name),amount=p_amount,due_day=p_due_day
  where id=p_id and household_id=hh;
end
$function$;

-- Preserve deployed business rules and overloads while adding the SAME lock to
-- every existing financial RPC. Abort rather than silently miss an unknown body.
do $migration$
declare f record; body text; definition text; prefix text;
begin
  if to_regprocedure('public.add_expense(text,text,numeric,text,text,text)') is null then
    raise exception 'Expected add_expense signature missing: inspect deployed schema first';
  end if;
  for f in
    select p.*, l.lanname from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace join pg_language l on l.oid=p.prolang
    where n.nspname='public' and p.prokind='f'
      and p.proname in ('add_expense','edit_expense','delete_expense','save_budget',
        'close_month','close_month_carry','unlock_month','withdraw_fund','edit_withdrawal',
        'delete_withdrawal','transfer_fund','transfer_category','add_deposit','add_loan',
        'return_debt','cancel_debt','set_repay_category','set_period','set_budget_fixed',
        'set_fund_closed','add_bill','toggle_bill','delete_bill','copy_bills')
  loop
    if position('audit-lock-20261027' in f.prosrc)>0 then continue; end if;
    if f.lanname<>'plpgsql' or not f.prosecdef or f.provolatile<>'v' then
      raise exception 'Review unsupported financial function before migration: %', f.oid::regprocedure;
    end if;
    prefix := E'begin\n  -- audit-lock-20261027\n  perform public.lock_financial_household();';
    if f.proname='close_month' then
      prefix := prefix || E'\n  if public.surplus_of(public.my_household(),p_month) <> 0 then\n    raise exception ''صفّر الباقي للصرف قبل إقفال الفترة'';\n  end if;';
    end if;
    body := regexp_replace(f.prosrc, '^begin[ \t]*\r?$', prefix, 'im');
    if body=f.prosrc then raise exception 'Unrecognized BEGIN in %',f.oid::regprocedure; end if;
    definition := replace(pg_get_functiondef(f.oid),f.prosrc,body);
    execute definition;
  end loop;
  -- Remove direct grants too, not just inherited PUBLIC execute privileges.
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in
      ('fund_balance','cat_rep','cat_avail','cat_wd','cat_spent','spend_total','surplus_of')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated',f.oid::regprocedure);
  end loop;
end
$migration$;

revoke all on function public.clear_month(text) from public, anon;
revoke all on function public.edit_bill(uuid,text,numeric,integer) from public, anon;
grant execute on function public.clear_month(text) to authenticated;
grant execute on function public.edit_bill(uuid,text,numeric,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
