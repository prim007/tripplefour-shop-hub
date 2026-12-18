import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { wholesaleBankingResponse } from "../_shared/wholesale-banking.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response(null, { status: 405, headers });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !key) throw new Error("Missing configuration");
    const authorization = req.headers.get("Authorization") ?? "";
    const client = createClient(url, key, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await wholesaleBankingResponse(
      async () => {
        if (!authorization.toLowerCase().startsWith("bearer ")) return null;
        const { data, error } = await client.auth.getUser();
        return error ? null : data.user?.id ?? null;
      },
      async (userId) => {
        const { data, error } = await client.from("wholesale_partners")
          .select("user_id").eq("user_id", userId).maybeSingle();
        if (error) throw new Error("Partner lookup failed");
        return Boolean(data);
      },
    );
    return new Response(JSON.stringify(result.body), { status: result.status, headers });
  } catch {
    return new Response(JSON.stringify({ error: "Banking details unavailable. Please retry." }), {
      status: 503, headers,
    });
  }
});