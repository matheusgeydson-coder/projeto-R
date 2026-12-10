-- Execute depois do schema.sql. Fichas de agentes: 'player' (jogadores) e 'npc' (catalogados pelo Mestre).
create table agentes(id uuid primary key default gen_random_uuid(), numero text unique,
  dono uuid not null default auth.uid() references profiles on delete cascade,
  tipo text not null default 'player' check (tipo in ('player','npc')),
  dados jsonb not null default '{}', criado timestamptz default now());
create sequence agente_seq;
create function protege_agente() returns trigger language plpgsql security definer set search_path=public as
$$ begin
 if tg_op='INSERT' then
  new.numero := 'AG-'||to_char(now(),'YYYY')||'-'||lpad(nextval('agente_seq')::text,5,'0');
  if not is_op() then new.tipo := 'player'; end if;
 else new.numero:=old.numero; new.dono:=old.dono; new.criado:=old.criado; new.tipo:=old.tipo; end if;
 return new; end $$;
create trigger t_agente before insert or update on agentes for each row execute function protege_agente();
alter table agentes enable row level security;
grant select, insert, update, delete on agentes to authenticated;
create policy s on agentes for select to authenticated using (dono=auth.uid() or is_op());
create policy i on agentes for insert to authenticated with check (dono=auth.uid());
create policy u on agentes for update to authenticated using (dono=auth.uid() or is_op()) with check (dono=auth.uid() or is_op());
create policy d on agentes for delete to authenticated using (dono=auth.uid() or is_op());
