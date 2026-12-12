create table profiles(id uuid primary key references auth.users on delete cascade,
  email text, nome text, role text not null default 'agente' check (role in ('agente','operador')));
create table grupos(id int primary key check (id between 1 and 4), nome text, simbolo text, cor text, descricao text);
insert into grupos values
 (1,'Círculo Rubro','◉','#a3222b','Culto de sacrifícios.'),
 (2,'Arquivo Cinza','▣','#8d8d8d','Traficantes de saber proibido.'),
 (3,'Vigília Oca','☾','#6c5a9c','Seita ligada a desaparecimentos.'),
 (4,'Sindicato do Véu','✠','#a8803a','Crime organizado ocultista.');
create sequence registro_seq;
create table personagens(id uuid primary key default gen_random_uuid(), numero text unique,
  dono uuid not null default auth.uid() references profiles on delete cascade,
  status text not null default 'rascunho' check (status in ('rascunho','pendente','aprovado','rejeitado','arquivado')),
  grupo_id int references grupos, ameaca text, dados jsonb not null default '{}', criado timestamptz default now());
create table observacoes(id bigint generated always as identity primary key,
  personagem uuid references personagens on delete cascade, texto text not null, criado timestamptz default now());
create table historico(id bigint generated always as identity primary key,
  personagem uuid, numero text, autor uuid, acao text, criado timestamptz default now());

create function is_op() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='operador') $$;

create function novo_usuario() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,email,nome) values(new.id,new.email,new.raw_user_meta_data->>'nome'); return new; end $$;
create trigger t_user after insert on auth.users for each row execute function novo_usuario();

create function protege() returns trigger language plpgsql security definer set search_path=public as
$$ begin
 if tg_op='INSERT' then new.numero := 'OP-'||to_char(now(),'YYYY')||'-'||lpad(nextval('registro_seq')::text,5,'0');
 else new.numero := old.numero; new.dono := old.dono; new.criado := old.criado; end if;
 return new; end $$;
create trigger t_protege before insert or update on personagens for each row execute function protege();

create function audita() returns trigger language plpgsql security definer set search_path=public as
$$ declare r personagens; a text;
begin
 if tg_op='DELETE' then r:=old; a:='excluído';
 else r:=new;
  if tg_op='INSERT' then a:='criado';
  elsif new.status<>old.status then a:=old.status||' → '||new.status;
  elsif is_op() and auth.uid()<>new.dono then a:='editado pelo operador';
  end if;
 end if;
 if a is not null then insert into historico(personagem,numero,autor,acao) values(r.id,r.numero,auth.uid(),a); end if;
 return null; end $$;
create trigger t_audita after insert or update or delete on personagens for each row execute function audita();

alter table profiles enable row level security;
alter table grupos enable row level security;
alter table personagens enable row level security;
alter table observacoes enable row level security;
alter table historico enable row level security;
grant select on profiles, historico to authenticated;
grant select, update on grupos to authenticated;
grant select, insert, update, delete on personagens to authenticated;
grant select, insert on observacoes to authenticated;

create policy a on profiles for select to authenticated using (id=auth.uid() or is_op());
create policy a on grupos for select to authenticated using (true);
create policy b on grupos for update to authenticated using (is_op());
create policy s on personagens for select to authenticated using (dono=auth.uid() or is_op());
create policy i on personagens for insert to authenticated with check (dono=auth.uid() and status='rascunho');
create policy u on personagens for update to authenticated
 using (is_op() or (dono=auth.uid() and status in ('rascunho','rejeitado')))
 with check (is_op() or (dono=auth.uid() and status in ('rascunho','pendente','rejeitado')));
create policy d on personagens for delete to authenticated
 using (is_op() or (dono=auth.uid() and status in ('rascunho','rejeitado')));
create policy a on observacoes for all to authenticated using (is_op()) with check (is_op());
create policy a on historico for select to authenticated using (is_op());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('fotos','fotos',false,5242880,'{image/jpeg,image/png,image/webp}');
create policy fotos_i on storage.objects for insert to authenticated
 with check (bucket_id='fotos' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_op()));
create policy fotos_s on storage.objects for select to authenticated
 using (bucket_id='fotos' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_op()));
