-- For a database that already ran the original schema.sql.
-- Limits water sources and reports to USGS springs.

alter table water_sources add column if not exists usgs_id text unique;  -- NHD PERMANENT_IDENTIFIER

-- The app only sees USGS springs (earlier OpenStreetMap rows have no usgs_id and drop out).
create or replace view water_source_status with (security_invoker = true) as
select s.id, s.name, s.kind, s.lng, s.lat,
       r.status      as latest_status,
       r.observed_at as latest_observed_at,
       r.note        as latest_note
from water_sources s
left join lateral (
  select status, observed_at, note
  from water_reports
  where source_id = s.id
  order by observed_at desc
  limit 1
) r on true
where s.usgs_id is not null and s.kind = 'spring';

-- Reports can only be attached to a USGS spring, enforced by the database.
drop policy if exists "signed-in users post reports" on water_reports;
create policy "reports only on USGS springs" on water_reports
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from water_sources s
      where s.id = source_id and s.usgs_id is not null and s.kind = 'spring'
    )
  );

-- Optional cleanup of old OpenStreetMap rows (also deletes any reports on them):
-- delete from water_sources where usgs_id is null;
