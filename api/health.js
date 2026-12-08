export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    runtime: 'vercel-functions',
    supabaseUrlConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
}
