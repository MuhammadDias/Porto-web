/**
 * Salin semua file Storage (gambar project, avatar, dll) dari Supabase cloud ke self-hosted.
 *
 * Jalankan dari root repo (butuh node_modules, sudah ada @supabase/supabase-js):
 *   OLD_SUPABASE_URL=https://<ref>.supabase.co \
 *   OLD_SERVICE_ROLE_KEY=<service_role key cloud> \
 *   NEW_SUPABASE_URL=http://127.0.0.1:8000 \
 *   NEW_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY dari /opt/supabase/docker/.env> \
 *   node deploy/scripts/migrate-storage.mjs
 *
 * Aman dijalankan ulang (upsert).
 */
import { createClient } from '@supabase/supabase-js';

const env = (k) => {
  const v = process.env[k];
  if (!v) {
    console.error(`❌ Env ${k} belum di-set`);
    process.exit(1);
  }
  return v;
};

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const oldSb = createClient(env('OLD_SUPABASE_URL'), env('OLD_SERVICE_ROLE_KEY'), opts);
const newSb = createClient(env('NEW_SUPABASE_URL'), env('NEW_SERVICE_ROLE_KEY'), opts);

async function listAll(bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await oldSb.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) files.push(...(await listAll(bucket, path))); // folder
      else files.push({ path, mimetype: item.metadata?.mimetype });
    }
    if (data.length < 1000) break;
  }
  return files;
}

const { data: buckets, error } = await oldSb.storage.listBuckets();
if (error) throw error;

let copied = 0;
let failed = 0;
for (const b of buckets) {
  const { error: getErr } = await newSb.storage.getBucket(b.id);
  if (getErr) {
    const { error: createErr } = await newSb.storage.createBucket(b.id, { public: b.public });
    if (createErr) throw createErr;
    console.log(`🪣 Bucket dibuat: ${b.id}`);
  }

  const files = await listAll(b.id);
  console.log(`📂 ${b.id}: ${files.length} file`);
  for (const f of files) {
    try {
      const { data: blob, error: dlErr } = await oldSb.storage.from(b.id).download(f.path);
      if (dlErr) throw dlErr;
      const { error: upErr } = await newSb.storage
        .from(b.id)
        .upload(f.path, blob, { upsert: true, contentType: f.mimetype || blob.type });
      if (upErr) throw upErr;
      copied++;
      console.log(`   ✅ ${f.path}`);
    } catch (e) {
      failed++;
      console.error(`   ❌ ${f.path}: ${e.message}`);
    }
  }
}

console.log(`\nSelesai: ${copied} file tersalin, ${failed} gagal.`);
process.exit(failed ? 1 : 0);
