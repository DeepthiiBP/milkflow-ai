create type public.app_role as enum ('owner','staff','customer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
create index user_roles_user_idx on public.user_roles(user_id);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Read own or owner reads all profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'owner')));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Read own or owner reads all roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'owner')));

-- New user: profile + role (first user becomes owner, rest customers)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email);
  if not exists (select 1 from public.user_roles where role = 'owner') then
    insert into public.user_roles (user_id, role) values (new.id, 'owner');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'customer');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Owner changes a user's role
create or replace function public.set_user_role(_user_id uuid, _role public.app_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'owner') then raise exception 'Only the owner can change roles'; end if;
  if _user_id = auth.uid() then raise exception 'You cannot change your own role'; end if;
  delete from public.user_roles where user_id = _user_id;
  insert into public.user_roles (user_id, role) values (_user_id, _role);
end $$;
revoke execute on function public.set_user_role(uuid, public.app_role) from public, anon;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  area text not null,
  phone text not null default '',
  daily_litres numeric(4,1) not null default 1,
  status text not null default 'active',
  customer_user_id uuid,
  staff_user_id uuid,
  created_at timestamptz not null default now()
);
create index households_customer_idx on public.households(customer_user_id);
create index households_staff_idx on public.households(staff_user_id);
grant select, insert, update, delete on public.households to authenticated;
grant all on public.households to service_role;
alter table public.households enable row level security;
create policy "View households" on public.households for select to authenticated
  using ((select public.has_role((select auth.uid()), 'owner')) or customer_user_id = (select auth.uid()) or staff_user_id = (select auth.uid()));
create policy "Owner inserts households" on public.households for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'owner')));
create policy "Owner updates households" on public.households for update to authenticated
  using ((select public.has_role((select auth.uid()), 'owner')));
create policy "Owner deletes households" on public.households for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'owner')));

-- Customer pause/resume
create or replace function public.set_household_status(_household_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _status not in ('active','paused') then raise exception 'Invalid status'; end if;
  update public.households set status = _status
  where id = _household_id and (customer_user_id = auth.uid() or public.has_role(auth.uid(),'owner'));
  if not found then raise exception 'Not allowed'; end if;
end $$;
revoke execute on function public.set_household_status(uuid, text) from public, anon;
grant execute on function public.set_household_status(uuid, text) to authenticated;

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  delivery_date date not null default current_date,
  litres numeric(4,1) not null,
  status text not null default 'delivered',
  delivered_by uuid,
  delivered_at timestamptz not null default now(),
  unique (household_id, delivery_date)
);
create index deliveries_date_idx on public.deliveries(delivery_date);
grant select, insert, update, delete on public.deliveries to authenticated;
grant all on public.deliveries to service_role;
alter table public.deliveries enable row level security;
create policy "View deliveries" on public.deliveries for select to authenticated
  using ((select public.has_role((select auth.uid()), 'owner'))
    or household_id in (select id from public.households where customer_user_id = (select auth.uid()) or staff_user_id = (select auth.uid())));
create policy "Record deliveries" on public.deliveries for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'owner'))
    or household_id in (select id from public.households where staff_user_id = (select auth.uid())));
create policy "Update deliveries" on public.deliveries for update to authenticated
  using ((select public.has_role((select auth.uid()), 'owner'))
    or household_id in (select id from public.households where staff_user_id = (select auth.uid())));
create policy "Owner deletes deliveries" on public.deliveries for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'owner')));

insert into public.households (id, name, address, area, phone, daily_litres, status) values
 ('10000000-0000-0000-0000-000000000001','Ramesh Gowda','12, 4th Cross, Saraswathipuram','Saraswathipuram','98450 11223',1.0,'active'),
 ('10000000-0000-0000-0000-000000000002','Lakshmi Narayan','45, Kalidasa Road, VV Mohalla','VV Mohalla','98860 22334',2.0,'active'),
 ('10000000-0000-0000-0000-000000000003','Anitha Shetty','8, 2nd Main, Kuvempunagar','Kuvempunagar','99001 33445',1.5,'active'),
 ('10000000-0000-0000-0000-000000000004','Mohammed Iqbal','221, Udayagiri Main Road','Udayagiri','97411 44556',1.0,'paused'),
 ('10000000-0000-0000-0000-000000000005','Suresh Rao','67, JP Nagar 3rd Stage','JP Nagar','96320 55667',0.5,'active'),
 ('10000000-0000-0000-0000-000000000006','Kavya Prasad','19, Gokulam 3rd Stage','Gokulam','94480 66778',1.0,'active'),
 ('10000000-0000-0000-0000-000000000007','Venkatesh Iyer','33, Jayalakshmipuram 1st Cross','Jayalakshmipuram','90080 77889',2.5,'active'),
 ('10000000-0000-0000-0000-000000000008','Deepa Hegde','5, Vijayanagar 2nd Stage','Vijayanagar','93412 88990',1.0,'paused');

insert into public.deliveries (household_id, delivery_date, litres, status, delivered_at)
select h.id, d::date, h.daily_litres, 'delivered', d + interval '6 hours'
from public.households h
cross join generate_series(date_trunc('month', current_date) - interval '1 month', current_date - interval '1 day', interval '1 day') d
where not (h.status = 'paused' and d >= current_date - interval '10 days');