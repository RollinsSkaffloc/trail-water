-- For a database that already ran schema.sql and migration 002.
-- Adds an optional flow measurement to reports: seconds to fill a 1 liter bottle.

alter table water_reports
  add column if not exists fill_seconds numeric
  check (fill_seconds > 0 and fill_seconds <= 3600);

-- A dry spring has no flow to report.
alter table water_reports
  add constraint dry_has_no_flow check (status <> 'dry' or fill_seconds is null);

-- New column goes last: "create or replace view" can only append columns.
create or replace view water_source_status with (security_invoker = true) as
select s.id, s.name, s.kind, s.lng, s.lat,
       r.status       as latest_status,
       r.observed_at  as latest_observed_at,
       r.note         as latest_note,
       r.fill_seconds as latest_fill_seconds
from water_sources s
left join lateral (
  select status, observed_at, note, fill_seconds
  from water_reports
  where source_id = s.id
  order by observed_at desc
  limit 1
) r on true
where s.usgs_id is not null and s.kind = 'spring';
