create table public.students (
 user_id uuid not null default auth.uid(), id uuid not null, record jsonb not null,
 revision integer not null default 1 check (revision > 0), updated_at timestamptz not null default now(),
 primary key (user_id,id)
);
alter table public.students enable row level security;
revoke all on public.students from anon, authenticated;
grant select, insert, update on public.students to authenticated;
create policy reserva_vip_owner on public.students for all to authenticated
using (user_id = (select auth.uid()) and (select auth.jwt()->>'email') = 'cristianhotz@hotmail.com')
with check (user_id = (select auth.uid()) and (select auth.jwt()->>'email') = 'cristianhotz@hotmail.com');
