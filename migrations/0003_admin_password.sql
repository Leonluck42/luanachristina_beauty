-- Senha da Área da Luana (hash), sessões e limite de tentativas.
alter table studio add column if not exists admin_hash text not null default '6d5c769b4d0ebf14a814a26dacb13dbd:f00ab71acb11210390e94b66b83e72c3ffbe0015e3a0a719c42ad0b7c2b03956';
create table if not exists admin_sessions (token_hash text primary key, expires_at timestamptz not null);
create table if not exists admin_attempts (id serial primary key, ip text not null, created_at timestamptz not null default now());
