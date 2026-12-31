-- Senha da Área da Luana (hash), sessões e limite de tentativas.
alter table studio add column if not exists admin_hash text not null default '2415d86f0b574cbe43cb209f84c2c436:ae2448a417f6af2469e6ad94ce8575ebfce7f4b86fbb70c4b323ba53d5ec1a25';
create table if not exists admin_sessions (token_hash text primary key, expires_at timestamptz not null);
create table if not exists admin_attempts (id serial primary key, ip text not null, created_at timestamptz not null default now());
