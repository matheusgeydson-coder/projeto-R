-- Execute depois do schema.sql. Só o operador consegue preencher ou alterar o agente redator.
alter table personagens add column if not exists agente text;
create or replace function protege() returns trigger language plpgsql security definer set search_path=public as
$$ begin
 if tg_op='INSERT' then
  new.numero := 'OP-'||to_char(now(),'YYYY')||'-'||lpad(nextval('registro_seq')::text,5,'0');
  if not is_op() then new.agente := null; end if;
 else
  new.numero := old.numero; new.dono := old.dono; new.criado := old.criado;
  if not is_op() then new.agente := old.agente; end if;
 end if;
 return new; end $$;
