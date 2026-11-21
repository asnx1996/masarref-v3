-- ============================================================
--  تاريخ تعديل الميزانية + تاريخ إضافة الراتب
-- ------------------------------------------------------------
--  budgets.saved_at  : آخر مرة انحفظت الميزانية (save_budget)
--  budgets.salary_at : آخر مرة تغيّر مبلغ الراتب — يعني «شوكت
--                      استلمت الراتب وضفته»، ومنه نقترح تاريخ التثبيت.
--  ينضبطن بـtrigger على أعمدة الراتب، فما نحتاج نعيد كتابة
--  save_budget. set_period/set_budget_fixed ما يلمسون salary1/2
--  فما يحرّكون التاريخ.
--  load_month يرجّعهم savedAt / salaryAt.
--  إضافة بس (أعمدة nullable) — آمن على البيانات الموجودة.
-- ============================================================

begin;

alter table public.budgets add column if not exists saved_at  timestamptz;
alter table public.budgets add column if not exists salary_at timestamptz;

create or replace function public.budgets_touch_saved()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if tg_op = 'INSERT' then
    if coalesce(new.salary1, 0) <> 0 or coalesce(new.salary2, 0) <> 0 then
      new.saved_at  := coalesce(new.saved_at, now());
      new.salary_at := coalesce(new.salary_at, now());
    end if;
    return new;
  end if;
  -- UPDATE OF salary1, salary2: يشتغل كل ما save_budget/clear_month يحفظ
  new.saved_at := now();
  if new.salary1 is distinct from old.salary1 or new.salary2 is distinct from old.salary2 then
    new.salary_at := case when coalesce(new.salary1,0) = 0 and coalesce(new.salary2,0) = 0
                          then null else now() end;
  end if;
  return new;
end $function$;

drop trigger if exists budgets_touch_saved_ins on public.budgets;
create trigger budgets_touch_saved_ins before insert on public.budgets
  for each row execute function public.budgets_touch_saved();

drop trigger if exists budgets_touch_saved_upd on public.budgets;
create trigger budgets_touch_saved_upd before update of salary1, salary2 on public.budgets
  for each row execute function public.budgets_touch_saved();

create or replace function public.load_month(p_month text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  hh uuid := my_household();
  b  budgets%rowtype;
begin
  if hh is null then raise exception 'الدخول مطلوب'; end if;
  select * into b from budgets where household_id = hh and month = p_month;

  return jsonb_build_object(
    'budget', jsonb_build_object(
      'month',     p_month,
      'title',     b.title,
      'startDate', b.start_date,
      'endDate',   b.end_date,
      'fixedDate', b.fixed_date,
      'savedAt',   b.saved_at,
      'salaryAt',  b.salary_at,
      'salary1',   coalesce(b.salary1, 0),
      'salary2',   coalesce(b.salary2, 0),
      'locked',    coalesce(b.locked, false),
      'salaries', coalesce((
        select jsonb_agg(jsonb_build_object('person', s.person, 'amount', s.amount) order by s.sort)
        from salaries s where s.household_id = hh and s.month = p_month
      ), '[]'::jsonb),
      'categories', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', c.name, 'amount', c.amount, 'carried', c.carried,
          'type', c.type, 'goal', c.goal, 'closed', coalesce(c.closed, false)
        ) order by c.name)
        from categories c where c.household_id = hh and c.month = p_month
      ), '[]'::jsonb),
      'incomes', coalesce((
        select jsonb_agg(jsonb_build_object('desc', i.descr, 'amount', i.amount))
        from budget_incomes i where i.household_id = hh and i.month = p_month
      ), '[]'::jsonb)
    ),
    'expenses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'month', e.month, 'date', e.date, 'amount', e.amount,
        'desc', e.descr, 'category', e.category,
        'by', coalesce(pr.display_name, e.by_name),
        'byId', e.user_id,
        'linkId', e.link_id,
        'kind', coalesce(e.kind, 'spend')
      ) order by e.created_at desc)
      from expenses e
      left join profiles pr on pr.id = e.user_id
      where e.household_id = hh and e.month = p_month
    ), '[]'::jsonb),
    'debts', '[]'::jsonb
  );
end $function$;

commit;
