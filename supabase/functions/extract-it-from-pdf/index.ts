import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MODEL = 'claude-sonnet-4-6'

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { pdfText } = await req.json();

    if (!pdfText) {
      throw new Error("Nenhum texto foi fornecido para extração.");
    }

    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");

    if (!anthropicKey) {
      console.warn("ANTHROPIC_API_KEY não encontrada. Usando extração por regex como fallback.");
      return fallbackRegexExtraction(pdfText);
    }

    // Limita o texto do PDF para reduzir tokens (12000 chars é suficiente para ITs)
    const textoCortado = pdfText.slice(0, 12000)

    const systemPrompt = `Especialista em ISO 9001:2015. Extraia campos de uma IT (Instrução de Trabalho) do texto de PDF fornecido.
Limpe artefatos de cabeçalho/rodapé/paginação. Não invente conteúdo ausente — retorne string vazia.
Retorne SOMENTE JSON válido: {"codigo":"","titulo":"","descricao":"","objetivo":"","aplicacao":"","responsabilidade":"","passo_a_passo":"","consideracoes_finais":""}`

    const userContent = `TEXTO DO PDF:\n${textoCortado}`

    const claudeResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2048,
        temperature: 0.1,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }]
      })
    });

    if (!claudeResponse.ok) {
      const errText = await claudeResponse.text();
      console.error("Anthropic API error:", errText);
      return fallbackRegexExtraction(pdfText);
    }

    const claudeData = await claudeResponse.json();
    const aiText = claudeData.content?.[0]?.text || "";

    const jsonMatch = aiText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("Claude não retornou JSON válido:", aiText);
      return fallbackRegexExtraction(pdfText);
    }

    const extracted = JSON.parse(jsonMatch[0]);

    const result = {
      codigo: extracted.codigo || "",
      titulo: extracted.titulo || "",
      descricao: extracted.descricao || "",
      objetivo: extracted.objetivo || "",
      aplicacao: extracted.aplicacao || "",
      responsabilidade: extracted.responsabilidade || "",
      passo_a_passo: extracted.passo_a_passo || "",
      consideracoes_finais: extracted.consideracoes_finais || "",
    };

    return new Response(JSON.stringify({ data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("extract-it-from-pdf error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido na extração" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// ============================================================================
// FALLBACK: Extração por Regex (caso a IA não esteja disponível)
// ============================================================================
function fallbackRegexExtraction(pdfText: string): Response {
  const codeMatch = pdfText.match(/IT[\.\-][A-Z0-9]+(?:\.[A-Z0-9]+)?/i);
  const codigo = codeMatch ? codeMatch[0].toUpperCase() : "";

  let titulo = "";
  const titleMatch1 = pdfText.match(/Instru[cç][aã]o de Trabalho\s*(?:[-–])?\s*([^\n]+)/i);
  if (titleMatch1) {
    titulo = titleMatch1[1];
  } else {
    const titleMatch2 = pdfText.match(/([^\n]+?)\s*(?:Vers[aã]o:|C[oó]digo:|P[aá]g\.)/i);
    if (titleMatch2) titulo = titleMatch2[1];
  }

  if (titulo) {
    titulo = titulo.split(/(?:Vers[aã]o:|C[oó]digo:|P[aá]g\.|[AÁ]rea:|Data de Aprova[cç][aã]o:|IT[\.\-][A-Z0-9]+)/i)[0];
    titulo = titulo.replace(/Instru[cç][aã]o de Trabalho\s*(?:[-–])?\s*/i, '').trim();
  }

  const getMatches = (regex: RegExp) => [...pdfText.matchAll(regex)];

  const regexCons = /(?:^|\n|\s)(?:\d+[\.\-]?\s*)?CONSIDERA[CÇ][OÕ]ES FINAIS/gi;
  const regexPasso = /(?:^|\n|\s)(?:\d+[\.\-]?\s*)?PASSO A PASSO/gi;
  const regexResp = /(?:^|\n|\s)(?:\d+[\.\-]?\s*)?RESPONSABILIDADE(?:S)?/gi;
  const regexApp = /(?:^|\n|\s)(?:\d+[\.\-]?\s*)?APLICA[CÇ][AÃ]O/gi;
  const regexObj = /(?:^|\n|\s)(?:\d+[\.\-]?\s*)?OBJETIVO/gi;

  const matchesCons = getMatches(regexCons);
  const idxCons = matchesCons.length > 0 ? matchesCons[matchesCons.length - 1].index! : -1;

  let idxPasso = -1;
  const matchesPasso = getMatches(regexPasso);
  for (let i = matchesPasso.length - 1; i >= 0; i--) {
    if (idxCons === -1 || matchesPasso[i].index! < idxCons) { idxPasso = matchesPasso[i].index!; break; }
  }

  let idxResp = -1;
  const matchesResp = getMatches(regexResp);
  for (let i = matchesResp.length - 1; i >= 0; i--) {
    if (idxPasso === -1 || matchesResp[i].index! < idxPasso) { idxResp = matchesResp[i].index!; break; }
  }

  let idxApp = -1;
  const matchesApp = getMatches(regexApp);
  for (let i = matchesApp.length - 1; i >= 0; i--) {
    if (idxResp === -1 || matchesApp[i].index! < idxResp) { idxApp = matchesApp[i].index!; break; }
  }

  let idxObj = -1;
  const matchesObj = getMatches(regexObj);
  for (let i = matchesObj.length - 1; i >= 0; i--) {
    if (idxApp === -1 || matchesObj[i].index! < idxApp) { idxObj = matchesObj[i].index!; break; }
  }

  const sliceText = (startIdx: number, endIdx: number, regex: RegExp) => {
    if (startIdx === -1) return "";
    let slice = endIdx !== -1 ? pdfText.substring(startIdx, endIdx) : pdfText.substring(startIdx);
    return slice.replace(regex, '').replace(/--- PAGE \d+ ---/gi, '').replace(/\n{3,}/g, '\n\n').trim();
  };

  const objetivo = sliceText(idxObj, idxApp, regexObj);
  const descricao = objetivo ? (objetivo.split(/[.;\n]/)[0]?.trim() || '').slice(0, 150) : "";

  const extracted = {
    codigo,
    titulo,
    descricao,
    objetivo: sliceText(idxObj, idxApp, regexObj),
    aplicacao: sliceText(idxApp, idxResp, regexApp),
    responsabilidade: sliceText(idxResp, idxPasso, regexResp),
    passo_a_passo: sliceText(idxPasso, idxCons, regexPasso),
    consideracoes_finais: sliceText(idxCons, -1, regexCons),
  };

  return new Response(JSON.stringify({ data: extracted }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
}
