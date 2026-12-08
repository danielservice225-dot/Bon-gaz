-- Remove seeded demonstration subscription plans.
delete from public.plans where is_demo = true;
alter table public.plans alter column is_demo set default false;
alter table public.transactions alter column is_demo set default false;
