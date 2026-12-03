insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '10000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'propietario.alcoy@example.com',
  extensions.crypt('LloaOwner123!', extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"email":"propietario.alcoy@example.com","email_verified":true,"full_name":"Marta Soler","phone_verified":false,"sub":"10000000-0000-4000-8000-000000000001"}'::jsonb,
  now() - interval '180 days',
  now()
)
on conflict (id) do nothing;

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values (
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '{"sub":"10000000-0000-4000-8000-000000000001","email":"propietario.alcoy@example.com","email_verified":false}'::jsonb,
  'email',
  now(),
  now(),
  now()
)
on conflict (provider_id, provider) do nothing;

insert into public.user_roles (user_id, role)
values ('10000000-0000-4000-8000-000000000001', 'owner')
on conflict (user_id, role) do nothing;

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '10000000-0000-4000-8000-000000000002',
  'authenticated',
  'authenticated',
  'admin@lloa.local',
  extensions.crypt('LloaAdmin123!', extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"email":"admin@lloa.local","email_verified":true,"full_name":"Administrador LLOA","phone_verified":false,"sub":"10000000-0000-4000-8000-000000000002"}'::jsonb,
  now(),
  now()
)
on conflict (id) do nothing;

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values (
  '10000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  '{"sub":"10000000-0000-4000-8000-000000000002","email":"admin@lloa.local","email_verified":true}'::jsonb,
  'email',
  now(),
  now(),
  now()
)
on conflict (provider_id, provider) do nothing;

insert into public.user_roles (user_id, role)
values ('10000000-0000-4000-8000-000000000002', 'admin')
on conflict (user_id, role) do nothing;

insert into public.listings (
  id,
  owner_id,
  title,
  description,
  property_type,
  price_monthly,
  expenses_included,
  expenses_detail,
  deposit_amount,
  city,
  zone,
  approx_lat,
  approx_lng,
  available_from,
  min_stay_months,
  capacity,
  is_furnished,
  features,
  status,
  created_at
)
values
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Habitación luminosa junto a la universidad',
    'Habitación amueblada con escritorio y buena conexión, a pocos minutos del campus.',
    'room',
    320,
    true,
    'Agua, electricidad e internet incluidos.',
    320,
    'Alcoy',
    'Zona Universidad',
    38.7025,
    -0.4761,
    '2027-01-15',
    5,
    1,
    true,
    '{"wifi":true,"equipped_kitchen":true,"washing_machine":true,"elevator":false,"heating":true,"desk":true}'::jsonb,
    'active',
    now() - interval '1 day'
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'Estudio independiente en el Centro',
    'Estudio tranquilo y amueblado, con cocina equipada y comercios a pie de calle.',
    'studio',
    610,
    false,
    'Suministros según consumo.',
    610,
    'Alcoy',
    'Centro',
    38.6989,
    -0.4737,
    '2027-02-01',
    6,
    1,
    true,
    '{"wifi":true,"equipped_kitchen":true,"washing_machine":true,"elevator":true,"heating":true,"desk":true}'::jsonb,
    'active',
    now() - interval '2 days'
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'Piso compartido en Santa Rosa',
    'Piso amplio con zonas comunes cuidadas y habitación disponible para estudiante.',
    'apartment',
    450,
    false,
    'Gastos no incluidos; se reparten entre residentes.',
    450,
    'Alcoy',
    'Santa Rosa',
    38.6960,
    -0.4655,
    '2027-01-10',
    4,
    3,
    true,
    '{"wifi":true,"equipped_kitchen":true,"washing_machine":true,"elevator":true,"heating":false,"desk":true}'::jsonb,
    'active',
    now() - interval '3 days'
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'Habitación económica en el Ensanche',
    'Habitación sencilla y cómoda con acceso cercano a transporte y servicios locales.',
    'room',
    260,
    true,
    'Internet incluido; resto de gastos incluidos hasta consumo razonable.',
    260,
    'Alcoy',
    'Ensanche',
    38.6941,
    -0.4743,
    '2027-01-01',
    3,
    1,
    false,
    '{"wifi":true,"equipped_kitchen":false,"washing_machine":true,"elevator":false,"heating":true,"desk":false}'::jsonb,
    'active',
    now() - interval '4 days'
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'Apartamento amueblado en Zona Norte',
    'Apartamento con luz natural, ascensor y espacio de trabajo para una estancia cómoda.',
    'apartment',
    750,
    false,
    'Suministros aparte.',
    750,
    'Alcoy',
    'Zona Norte',
    38.7073,
    -0.4749,
    '2027-03-01',
    8,
    2,
    true,
    '{"wifi":false,"equipped_kitchen":true,"washing_machine":true,"elevator":true,"heating":true,"desk":true}'::jsonb,
    'active',
    now() - interval '5 days'
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    'Estudio práctico en Santa Rosa',
    'Estudio funcional con cocina equipada y buena conexión con el centro de Alcoy.',
    'studio',
    540,
    true,
    'Agua e internet incluidos.',
    540,
    'Alcoy',
    'Santa Rosa',
    38.6952,
    -0.4668,
    '2027-01-20',
    5,
    1,
    true,
    '{"wifi":true,"equipped_kitchen":true,"washing_machine":false,"elevator":false,"heating":true,"desk":true}'::jsonb,
    'active',
    now() - interval '6 days'
  )
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  property_type = excluded.property_type,
  price_monthly = excluded.price_monthly,
  expenses_included = excluded.expenses_included,
  expenses_detail = excluded.expenses_detail,
  deposit_amount = excluded.deposit_amount,
  city = excluded.city,
  zone = excluded.zone,
  approx_lat = excluded.approx_lat,
  approx_lng = excluded.approx_lng,
  available_from = excluded.available_from,
  min_stay_months = excluded.min_stay_months,
  capacity = excluded.capacity,
  is_furnished = excluded.is_furnished,
  features = excluded.features,
  status = excluded.status,
  created_at = excluded.created_at;
