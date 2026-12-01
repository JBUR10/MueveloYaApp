-- =====================================================================
-- Muévelo Ya · 026: rastreo de pedidos en tiempo real
-- ---------------------------------------------------------------------
-- Ejecutar UNA vez en Supabase > SQL Editor (es idempotente).
--  1) Tabla con la última ubicación del transportista por servicio.
--  2) RLS: solo el transportista asignado escribe (servicio aceptada /
--     en_curso); solo el cliente dueño (o admin) lee.
--  3) Al completar o cancelar el servicio la ubicación se BORRA.
--  4) Activa Realtime para la tabla.
-- =====================================================================
create table if not exists public.ubicaciones_servicio (
  servicio_id      uuid primary key references public.servicios (id) on delete cascade,
  transportista_id uuid not null references public.perfiles (id) on delete cascade,
  lat              double precision not null,
  lng              double precision not null,
  rumbo            double precision,
  actualizada_el   timestamptz not null default now()
);

alter table public.ubicaciones_servicio enable row level security;

drop policy if exists "ubicacion: transportista inserta" on public.ubicaciones_servicio;
create policy "ubicacion: transportista inserta" on public.ubicaciones_servicio
  for insert to authenticated
  with check (
    transportista_id = auth.uid()
    and exists (
      select 1 from public.servicios s
      where s.id = servicio_id
        and s.transportista_id = auth.uid()
        and s.estado in ('aceptada', 'en_curso')
    )
  );

drop policy if exists "ubicacion: transportista actualiza" on public.ubicaciones_servicio;
create policy "ubicacion: transportista actualiza" on public.ubicaciones_servicio
  for update to authenticated
  using (transportista_id = auth.uid())
  with check (
    transportista_id = auth.uid()
    and exists (
      select 1 from public.servicios s
      where s.id = servicio_id
        and s.transportista_id = auth.uid()
        and s.estado in ('aceptada', 'en_curso')
    )
  );

drop policy if exists "ubicacion: transportista lee" on public.ubicaciones_servicio;
create policy "ubicacion: transportista lee" on public.ubicaciones_servicio
  for select to authenticated using (transportista_id = auth.uid());

drop policy if exists "ubicacion: cliente lee" on public.ubicaciones_servicio;
create policy "ubicacion: cliente lee" on public.ubicaciones_servicio
  for select to authenticated
  using (
    exists (
      select 1 from public.servicios s
      where s.id = servicio_id
        and s.user_id = auth.uid()
        and s.estado in ('aceptada', 'en_curso')
    )
  );

drop policy if exists "ubicacion: admin lee" on public.ubicaciones_servicio;
create policy "ubicacion: admin lee" on public.ubicaciones_servicio
  for select to authenticated using (public.soy_admin());

-- Privacidad: al terminar el servicio ya no se conserva la ubicación.
create or replace function public.borrar_ubicacion_servicio()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.estado in ('completada', 'cancelada')
     or new.transportista_id is distinct from old.transportista_id then
    delete from public.ubicaciones_servicio where servicio_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_borrar_ubicacion_servicio on public.servicios;
create trigger trg_borrar_ubicacion_servicio
  after update of estado, transportista_id on public.servicios
  for each row execute function public.borrar_ubicacion_servicio();

-- Realtime (el cliente recibe cada movimiento sin recargar).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'ubicaciones_servicio'
  ) then
    alter publication supabase_realtime add table public.ubicaciones_servicio;
  end if;
end $$;
