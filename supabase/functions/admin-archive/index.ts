import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Client } from "https://deno.land/x/postgres@v0.17.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    const convId = url.searchParams.get('conv');
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) return new Response("Unauthorized", { status: 401 });

    // 1. Verify caller is Super Admin
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response("Unauthorized", { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('roles(level)').eq('id', user.id).single();
    if (!profile || profile.roles?.level < 3) return new Response("Forbidden", { status: 403 });

    // 2. Connect to Neon
    const client = new Client(Deno.env.get("NEON_DATABASE_URL"));
    await client.connect();

    if (action === 'conversations') {
      const result = await client.queryObject(`SELECT * FROM admin_get_conversations()`);
      await client.end();
      return new Response(JSON.stringify({ data: result.rows }), { headers: { "Content-Type": "application/json" } });
    }

    if (action === 'messages') {
      const result = await client.queryObject(`SELECT * FROM admin_get_messages($1)`, [convId]);
      await client.end();
      return new Response(JSON.stringify({ data: result.rows }), { headers: { "Content-Type": "application/json" } });
    }

    if (action === 'download') {
      await client.queryObject(`INSERT INTO admin_download_logs (admin_email, conversation_id) VALUES ($1, $2)`, [user.email, convId]);
      await client.end();
      return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
    }

    await client.end();
    return new Response("Invalid action", { status: 400 });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
