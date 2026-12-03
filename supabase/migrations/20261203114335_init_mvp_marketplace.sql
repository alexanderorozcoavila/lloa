create type public.app_role as enum ('student', 'owner', 'sponsor', 'admin');
create type public.listing_type as enum ('room', 'studio', 'apartment');
create type public.listing_status as enum ('draft', 'active', 'paused', 'rented', 'removed');
create type public.inquiry_status as enum ('new', 'replied', 'visit_requested', 'closed');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  city text not null default 'Alcoy',
  phone text,
  avatar_url text,
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'deleted')),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  property_type public.listing_type not null,
  price_monthly numeric(10, 2) not null check (price_monthly >= 0),
  expenses_included boolean not null default false,
  expenses_detail text,
  deposit_amount numeric(10, 2) not null default 0 check (deposit_amount >= 0),
  city text not null default 'Alcoy',
  zone text,
  approx_lat double precision,
  approx_lng double precision,
  available_from date,
  min_stay_months integer not null default 1 check (min_stay_months > 0),
  capacity integer not null default 1 check (capacity > 0),
  is_furnished boolean not null default false,
  features jsonb not null default '{}'::jsonb,
  status public.listing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.listing_media (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  sort_order integer not null default 0,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(message) >= 5),
  requested_visit_date timestamptz,
  status public.inquiry_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_listings_search
  on public.listings (status, city, property_type, price_monthly);
create index idx_listings_owner_id on public.listings (owner_id);
create index idx_listing_media_listing_sort
  on public.listing_media (listing_id, sort_order);
create index idx_inquiries_sender_id on public.inquiries (sender_id);
create index idx_inquiries_owner_id on public.inquiries (owner_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger set_listings_updated_at
before update on public.listings
for each row execute function public.set_updated_at();

create trigger set_inquiries_updated_at
before update on public.inquiries
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', '')
    )
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'student');

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create function public.enable_user_role(target_role public.app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if target_role = 'admin' then
    raise exception 'Users cannot assign themselves the admin role'
      using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, role)
  values (auth.uid(), target_role)
  on conflict (user_id, role) do nothing;
end;
$$;

revoke all on function public.enable_user_role(public.app_role) from public;
grant execute on function public.enable_user_role(public.app_role) to authenticated;

create function public.has_role(check_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = check_role
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_media enable row level security;
alter table public.favorites enable row level security;
alter table public.inquiries enable row level security;

create policy "Active profiles or own profile are readable"
on public.profiles for select
to authenticated
using (account_status = 'active' or id = auth.uid());

create policy "Users update their own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "Users and admins read roles"
on public.user_roles for select
to authenticated
using (user_id = auth.uid() or public.has_role('admin'));

create policy "Active listings and owner or admin listings are readable"
on public.listings for select
to public
using (
  status = 'active'
  or (
    auth.uid() is not null
    and (owner_id = auth.uid() or public.has_role('admin'))
  )
);

create policy "Owners create their own listings"
on public.listings for insert
to authenticated
with check (owner_id = auth.uid() and public.has_role('owner'));

create policy "Owners or admins update listings"
on public.listings for update
to authenticated
using (owner_id = auth.uid() or public.has_role('admin'))
with check (owner_id = auth.uid() or public.has_role('admin'));

create policy "Owners or admins delete listings"
on public.listings for delete
to authenticated
using (owner_id = auth.uid() or public.has_role('admin'));

create policy "Listing media follows listing visibility"
on public.listing_media for select
to public
using (
  exists (
    select 1
    from public.listings
    where listings.id = listing_media.listing_id
      and (
        listings.status = 'active'
        or listings.owner_id = auth.uid()
        or public.has_role('admin')
      )
  )
);

create policy "Listing owners add media"
on public.listing_media for insert
to authenticated
with check (
  exists (
    select 1
    from public.listings
    where listings.id = listing_media.listing_id
      and listings.owner_id = auth.uid()
  )
);

create policy "Listing owners update media"
on public.listing_media for update
to authenticated
using (
  exists (
    select 1
    from public.listings
    where listings.id = listing_media.listing_id
      and listings.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.listings
    where listings.id = listing_media.listing_id
      and listings.owner_id = auth.uid()
  )
);

create policy "Listing owners delete media"
on public.listing_media for delete
to authenticated
using (
  exists (
    select 1
    from public.listings
    where listings.id = listing_media.listing_id
      and listings.owner_id = auth.uid()
  )
);

create policy "Users manage their own favorites"
on public.favorites for select
to authenticated
using (user_id = auth.uid());

create policy "Users add their own favorites"
on public.favorites for insert
to authenticated
with check (user_id = auth.uid());

create policy "Users update their own favorites"
on public.favorites for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Users delete their own favorites"
on public.favorites for delete
to authenticated
using (user_id = auth.uid());

create policy "Inquiry participants and admins read inquiries"
on public.inquiries for select
to authenticated
using (
  sender_id = auth.uid()
  or owner_id = auth.uid()
  or public.has_role('admin')
);

create policy "Users send inquiries for active listings"
on public.inquiries for insert
to authenticated
with check (
  sender_id = auth.uid()
  and sender_id <> owner_id
  and exists (
    select 1
    from public.listings
    where listings.id = inquiries.listing_id
      and listings.status = 'active'
      and listings.owner_id = inquiries.owner_id
  )
);

create policy "Inquiry participants update inquiries"
on public.inquiries for update
to authenticated
using (sender_id = auth.uid() or owner_id = auth.uid())
with check (
  (sender_id = auth.uid() or owner_id = auth.uid())
  and sender_id <> owner_id
  and exists (
    select 1
    from public.listings
    where listings.id = inquiries.listing_id
      and listings.owner_id = inquiries.owner_id
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict do nothing;

create policy "Public can read listing images"
on storage.objects for select
to public
using (bucket_id = 'listing-images');

create policy "Users upload listing images to their own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'listing-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users delete listing images from their own folder"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'listing-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);