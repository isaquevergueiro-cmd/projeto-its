import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MODEL = 'claude-sonnet-4-6'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  let step = 'Iniciando Função'

  try {
    step = 'Lendo Payload'
    const body = await req.json()
    const { formData } = body

    step = 'Validando chaves de API'
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!anthropicKey) throw new Error('ANTHROPIC_API_KEY não configurada no Supabase Secrets.')

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
    if (!geminiApiKey) throw new Error('GEMINI_API_KEY não configurada no Supabase Secrets.')

    step = 'Iniciando Supabase Admin'
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // =====================================================================
    // 1. GERAR EMBEDDING (mantém Gemini — único serviço de embedding)
    // =====================================================================
    step = 'Gerando embedding (Gemini)'
    const inputText = `${formData.nome}. ${(formData.descricao || '').slice(0, 300)}`

    const embeddingResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: { parts: [{ text: inputText }] } })
      }
    )

    const embeddingData = await embeddingResponse.json()
    if (embeddingData.error) throw new Error(`Embedding error: ${embeddingData.error.message}`)

    const vector = embeddingData.embedding?.values
    if (!vector) throw new Error(`Vetor não gerado: ${JSON.stringify(embeddingData)}`)

    // =====================================================================
    // 2. RAG VETORIAL — max 3 similares
    // =====================================================================
    step = 'Buscando processos similares (RAG vetorial)'
    const { error: dbError } = await supabaseAdmin.rpc('match_processos', {
      query_embedding: vector,
      match_threshold: 0.75,
      match_count: 3
    })
    if (dbError) throw new Error(`Erro na busca vetorial: ${dbError.message}`)

    // =====================================================================
    // 3. CONTEXTO DE GRAFO — max profundidade 2
    // =====================================================================
    step = 'Buscando contexto de grafo'
    let contextoCadeia = 'Nenhum processo vizinho.'

    if (formData.id) {
      const { data: cadeia, error: graphError } = await supabaseAdmin.rpc('get_graph_context', {
        root_processo_id: formData.id,
        max_depth: 2
      })
      if (!graphError && cadeia?.length > 0) {
        contextoCadeia = cadeia
          .slice(0, 5)
          .map((c: any) => `[N${c.depth}] ${c.nome} (${c.setor_nome || 'N/A'}, ${c.status})`)
          .join('\n')
      }
    } else {
      let anterior = 'Nenhum', proximo = 'Nenhum'
      if (formData.processo_anterior_id && formData.processo_anterior_id !== 'none') {
        const { data } = await supabaseAdmin.from('processos').select('nome').eq('id', formData.processo_anterior_id).single()
        if (data) anterior = data.nome
      }
      if (formData.processo_proximo_id && formData.processo_proximo_id !== 'none') {
        const { data } = await supabaseAdmin.from('processos').select('nome').eq('id', formData.processo_proximo_id).single()
        if (data) proximo = data.nome
      }
      contextoCadeia = `Anterior: ${anterior} → Novo: ${formData.nome} → Próximo: ${proximo}`
    }

    // Mapa global compacto (max 25 processos, descrição truncada)
    step = 'Buscando mapa global'
    const { data: mapaGlobal } = await supabaseAdmin
      .from('processos')
      .select('nome, setor:setores(nome)')
      .eq('status', 'aprovado')
      .limit(25)
    const mapaFormatado = mapaGlobal
      ? mapaGlobal.map(p => `- ${p.nome} (${(p.setor as any)?.nome || 'N/A'})`).join('\n')
      : 'Nenhum processo mapeado.'

    // =====================================================================
    // 4. ANÁLISE COM CLAUDE SONNET
    // =====================================================================
    step = 'Chamando Claude para avaliação'

    const systemPrompt = `Arquiteto e Auditor Sênior de Governança Corporativa.
Avalie o processo e retorne SOMENTE JSON com: status ("aprovado"|"rejeitado"|"alerta"), motivo (string), redundancia_detectada (bool), sugestao_criticidade ("baixo"|"medio"|"alto"|null), sugestoes_texto: {nova_descricao, novas_responsabilidades}, pontos_melhoria (array).`

    // Regras que variam conforme o tipo de processo
    const regraSetorial = !formData.intersetorial
      ? 'REGRA OBRIGATÓRIA — PROCESSO SETORIAL: Este processo NÃO é intersetorial. JAMAIS exija, sugira ou mencione "setores afetados", "descricao_responsabilidades de outros setores" ou qualquer campo de responsabilidade intersetorial. Avaliar isso seria incorreto e trava o fluxo do usuário.'
      : 'Processo intersetorial: verifique se os setores envolvidos e responsabilidades estão claros.'

    const userContent = `PROCESSO: ${formData.nome}
TIPO: ${formData.intersetorial ? 'INTERSETORIAL' : 'SETORIAL (escopo restrito a um único setor)'}
DESCRIÇÃO: ${(formData.descricao || '').slice(0, 400)}
CRITICIDADE: ${formData.nivel_criticidade} | FINANCEIRO: ${formData.envolve_financeiro ? 'Sim' : 'Não'}
${formData.intersetorial ? `RESPONSABILIDADES INTERSETORIAIS: ${(formData.descricao_responsabilidades || 'N/A').slice(0, 200)}` : ''}

CADEIA: ${contextoCadeia}
MAPA GLOBAL: ${mapaFormatado}

ATUALIZAÇÃO: ${formData.is_update ? 'SIM — NÃO exija alteração de predecessores/sucessores' : 'NÃO'}
FEEDBACK ANTERIOR: ${formData.previous_evaluation ? JSON.stringify(formData.previous_evaluation).slice(0, 400) : 'Nenhum'}

REGRAS:
1) ${regraSetorial}
2) Se adotou sugestão do feedback anterior, aprove sem criar novas exigências textuais.
3) Processo financeiro exige criticidade "alto".
4) Descrição vaga em criação nova → rejeite com sugestão de texto corrigido.`

    const claudeResp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 800,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }]
      })
    })

    if (!claudeResp.ok) {
      const errMsg = await claudeResp.text()
      throw new Error(`Anthropic API error: ${errMsg}`)
    }

    step = 'Parseando resposta do Claude'
    const claudeData = await claudeResp.json()
    const rawText: string = claudeData.content?.[0]?.text ?? ''
    const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim()

    let aiResult: any
    try {
      aiResult = JSON.parse(cleaned)
    } catch (parseError: any) {
      throw new Error(`Falha ao parsear resposta: ${parseError.message}. Texto: "${cleaned.slice(0, 200)}"`)
    }

    return new Response(JSON.stringify(aiResult), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200
    })

  } catch (error: any) {
    console.error(`[evaluate-process] ERRO [${step}]:`, error.message)
    return new Response(JSON.stringify({
      error: true,
      message: error.message,
      failed_at_step: step
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
  }
})
