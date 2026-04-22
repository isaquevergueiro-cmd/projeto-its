import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MODEL = 'claude-sonnet-4-6'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  let step = 'Iniciando'

  try {
    step = 'Lendo payload'
    const { query, tipo = 'todos', match_threshold = 0.70, match_count = 5 } = await req.json()

    if (!query || typeof query !== 'string' || query.trim().length < 3) {
      return new Response(
        JSON.stringify({ error: 'O campo "query" é obrigatório e deve ter pelo menos 3 caracteres.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    step = 'Validando chaves de API'
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
    if (!geminiApiKey) throw new Error('GEMINI_API_KEY não encontrada.')
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    // anthropicKey é opcional — apenas necessário para sugestão de padronização

    // =====================================================================
    // 1. EMBEDDING DA QUERY (mantém Gemini — serviço de embedding)
    // =====================================================================
    step = 'Gerando embedding da query'
    const embeddingResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'models/text-embedding-004',
          content: { parts: [{ text: query.trim().slice(0, 500) }] }
        })
      }
    )

    const embeddingData = await embeddingResponse.json()
    if (!embeddingResponse.ok || !embeddingData.embedding?.values) {
      throw new Error(`Falha ao gerar embedding: ${JSON.stringify(embeddingData?.error || embeddingData)}`)
    }
    const queryVector = embeddingData.embedding.values

    // =====================================================================
    // 2. BUSCA VETORIAL
    // =====================================================================
    step = 'Consultando banco vetorial'
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: resultados, error: dbError } = await supabaseAdmin.rpc('match_documentos', {
      query_embedding: queryVector,
      match_threshold: match_threshold,
      match_count: match_count,
      filtro_tipo: tipo
    })
    if (dbError) throw new Error(`Erro na busca vetorial: ${dbError.message}`)

    // =====================================================================
    // 3. SUGESTÃO DE PADRONIZAÇÃO COM CLAUDE (opcional)
    //    Só executa se anthropicKey estiver disponível E houver resultados
    // =====================================================================
    step = 'Gerando sugestão de padronização'
    let sugestao_padronizacao: string | null = null

    if (anthropicKey && resultados && resultados.length > 0) {
      // Contexto compacto: max 3 resultados, 150 chars cada
      const contexto = resultados.slice(0, 3).map((r: any, i: number) =>
        `[${i+1}] ${r.tipo_documento.toUpperCase()}: ${r.titulo} (${(r.similarity * 100).toFixed(0)}%)\n${(r.conteudo || '').slice(0, 150)}...`
      ).join('\n\n')

      const systemPrompt = `Especialista em ISO 9001 e padronização documental. Seja conciso (máx 2 parágrafos). Responda em português.`
      const userContent = `Query: "${query}"\n\nDocumentos similares:\n${contexto}\n\nAvalie: redundância, melhoria de linguagem ISO 9001, alertas terminológicos.`

      const claudeResp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 500,
          temperature: 0.3,
          system: systemPrompt,
          messages: [{ role: 'user', content: userContent }]
        })
      })

      if (claudeResp.ok) {
        const claudeData = await claudeResp.json()
        sugestao_padronizacao = claudeData.content?.[0]?.text ?? null
      }
    }

    return new Response(
      JSON.stringify({
        query,
        tipo_filtrado: tipo,
        total_encontrado: resultados?.length ?? 0,
        resultados: resultados ?? [],
        sugestao_padronizacao
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error(`[rag-search] ERRO [${step}]:`, error.message)
    return new Response(
      JSON.stringify({ error: error.message, failed_at_step: step }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
