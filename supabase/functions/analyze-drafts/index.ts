import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
}

const MODEL = 'claude-sonnet-4-6'

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const {
      titulo, descricao, objetivo, aplicacao, responsabilidade, passo_a_passo,
      processo_id
    } = await req.json()

    console.log(`[analyze-drafts] Analisando IT: "${titulo || 'Sem Título'}"`)

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!anthropicKey) {
      throw new Error('ANTHROPIC_API_KEY não encontrada no Supabase Secrets.')
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // =====================================================================
    // 1. RAG VETORIAL — limita a 2 resultados, 150 chars cada (redução de tokens)
    // =====================================================================
    let contextoVetorial = 'Nenhuma IT similar encontrada.'
    try {
      const geminiKey = Deno.env.get('GEMINI_API_KEY')
      if (geminiKey) {
        // Texto de busca compacto para economizar tokens no embedding
        const queryText = `${titulo}. ${(objetivo || '').slice(0, 200)}. ${(passo_a_passo || '').slice(0, 300)}`
        const embedResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'models/text-embedding-004', content: { parts: [{ text: queryText }] } })
          }
        )
        const embedData = await embedResp.json()
        if (embedData.embedding?.values) {
          const { data: similares } = await supabaseAdmin.rpc('match_documentos', {
            query_embedding: embedData.embedding.values,
            match_threshold: 0.80,
            match_count: 2,
            filtro_tipo: 'instrucoes_trabalho'
          })
          if (similares && similares.length > 0) {
            contextoVetorial = similares
              .map((s: any, i: number) => `[Similar ${i+1}] ${s.titulo}: ${(s.conteudo || '').slice(0, 150)}...`)
              .join('\n')
          }
        }
      }
    } catch (e: any) { console.warn('[RAG-V] Falhou, prosseguindo...', e.message) }

    // =====================================================================
    // 2. RAG GRAFO — máximo profundidade 2, resultado compacto
    // =====================================================================
    let contextoGrafo = 'Grafo não disponível.'
    if (processo_id) {
      try {
        const { data: cadeia } = await supabaseAdmin.rpc('get_graph_context', {
          root_processo_id: processo_id,
          max_depth: 2
        })
        if (cadeia && cadeia.length > 0) {
          contextoGrafo = cadeia
            .slice(0, 5) // max 5 nós no contexto
            .map((c: any) => `[N${c.depth}] ${c.nome} | ${c.setor_nome}`)
            .join('\n')
        }
      } catch (e: any) { console.warn('[RAG-G] Falhou, prosseguindo...', e.message) }
    }

    // =====================================================================
    // 3. CLAUDE SONNET — prompt compacto + token budget
    // =====================================================================
    const systemPrompt = `Auditor ISO 9001 Sênior. Analise a IT recebida com o contexto RAG fornecido.
Retorne SOMENTE JSON válido com exatamente estas chaves:
- status: "Aprovado" | "Alerta" | "Critico"
- risco_quebra_fluxo: "Sim" | "Não"
- conflito_it_existente: string — se não houver conflito retorne EXATAMENTE "Nenhum conflito detectado"
- motivo_risco: string explicando o diagnóstico
- tarefas_redundantes: array de strings (vazio se não houver)
- sugestao_melhoria: string com sugestão técnica ISO 9001
- texto_sugerido: string HTML com o passo a passo reescrito usando <p> e <ol>/<li> para numeração`

    // Trunca campos pesados para reduzir tokens de entrada
    const passoTruncado = (passo_a_passo || '').slice(0, 1500)
    const objetivoTruncado = (objetivo || '').slice(0, 500)

    const userContent = `IT: ${titulo}
OBJETIVO: ${objetivoTruncado}
PASSOS: ${passoTruncado}

CONTEXTO VETORIAL (ITs similares):
${contextoVetorial}

CONTEXTO GRAFO (fluxo conectado):
${contextoGrafo}`

    const anthropicResp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2500,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }]
      }),
    })

    if (!anthropicResp.ok) {
      const err = await anthropicResp.text()
      throw new Error(`Anthropic API error: ${err}`)
    }

    const data = await anthropicResp.json()
    let raw = data.content[0].text
    raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim()

    console.log(`[analyze-drafts] Análise concluída: "${titulo}"`)

    return new Response(raw, {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error: any) {
    console.error('[analyze-drafts] Erro:', error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
