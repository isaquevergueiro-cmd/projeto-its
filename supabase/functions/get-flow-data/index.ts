import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Não autenticado.')

    const body = await req.json().catch(() => ({}))
    const viewType = body?.viewType || 'todos'
    const selectedSectors = body?.selectedSectors || []

    const jwt = authHeader.replace('Bearer ', '').trim()
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: { user } } = await supabaseAdmin.auth.getUser(jwt)
    if (!user) throw new Error('Usuário inválido.')

    const { data: roleData } = await supabaseAdmin.from('user_roles').select('role').eq('user_id', user.id).maybeSingle()
    const role = roleData?.role || 'colaborador'

    const isHighLevel = ['admin', 'auditor_master', 'controle_qualidade'].includes(role)

    // ==========================================
    // 1. BUSCAR PROCESSOS PRIMÁRIOS (BASEADOS NOS FILTROS)
    // ATUALIZAÇÃO: Buscando apenas processos que estão com o status 'aprovado' (Ativos) e com campos expandidos
    // ==========================================
    let query = supabaseAdmin
      .from('processos')
      .select(`
        id, nome, intersetorial, setor_id, nivel_criticidade, eh_inicio_fluxo, eh_finalizacao,
        descricao, envolve_financeiro, status,
        setor:setores!processos_setor_id_fkey(id, nome, cor),
        instrucoes_trabalho(id, codigo, titulo, nivel_criticidade, objetivo, responsabilidade, envolve_financeiro)
      `)
      .eq('status', 'aprovado') // <-- Filtra Rascunhos, Substituídos e Inativos

    if (viewType === 'setorial') query = query.eq('intersetorial', false)
    if (viewType === 'intersetorial') query = query.eq('intersetorial', true)

    if (isHighLevel) {
      if (selectedSectors.length > 0) {
        query = query.in('setor_id', selectedSectors)
      }
    } else {
      const { data: profile } = await supabaseAdmin.from('profiles').select('setor_id').eq('user_id', user.id).maybeSingle()
      if (!profile?.setor_id) throw new Error('Seu usuário não possui um setor vinculado no perfil.')
      
      // Ajuste Intersetorial: Exibe os criados pelo setor E também os que "mencionam" este setor como afetado.
      query = query.or(`setor_id.eq.${profile.setor_id},setor_afetado_ids.cs.{${profile.setor_id}}`)
    }

    const { data: primaryProcessos, error: procError } = await query
    if (procError) throw new Error(`Erro ao buscar processos: ${procError.message}`)

    if (!primaryProcessos || primaryProcessos.length === 0) {
      return new Response(JSON.stringify({ processos: [], conexoes: [], solicitacoes: [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    const primaryIds = primaryProcessos.map(p => p.id)

    // ==========================================
    // 2. BUSCAR CONEXÕES DA VIZINHANÇA
    // Buscamos todas as setas que saem OU entram nos processos primários
    // ==========================================
    const { data: connOrigem, error: errOrigem } = await supabaseAdmin
      .from('processo_conexoes')
      .select('origem_id, destino_id')
      .in('origem_id', primaryIds)

    const { data: connDestino, error: errDestino } = await supabaseAdmin
      .from('processo_conexoes')
      .select('origem_id, destino_id')
      .in('destino_id', primaryIds)

    if (errOrigem) throw new Error(`Erro conexões origem: ${errOrigem.message}`)
    if (errDestino) throw new Error(`Erro conexões destino: ${errDestino.message}`)

    // Junta as conexões e remove duplicadas (caso a seta comece e termine na tela atual)
    const conexoesMap = new Map()
    ;[...(connOrigem || []), ...(connDestino || [])].forEach(c => {
      conexoesMap.set(`${c.origem_id}-${c.destino_id}`, c)
    })
    const conexoes = Array.from(conexoesMap.values())

    // ==========================================
    // 2.5 BUSCAR SOLICITAÇÕES DE CONEXÃO_PENDENTES
    // ==========================================
    const { data: solOrigem } = await supabaseAdmin
      .from('solicitacoes_conexao')
      .select('*')
      .in('origem_id', primaryIds)
      .in('status', ['pendente_auditor', 'pendente_cq', 'pendente_master'])

    const { data: solDestino } = await supabaseAdmin
      .from('solicitacoes_conexao')
      .select('*')
      .in('destino_id', primaryIds)
      .in('status', ['pendente_auditor', 'pendente_cq', 'pendente_master'])

    const solicitacoesMap = new Map()
    ;[...(solOrigem || []), ...(solDestino || [])].forEach(s => {
      solicitacoesMap.set(s.id, s)
    })
    let solicitacoes = Array.from(solicitacoesMap.values())

    // Buscar nomes dos solicitantes na tabela profiles
    if (solicitacoes.length > 0) {
      const authIds = [...new Set(solicitacoes.map(s => s.solicitante_id).filter(id => id))];
      if (authIds.length > 0) {
        const { data: profData } = await supabaseAdmin.from('profiles').select('user_id, full_name').in('user_id', authIds);
        const nameMap = new Map();
        if (profData) {
          profData.forEach((p: any) => nameMap.set(p.user_id, p.full_name));
        }
        solicitacoes = solicitacoes.map(s => ({
          ...s,
          solicitante_nome: s.solicitante_id ? (nameMap.get(s.solicitante_id) || 'Usuário Indefinido') : 'Sistema'
        }));
      }
    }

    // ==========================================
    // 3. IDENTIFICAR E BUSCAR OS PROCESSOS "EXTERNOS" (OS VIZINHOS)
    // ==========================================
    const connectedIds = new Set<string>()
    conexoes.forEach(c => {
      connectedIds.add(c.origem_id)
      connectedIds.add(c.destino_id)
    })
    solicitacoes.forEach(s => {
      connectedIds.add(s.origem_id)
      connectedIds.add(s.destino_id)
    })

    // Filtra os IDs que apareceram nas setas, mas NÃO estavam na nossa busca principal
    const externalIds = Array.from(connectedIds).filter(id => !primaryIds.includes(id))
    let externalProcessos: any[] = []

    if (externalIds.length > 0) {
      const { data: extData, error: extError } = await supabaseAdmin
        .from('processos')
        .select(`
          id, nome, intersetorial, setor_id, nivel_criticidade, eh_inicio_fluxo, eh_finalizacao,
          descricao, envolve_financeiro, status,
          setor:setores!processos_setor_id_fkey(id, nome, cor),
          instrucoes_trabalho(id, codigo, titulo, nivel_criticidade, objetivo, responsabilidade, envolve_financeiro)
        `)
        .in('id', externalIds)
        .eq('status', 'aprovado') // <-- Garante que os extras também são válidos

      if (extError) throw new Error(`Erro ao buscar processos externos: ${extError.message}`)
      
      if (extData) {
        // Marcamos como isExternal: true e deixamos as ITs vazias para não poluir o diagrama
        externalProcessos = extData.map(p => ({ ...p, isExternal: true, instrucoes_trabalho: [] }))
      }
    }

    // ==========================================
    // 4. JUNTAR TUDO E RETORNAR
    // ==========================================
    const allProcessos = [
      ...primaryProcessos.map(p => ({ ...p, isExternal: false })),
      ...externalProcessos
    ]

    return new Response(JSON.stringify({ processos: allProcessos, conexoes, solicitacoes }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error: any) {
    console.error("🚨 ERRO NA EDGE FUNCTION:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  }
})