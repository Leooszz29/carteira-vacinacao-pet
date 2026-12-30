create table if not exists public.pet_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default '',
  breed text not null default '',
  sex text not null default '',
  color text not null default '',
  birth_date date,
  microchip text not null default '',
  neutered text not null default '',
  allergies text not null default '',
  restrictions text not null default '',
  photo_path text,
  gallery_paths text[] not null default '{}',
  vet_name text not null default '',
  vet_phone text not null default '',
  vet_address text not null default '',
  emergency_name text not null default '',
  emergency_phone text not null default '',
  emergency_address text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.vaccines (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_profile_id uuid not null,
  name text not null,
  date date not null,
  next_date date not null,
  manufacturer text not null default '',
  clinic text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  foreign key (pet_profile_id, user_id)
    references public.pet_profiles(id, user_id) on delete cascade,
  check (next_date >= date)
);

create table if not exists public.medications (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_profile_id uuid not null,
  name text not null,
  dose text not null default '',
  date date not null,
  duration integer not null check (duration in (30, 60, 90)),
  notes text not null default '',
  created_at timestamptz not null default now(),
  foreign key (pet_profile_id, user_id)
    references public.pet_profiles(id, user_id) on delete cascade
);

create table if not exists public.weight_history (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_profile_id uuid not null,
  weight numeric(6, 2) not null check (weight > 0 and weight <= 500),
  date date not null,
  notes text not null default '',
  age text not null default '',
  created_at timestamptz not null default now(),
  foreign key (pet_profile_id, user_id)
    references public.pet_profiles(id, user_id) on delete cascade
);

create table if not exists public.medical_records (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_profile_id uuid not null,
  type text not null check (type in ('consultation', 'exam', 'note')),
  date date not null,
  title text not null,
  provider text not null default '',
  description text not null default '',
  created_at timestamptz not null default now(),
  foreign key (pet_profile_id, user_id)
    references public.pet_profiles(id, user_id) on delete cascade
);

create index if not exists vaccines_pet_profile_id_idx on public.vaccines(pet_profile_id);
create index if not exists medications_pet_profile_id_idx on public.medications(pet_profile_id);
create index if not exists weight_history_pet_profile_id_idx on public.weight_history(pet_profile_id);
create index if not exists medical_records_pet_profile_id_idx on public.medical_records(pet_profile_id);

alter table public.pet_profiles enable row level security;
alter table public.vaccines enable row level security;
alter table public.medications enable row level security;
alter table public.weight_history enable row level security;
alter table public.medical_records enable row level security;

grant select, insert, update, delete
  on public.pet_profiles, public.vaccines, public.medications, public.weight_history, public.medical_records
  to authenticated;

drop policy if exists "Users select own pet profile" on public.pet_profiles;
drop policy if exists "Users insert own pet profile" on public.pet_profiles;
drop policy if exists "Users update own pet profile" on public.pet_profiles;
drop policy if exists "Users delete own pet profile" on public.pet_profiles;
create policy "Users select own pet profile" on public.pet_profiles
  for select using (auth.uid() = user_id);
create policy "Users insert own pet profile" on public.pet_profiles
  for insert with check (auth.uid() = user_id);
create policy "Users update own pet profile" on public.pet_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own pet profile" on public.pet_profiles
  for delete using (auth.uid() = user_id);

drop policy if exists "Users select own vaccines" on public.vaccines;
drop policy if exists "Users insert own vaccines" on public.vaccines;
drop policy if exists "Users update own vaccines" on public.vaccines;
drop policy if exists "Users delete own vaccines" on public.vaccines;
create policy "Users select own vaccines" on public.vaccines
  for select using (auth.uid() = user_id);
create policy "Users insert own vaccines" on public.vaccines
  for insert with check (auth.uid() = user_id);
create policy "Users update own vaccines" on public.vaccines
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own vaccines" on public.vaccines
  for delete using (auth.uid() = user_id);

drop policy if exists "Users select own medications" on public.medications;
drop policy if exists "Users insert own medications" on public.medications;
drop policy if exists "Users update own medications" on public.medications;
drop policy if exists "Users delete own medications" on public.medications;
create policy "Users select own medications" on public.medications
  for select using (auth.uid() = user_id);
create policy "Users insert own medications" on public.medications
  for insert with check (auth.uid() = user_id);
create policy "Users update own medications" on public.medications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own medications" on public.medications
  for delete using (auth.uid() = user_id);

drop policy if exists "Users select own weight history" on public.weight_history;
drop policy if exists "Users insert own weight history" on public.weight_history;
drop policy if exists "Users update own weight history" on public.weight_history;
drop policy if exists "Users delete own weight history" on public.weight_history;
create policy "Users select own weight history" on public.weight_history
  for select using (auth.uid() = user_id);
create policy "Users insert own weight history" on public.weight_history
  for insert with check (auth.uid() = user_id);
create policy "Users update own weight history" on public.weight_history
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own weight history" on public.weight_history
  for delete using (auth.uid() = user_id);

drop policy if exists "Users select own medical records" on public.medical_records;
drop policy if exists "Users insert own medical records" on public.medical_records;
drop policy if exists "Users update own medical records" on public.medical_records;
drop policy if exists "Users delete own medical records" on public.medical_records;
create policy "Users select own medical records" on public.medical_records
  for select using (auth.uid() = user_id);
create policy "Users insert own medical records" on public.medical_records
  for insert with check (auth.uid() = user_id);
create policy "Users update own medical records" on public.medical_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own medical records" on public.medical_records
  for delete using (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pet-photos',
  'pet-photos',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read own pet photos" on storage.objects;
drop policy if exists "Users upload own pet photos" on storage.objects;
drop policy if exists "Users update own pet photos" on storage.objects;
drop policy if exists "Users delete own pet photos" on storage.objects;
create policy "Users read own pet photos" on storage.objects
  for select using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "Users upload own pet photos" on storage.objects
  for insert with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "Users update own pet photos" on storage.objects
  for update using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "Users delete own pet photos" on storage.objects
  for delete using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
