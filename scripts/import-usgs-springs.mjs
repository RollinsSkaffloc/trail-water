// Imports springs/seeps from the USGS National Hydrography Dataset (the data behind the USGS topo map).
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/import-usgs-springs.mjs [south west north east]
// Default area: Superstition Wilderness region.
const [south, west, north, east] = process.argv.slice(2).length === 4
  ? process.argv.slice(2).map(Number)
  : [33.3, -111.6, 33.62, -111.05];

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY (your secret key, sb_secret_..., or the legacy service_role key; keep it off the client).');
  process.exit(1);
}

// NHD "Point" layer. FTYPE 458 = Spring/Seep.
const NHD_QUERY = 'https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/0/query';
const PAGE = 1000;

const features = [];
for (let offset = 0; ; offset += PAGE) {
  const params = new URLSearchParams({
    where: 'FTYPE=458',
    geometry: `${west},${south},${east},${north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'PERMANENT_IDENTIFIER,GNIS_NAME',
    returnGeometry: 'true',
    outSR: '4326',
    orderByFields: 'OBJECTID',
    resultOffset: String(offset),
    resultRecordCount: String(PAGE),
    f: 'geojson',
  });
  const res = await fetch(`${NHD_QUERY}?${params}`);
  if (!res.ok) throw new Error(`USGS error ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`USGS error: ${JSON.stringify(body.error)}`);
  features.push(...(body.features ?? []));
  if ((body.features ?? []).length < PAGE) break;
}

const rows = features
  .map((f) => {
    const [lng, lat] = f.geometry?.coordinates ?? [];
    if (lng == null || lat == null) return null;
    // Property names can come back in any case.
    const p = Object.fromEntries(Object.entries(f.properties ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    return {
      usgs_id: p.permanent_identifier || `nhd_${lng.toFixed(5)}_${lat.toFixed(5)}`,
      name: p.gnis_name || null,
      kind: 'spring',
      lng,
      lat,
    };
  })
  .filter(Boolean);

console.log(`Found ${rows.length} USGS springs. Uploading...`);
for (let i = 0; i < rows.length; i += 500) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/water_sources?on_conflict=usgs_id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      // Legacy service_role keys are JWTs and go in Authorization too.
      // New sb_secret_ keys are not JWTs: send them in apikey only.
      ...(SUPABASE_SERVICE_KEY.startsWith('eyJ') && { Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` }),
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(rows.slice(i, i + 500)),
  });
  if (!r.ok) throw new Error(`Supabase error ${r.status}: ${await r.text()}`);
}
console.log('Done.');
