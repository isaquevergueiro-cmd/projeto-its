import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Lida com o CORS do navegador
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    // Usamos a chave de serviço (Admin) para ignorar o RLS e podermos criar os perfis
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // 1. Pega e limpa o Token de Autorização
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Token de segurança não enviado." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const token = authHeader.replace("Bearer ", "");
    
    // 2. Valida quem está chamando a função
    const { data: { user: caller }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Sessão inválida ou expirada. Faça login novamente." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 3. Verifica no banco de dados se o chamador é um Admin/Master
    const { data: callerRoles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id);

    const roles = (callerRoles || []).map((r: any) => r.role);
    
    if (!roles.includes("admin") && !roles.includes("auditor_master")) {
      return new Response(JSON.stringify({ error: "Acesso negado: Apenas administradores podem gerenciar usuários." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 4. Executa as Ações
    const payload = await req.json();
    const { action } = payload;

    if (action === "create") {
      const { email, password, full_name, cpf, setor_id } = payload;

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name },
      });

      if (createError) throw createError;

      await supabaseAdmin.from("profiles").insert({
        user_id: newUser.user.id,
        full_name,
        email,
        cpf: cpf || null,
        setor_id: setor_id || null,
      });

      await supabaseAdmin.from("user_roles").insert({
        user_id: newUser.user.id,
        role: "colaborador",
      });

      return new Response(JSON.stringify({ user: newUser.user }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "update") {
      const { user_id, full_name, email, cpf, setor_id } = payload;

      if (email) {
        await supabaseAdmin.auth.admin.updateUserById(user_id, { email });
      }

      await supabaseAdmin
        .from("profiles")
        .update({ full_name, email, cpf, setor_id })
        .eq("user_id", user_id);

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "delete") {
      const { user_id } = payload;
      await supabaseAdmin.from("user_roles").delete().eq("user_id", user_id);
      await supabaseAdmin.from("profiles").delete().eq("user_id", user_id);
      await supabaseAdmin.auth.admin.deleteUser(user_id);

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Ação inválida" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});