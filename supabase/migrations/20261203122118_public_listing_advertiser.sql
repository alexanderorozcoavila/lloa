create function public.get_public_listing_advertiser(target_listing_id uuid)
returns table (
  display_name text,
  member_since timestamptz,
  active_listings_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when profiles.account_status = 'active'
        then coalesce(nullif(btrim(profiles.full_name), ''), 'Propietario de LLOA')
      else 'Anunciante de LLOA'
    end as display_name,
    case
      when profiles.account_status = 'active' then profiles.created_at
      else listings.created_at
    end as member_since,
    case
      when profiles.account_status = 'active' then (
        select count(*)
        from public.listings as active_listings
        where active_listings.owner_id = listings.owner_id
          and active_listings.status = 'active'
      )
      else 0
    end as active_listings_count
  from public.listings
  left join public.profiles on profiles.id = listings.owner_id
  where listings.id = target_listing_id
    and listings.status = 'active';
$$;

revoke all on function public.get_public_listing_advertiser(uuid) from public;
grant execute on function public.get_public_listing_advertiser(uuid) to anon, authenticated;