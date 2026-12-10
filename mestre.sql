-- Execute depois do schema.sql. Só um navegador pode ocupar o posto de Mestre.
create or replace function virar_mestre() returns void language plpgsql security definer set search_path=public as
$$ begin
 if auth.uid() is null then raise exception 'Sem sessão'; end if;
 perform pg_advisory_xact_lock(1);
 if exists(select 1 from profiles where role='operador' and id<>auth.uid()) then
  raise exception 'O posto de Mestre já está ocupado';
 end if;
 update profiles set role='operador', nome='Mestre' where id=auth.uid();
end $$;
revoke execute on function virar_mestre() from public, anon;
grant execute on function virar_mestre() to authenticated;
update profiles set nome='Mestre' where role='operador';
update profiles set role = 'agente' where role = 'operador';