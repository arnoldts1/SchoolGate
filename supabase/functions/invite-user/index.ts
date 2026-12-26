import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

  const { data: profile } = await supabase
    .from('user_profile')
    .select('staff_role')
    .eq('id', user.id)
    .maybeSingle();
  if (profile?.staff_role !== 'administrator') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: corsHeaders });
  }

  const { email, role } = await req.json();
  if (!email || !['administrator', 'leader', 'gate_operator', 'student'].includes(role)) {
    return new Response(JSON.stringify({ error: 'Invalid invitation' }), { status: 400, headers: corsHeaders });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: corsHeaders });

  if (data.user) {
    await admin.from('user_profile').update({
      staff_role: role,
      role: role === 'administrator' ? 'admin' : 'user',
    }).eq('id', data.user.id);
  }

  return new Response(JSON.stringify({ invited: true }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
