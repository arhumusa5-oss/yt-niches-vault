// Optional Vercel Serverless Cloud Sync via Supabase Environment Variables
// If SUPABASE_URL and SUPABASE_ANON_KEY are configured in Vercel, /api/vault syncs automatically.
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseKey) {
    return res.status(200).json({ configured: false });
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json'
  };

  try {
    if (req.method === 'GET') {
      const r = await fetch(`${supabaseUrl}/rest/v1/niches_vault?id=eq.default&select=data`, { headers });
      if (!r.ok) throw new Error(await r.text());
      const rows = await r.json();
      const payload = rows?.[0]?.data || { categories: [], niches: [] };
      return res.status(200).json({ configured: true, ...payload });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const payload = {
        id: 'default',
        data: {
          categories: Array.isArray(body.categories) ? body.categories : [],
          niches: Array.isArray(body.niches) ? body.niches : []
        },
        updated_at: new Date().toISOString()
      };
      const r = await fetch(`${supabaseUrl}/rest/v1/niches_vault`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(payload)
      });
      if (!r.ok) throw new Error(await r.text());
      return res.status(200).json({ ok: true, configured: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
