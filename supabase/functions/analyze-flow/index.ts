import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { setores, its, dependencias } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build context for AI analysis
    const context = `
# Estrutura Organizacional

## Setores
${setores.map((s: any) => `- ${s.nome}: ${s.descricao || 'Sem descrição'}`).join('\n')}

## Instruções de Trabalho (ITs)
${its.map((it: any) => `
### ${it.codigo} - ${it.titulo}
- Setor Responsável: ${it.setor_responsavel?.nome || 'N/A'}
- Processo: ${it.processo?.nome || 'Nenhum'}
- Status: ${it.status}
- Descrição: ${it.descricao || 'Sem descrição'}
`).join('\n')}

## Dependências entre ITs
${dependencias?.length > 0 
  ? dependencias.map((d: any) => `- ${d.origem?.codigo} → ${d.destino?.codigo} (${d.tipo_relacao || 'referência'})`).join('\n')
  : 'Nenhuma dependência cadastrada'}
`;

    const systemPrompt = `Você é um especialista em gestão de processos e qualidade. Analise a estrutura de processos e instruções de trabalho fornecida e avalie:

1. **Coerência Geral**: As ITs estão bem distribuídas entre os setores?
2. **Lacunas**: Existem processos sem documentação adequada?
3. **Dependências**: As conexões entre ITs fazem sentido lógico?
4. **Oportunidades**: Sugestões para melhorar a organização.

REGRAS DE FORMATAÇÃO:
1. NÃO use emojis em nenhuma circunstância.
2. Use uma formatação limpa, profissional e direta ao ponto.
3. Evite redundâncias visuais como '***'.
4. Forneça uma análise concisa, formatada em markdown, com pontuação de 0-100 para cada critério.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: context },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns minutos." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes para análise com IA." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Erro ao conectar com a IA");
    }

    const data = await response.json();
    const analysis = data.choices?.[0]?.message?.content || "Não foi possível gerar a análise.";

    return new Response(JSON.stringify({ analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("analyze-flow error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
