-- Luana Christina Beauty: catálogo, agenda e dona do estúdio.

create table if not exists studio (
  id int primary key default 1 check (id = 1),
  owner_user_id text,
  name text not null default 'Luana Christina Beauty',
  city text not null default 'União da Vitória – PR',
  bio text not null default 'Maquiagem, cílios e sobrancelhas para realçar o que já é seu.',
  whatsapp text not null default '5542998606742',
  instagram text not null default 'https://www.instagram.com/luanachristina_beauty',
  open_time text not null default '09:00',
  close_time text not null default '18:00',
  work_days text not null default '2,3,4,5,6',
  closures text not null default '2027-01-01'
);

insert into studio (id) values (1) on conflict do nothing;

create table if not exists services (
  id serial primary key,
  name text not null,
  description text not null,
  price_cents int not null,
  duration_min int not null,
  active boolean not null default true,
  sort_order int not null default 0
);

insert into services (name, description, price_cents, duration_min, sort_order)
select * from (values
  ('Maquiagem', 'Para festas, ensaios, eventos e aquele dia em que você quer se sentir especial.', 18000, 90, 1),
  ('Cílios', 'Extensão para um olhar mais marcado, no estilo que combina com você.', 22000, 120, 2),
  ('Sobrancelhas', 'Desenho e cuidado que respeitam o formato do seu rosto.', 7000, 45, 3)
) as seed(name, description, price_cents, duration_min, sort_order)
where not exists (select 1 from services);

create table if not exists appointments (
  id serial primary key,
  service_id int not null references services (id),
  client_name text not null,
  client_phone text not null,
  starts_at text not null,
  notes text not null default '',
  status text not null default 'agendado',
  created_at timestamptz not null default now()
);

create index if not exists appointments_starts_idx on appointments (starts_at);
