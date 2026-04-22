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
    const { processo_id, analise_global = false } = await req.json()

    if (!processo_id && !analise_global) {
      return new Response(
        JSON.stringify({ error: 'Informe "processo_id" ou "analise_global: true".' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    step = 'Validando ANTHROPIC_API_KEY'
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!anthropicKey) throw new Error('ANTHROPIC_API_KEY não encontrada no Supabase Secrets.')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // =====================================================================
    // 1. CARREGAR PROCESSOS — limita a 40 + trunca descrições (redução tokens)
    // =====================================================================
    step = 'Carregando grafo de processos'
    const { data: todosProcessos, error: procError } = await supabaseAdmin
      .from('processos')
      .select(`id, nome, status, nivel_criticidade, intersetorial, envolve_financeiro,
               setor:setores!setor_id(nome)`)
      .order('created_at', { ascending: true })
      .limit(40)

    if (procError) throw new Error(`Erro ao carregar processos: ${procError.message}`)
    if (!todosProcessos || todosProcessos.length === 0) {
      return new Response(
        JSON.stringify({ alertas: [], redundancias: [], gaps: [], sugestoes: 'Nenhum processo cadastrado.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // =====================================================================
    // 2. CARREGAR CONEXÕES
    // =====================================================================
    step = 'Carregando conexões'
    const { data: todasConexoes } = await supabaseAdmin
      .from('processo_conexoes')
      .select('origem_id, destino_id')

    const conexoes = todasConexoes || []
    const processoIds = new Set(todosProcessos.map((p: any) => p.id))

    // =====================================================================
    // 3. REDUNDÂNCIAS VETORIAIS
    // =====================================================================
    step = 'Detectando redundâncias'
    const { data: redundanciasVetoriais } = await supabaseAdmin.rpc('detectar_redundancias', {
      similarity_threshold: 0.88,
      max_results: 10
    })

    const redundanciasFormatadas = (redundanciasVetoriais || []).map((r: any) => ({
      processo_a: r.processo_a_nome,
      processo_b: r.processo_b_nome,
      similaridade: `${(r.similarity * 100).toFixed(1)}%`
    }))

    // =====================================================================
    // 4. ANÁLISE ESTRUTURAL (GAPS + ILHAS)
    // =====================================================================
    step = 'Analisando estrutura do grafo'
    const gaps: string[] = []
    const ilhas: string[] = []

    // Detectar referências quebradas nas conexões
    for (const conexao of conexoes) {
      if (!processoIds.has(conexao.origem_id)) {
        gaps.push(`Conexão com origem inexistente: id=${conexao.origem_id}`)
      }
      if (!processoIds.has(conexao.destino_id)) {
        gaps.push(`Conexão com destino inexistente: id=${conexao.destino_id}`)
      }
    }

    // Detectar processos isolados (sem nenhuma conexão)
    const processosComConexao = new Set([
      ...conexoes.map((c: any) => c.origem_id),
      ...conexoes.map((c: any) => c.destino_id),
    ])
    for (const processo of todosProcessos) {
      if (!processosComConexao.has(processo.id)) {
        ilhas.push(`"${processo.nome}" (${(processo.setor as any)?.nome || 'N/A'}) — isolado`)
      }
    }

    step = 'Verificando processos sem ITs'
    const { data: itsComProcesso } = await supabaseAdmin
      .from('instrucoes_trabalho')
      .select('processo_id')
      .not('processo_id', 'is', null)

    const processosComIT = new Set((itsComProcesso || []).map((it: any) => it.processo_id))
    const processosAprovados = todosProcessos.filter((p: any) => p.status === 'aprovado')
    const processosOrfaos = processosAprovados
      .filter((p: any) => !processosComIT.has(p.id))
      .map((p: any) => `"${p.nome}" aprovado sem IT`)

    // =====================================================================
    // 4. PROMPT COMPACTO PARA CLAUDE
    // =====================================================================
    step = 'Chamando Claude para análise do grafo'

    const processoFoco = processo_id ? todosProcessos.find((p: any) => p.id === processo_id) : null

    // Mapa compacto: sem descrição, apenas metadados essenciais
    const mapaFormatado = todosProcessos.map((p: any) => {
      const temConexaoEntrada = conexoes.some((c: any) => c.destino_id === p.id)
      const temConexaoSaida = conexoes.some((c: any) => c.origem_id === p.id)
      return `[${p.status?.toUpperCase() || 'N/A'}] ${p.nome} | ${(p.setor as any)?.nome || 'N/A'} | ${p.nivel_criticidade}${p.envolve_financeiro ? ' | FIN' : ''}${temConexaoEntrada ? ' ←' : ''}${temConexaoSaida ? ' →' : ''}`
    }).join('\n')

    const systemPrompt = `Arquiteto Sênior de Governança e Processos (ISO 9001).
Retorne SOMENTE JSON com: saude_geral ("otima"|"boa"|"atencao"|"critica"), resumo_executivo (max 3 linhas), alertas (array: tipo, nivel, titulo, descricao, processos_envolvidos), redundancias (array: processo_a, processo_b, motivo), gaps (array: processo, problema, sugestao), sugestoes_priorizadas (array de strings).`

    const userContent = `${processoFoco ? `FOCO: ${processoFoco.nome}` : 'ANÁLISE GLOBAL'}

MAPA (${todosProcessos.length} processos):
${mapaFormatado}

GAPS: ${gaps.length > 0 ? gaps.join('\n') : 'Nenhum'}
ILHAS: ${ilhas.length > 0 ? ilhas.join('\n') : 'Nenhuma'}
SEM ITs: ${processosOrfaos.length > 0 ? processosOrfaos.join('\n') : 'Nenhum'}
REDUNDÂNCIAS: ${redundanciasFormatadas.length > 0 ? redundanciasFormatadas.map((r: any) => `${r.processo_a} ↔ ${r.processo_b} (${r.similaridade})`).join('\n') : 'Nenhuma'}`

    const claudeResp = await fetch('https://api.anthropic.com/v1/messages', {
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
      })
    })

    if (!claudeResp.ok) {
      const errText = await claudeResp.text()
      throw new Error(`Anthropic API error ${claudeResp.status}: ${errText}`)
    }

    const claudeData = await claudeResp.json()
    step = 'Parseando resposta do Claude'
    const rawText: string = claudeData.content?.[0]?.text ?? ''
    const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim()

    let analiseIA: any
    try {
      analiseIA = JSON.parse(cleaned)
    } catch (e: any) {
      throw new Error(`Falha ao parsear JSON: ${e.message}. Texto: "${cleaned.slice(0, 300)}"`)
    }

    return new Response(
      JSON.stringify({
        ...analiseIA,
        _metadata: {
          total_processos: todosProcessos.length,
          gaps_detectados: gaps.length,
          ilhas_detectadas: ilhas.length,
          redundancias_vetoriais: redundanciasFormatadas.length,
          processos_sem_it: processosOrfaos.length
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error(`[graph-analyze] ERRO [${step}]:`, error.message)
    return new Response(
      JSON.stringify({ error: error.message, failed_at_step: step }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
