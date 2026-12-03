create table public.inquiry_messages (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.inquiries (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index idx_inquiry_messages_inquiry_created
  on public.inquiry_messages (inquiry_id, created_at);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create function public.update_inquiry_on_message()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.inquiries
  set
    updated_at = now(),
    status = case
      when owner_id = new.sender_id and status = 'new' then 'replied'::public.inquiry_status
      else status
    end
  where id = new.inquiry_id;

  return new;
end;
$$;

create trigger update_inquiry_after_message
after insert on public.inquiry_messages
for each row execute function public.update_inquiry_on_message();

create function public.insert_initial_inquiry_message()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  insert into public.inquiry_messages (inquiry_id, sender_id, body)
  values (new.id, new.sender_id, new.message);

  return new;
end;
$$;

create trigger insert_initial_message_after_inquiry
after insert on public.inquiries
for each row execute function public.insert_initial_inquiry_message();

create function public.get_inquiry_block_status(target_inquiry_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inquiry_sender uuid;
  inquiry_owner uuid;
begin
  select sender_id, owner_id
  into inquiry_sender, inquiry_owner
  from public.inquiries
  where id = target_inquiry_id;

  if auth.uid() is null or inquiry_sender is null then
    return false;
  end if;

  if (
      auth.uid() <> inquiry_sender
      and auth.uid() <> inquiry_owner
      and not public.has_role('admin')
    ) then
    return false;
  end if;

  return exists (
    select 1
    from public.user_blocks
    where (blocker_id = inquiry_sender and blocked_id = inquiry_owner)
       or (blocker_id = inquiry_owner and blocked_id = inquiry_sender)
  );
end;
$$;

create function public.create_or_append_inquiry(
  target_listing_id uuid,
  target_owner_id uuid,
  first_message text,
  visit_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  actual_owner_id uuid;
  actual_listing_status public.listing_status;
  existing_inquiry_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if target_listing_id is null
    or target_owner_id is null
    or first_message is null
    or char_length(trim(first_message)) < 5
    or char_length(trim(first_message)) > 2000
    or current_user_id = target_owner_id
  then
    raise exception 'Invalid inquiry details' using errcode = '22023';
  end if;

  select owner_id, status
  into actual_owner_id, actual_listing_status
  from public.listings
  where id = target_listing_id
  for update;

  if actual_owner_id is null
    or actual_owner_id <> target_owner_id
    or actual_listing_status <> 'active'
  then
    raise exception 'Listing is not available for inquiries' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.user_blocks
    where (blocker_id = current_user_id and blocked_id = actual_owner_id)
       or (blocker_id = actual_owner_id and blocked_id = current_user_id)
  ) then
    raise exception 'Messaging is blocked between these users' using errcode = '42501';
  end if;

  select id
  into existing_inquiry_id
  from public.inquiries
  where listing_id = target_listing_id
    and sender_id = current_user_id
    and status <> 'closed'
  order by updated_at desc
  limit 1
  for update;

  if existing_inquiry_id is not null then
    update public.inquiries
    set
      requested_visit_date = coalesce(visit_at, requested_visit_date),
      status = case
        when visit_at is not null then 'visit_requested'::public.inquiry_status
        else status
      end
    where id = existing_inquiry_id;

    insert into public.inquiry_messages (inquiry_id, sender_id, body)
    values (existing_inquiry_id, current_user_id, trim(first_message));

    return existing_inquiry_id;
  end if;

  insert into public.inquiries (
    listing_id,
    sender_id,
    owner_id,
    message,
    requested_visit_date,
    status
  )
  values (
    target_listing_id,
    current_user_id,
    actual_owner_id,
    trim(first_message),
    visit_at,
    case
      when visit_at is not null then 'visit_requested'::public.inquiry_status
      else 'new'::public.inquiry_status
    end
  )
  returning id into existing_inquiry_id;

  return existing_inquiry_id;
end;
$$;

revoke all on function public.get_inquiry_block_status(uuid) from public;
grant execute on function public.get_inquiry_block_status(uuid) to authenticated;
revoke all on function public.create_or_append_inquiry(uuid, uuid, text, timestamptz) from public;
grant execute on function public.create_or_append_inquiry(uuid, uuid, text, timestamptz) to authenticated;

alter table public.inquiry_messages enable row level security;
alter table public.user_blocks enable row level security;

grant select, insert on public.inquiry_messages to authenticated;
grant select, insert, update, delete on public.user_blocks to authenticated;

create policy "Inquiry participants and admins read messages"
on public.inquiry_messages for select
to authenticated
using (
  public.has_role('admin')
  or exists (
    select 1
    from public.inquiries
    where inquiries.id = inquiry_messages.inquiry_id
      and (inquiries.sender_id = auth.uid() or inquiries.owner_id = auth.uid())
  )
);

create policy "Inquiry participants send messages when open and unblocked"
on public.inquiry_messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1
    from public.inquiries
    where inquiries.id = inquiry_messages.inquiry_id
      and inquiries.status <> 'closed'
      and (inquiries.sender_id = auth.uid() or inquiries.owner_id = auth.uid())
      and not public.get_inquiry_block_status(inquiries.id)
  )
);

create policy "Users read blocks they created"
on public.user_blocks for select
to authenticated
using (blocker_id = auth.uid());

create policy "Users block others as themselves"
on public.user_blocks for insert
to authenticated
with check (blocker_id = auth.uid());

create policy "Users update blocks they created"
on public.user_blocks for update
to authenticated
using (blocker_id = auth.uid())
with check (blocker_id = auth.uid());

create policy "Users remove blocks they created"
on public.user_blocks for delete
to authenticated
using (blocker_id = auth.uid());