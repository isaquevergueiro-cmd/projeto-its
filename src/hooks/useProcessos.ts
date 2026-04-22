import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Processo } from '@/types';

export function useProcessos() {
  return useQuery({
    queryKey: ['processos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('processos')
        .select(`
          *,
          setor:setores!processos_setor_id_fkey(id, nome, cor),
          aprovacoes_processo(
            id, status, comentario, nivel, created_at,
            aprovador:profiles(id, full_name, avatar_url, setor_id)
          )
        `)
        .neq('status', 'substituido') // <-- MÁGICA 1: Esconde as versões antigas
        .neq('status', 'arquivado')   // <-- MÁGICA 2: Esconde os rascunhos deletados
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Processo[];
    },
  });
}

export function useProcesso(id: string) {
  return useQuery({
    queryKey: ['processo', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('processos')
        .select(`
          *,
          setor:setores!processos_setor_id_fkey(id, nome, cor),
          aprovacoes_processo( 
            id, status, comentario, nivel, created_at, 
            aprovador:profiles(id, full_name, avatar_url, setor_id)
          )
        `)
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as Processo;
    },
    enabled: !!id,
  });
}

export function useProcessoConexoes(processoId: string) {
  return useQuery({
    queryKey: ['processo_conexoes', processoId],
    queryFn: async () => {
      const { data: entradasRaw } = await supabase.from('processo_conexoes').select('origem_id').eq('destino_id', processoId);
      const { data: saidasRaw } = await supabase.from('processo_conexoes').select('destino_id').eq('origem_id', processoId);
      const ids = [...(entradasRaw?.map(e => e.origem_id) || []), ...(saidasRaw?.map(s => s.destino_id) || [])];
      if (ids.length === 0) return { entradas: [], saidas: [] };
      const { data: ref } = await supabase.from('processos').select('id, nome, setor_id').in('id', ids);
      return {
        entradas: entradasRaw?.map(e => ref?.find(p => p.id === e.origem_id)).filter(Boolean) || [],
        saidas: saidasRaw?.map(s => ref?.find(p => p.id === s.destino_id)).filter(Boolean) || []
      };
    },
    enabled: !!processoId
  });
}

export function useCreateProcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { processo_anterior_id, processo_proximo_id, setor_anterior_id, setor_proximo_id, ...processoData } = payload;
      
      const { data: newProcess, error } = await supabase.from('processos').insert(processoData).select().single();
      if (error) throw error;
      
      if (processoData.processo_pai_id) return newProcess;

      if (!processoData.eh_inicio_fluxo && processo_anterior_id && processo_anterior_id !== 'none') {
        await supabase.from('processo_conexoes').insert({ origem_id: processo_anterior_id, destino_id: newProcess.id });
      }
      if (!processoData.eh_finalizacao && processo_proximo_id && processo_proximo_id !== 'none') {
        await supabase.from('processo_conexoes').insert({ origem_id: newProcess.id, destino_id: processo_proximo_id });
      }
      return newProcess;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['processos'] }),
  });
}

// CORREÇÃO: Salvamento manual seguro para Aprovações/Recusas
export function useUpdateProcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { nova_aprovacao, id, processo_anterior_id, processo_proximo_id, ...processoData } = payload;
      const { data, error } = await supabase.from('processos').update(processoData).eq('id', id).select();
      if (error) throw error;

      if (nova_aprovacao) {
         // Verifica se o usuário já avaliou e atualiza ou insere (Ignora restrições do banco que estavam causando o bug)
         const { data: existing } = await supabase.from('aprovacoes_processo')
          .select('id').eq('processo_id', id).eq('aprovador_id', nova_aprovacao.aprovador_id).maybeSingle();
         
         if (existing) {
           await supabase.from('aprovacoes_processo').update(nova_aprovacao).eq('id', existing.id);
         } else {
           await supabase.from('aprovacoes_processo').insert({ processo_id: id, ...nova_aprovacao });
         }
      }
      return data?.[0];
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
      queryClient.invalidateQueries({ queryKey: ['processo', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['historico_processo'] });
    },
  });
}

export function useDeleteProcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // Agora ele seta como 'inativo' para manter visível, porém desligado (ativo: false)
      const { error } = await supabase.from('processos').update({ ativo: false, status: 'inativo' }).eq('id', id);
      if (error) throw error;
      
      // Apaga as setas do fluxograma para esse processo inativo não quebrar o desenho
      await supabase.from('processo_conexoes').delete().or(`origem_id.eq.${id},destino_id.eq.${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
      queryClient.invalidateQueries({ queryKey: ['processo'] });
      queryClient.invalidateQueries({ queryKey: ['historico_processo'] });
    },
  });
}

export function useAprovarRascunho() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft_id, original_id }: { draft_id: string, original_id: string }) => {
      const { error } = await supabase.rpc('aprovar_rascunho_processo', { draft_id, original_id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
      queryClient.invalidateQueries({ queryKey: ['processo'] });
      queryClient.invalidateQueries({ queryKey: ['historico_processo'] });
    },
  });
}

export function useRestaurarVersao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ versao_antiga_id, processo_atual_id, justificativa }: { versao_antiga_id: string, processo_atual_id: string, justificativa: string }) => {
      const { error } = await supabase.rpc('restaurar_versao_processo', { versao_antiga_id, processo_atual_id });
      if (error) throw error;
      await supabase.from('processos').update({ justificativa_alteracao: justificativa }).eq('id', versao_antiga_id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
      queryClient.invalidateQueries({ queryKey: ['processo'] });
      queryClient.invalidateQueries({ queryKey: ['historico_processo'] });
    },
  });
}

// NOVO HOOK: Use este hook no Dashboard, Diagrama de Fluxo e Criação de ITs!
export function useProcessosAtivos() {
  return useQuery({
    queryKey: ['processos_ativos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('processos')
        .select(`*, setor:setores!processos_setor_id_fkey(id, nome, cor)`)
        .eq('status', 'aprovado') // <-- MÁGICA 3: Traz APENAS o que está valendo hoje!
        .order('nome', { ascending: true });
      if (error) throw error;
      return data as Processo[];
    },
  });
}

export function useDescontinuarProcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ 
      processoId, 
      justificativa 
    }: { 
      processoId: string; 
      justificativa: string;
    }) => {
      if (!justificativa.trim()) {
        throw new Error('A justificativa é obrigatória');
      }

      const { data: processoAtual, error: fetchError } = await supabase
        .from('processos')
        .select('*')
        .eq('id', processoId)
        .single();

      if (fetchError) throw new Error('Processo não encontrado');
      if (processoAtual.status !== 'aprovado') {
        throw new Error('Apenas processos ativos podem ser descontinuados');
      }

      const { error: updateError } = await supabase
        .from('processos')
        .update({
          status: 'descontinuado',
          ativo: false,
          justificativa_alteracao: `[DESCONTINUAÇÃO] ${justificativa}`
        })
        .eq('id', processoId);

      if (updateError) throw updateError;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
      queryClient.invalidateQueries({ queryKey: ['processo', variables.processoId] });
      queryClient.invalidateQueries({ queryKey: ['historico_processo'] });
      queryClient.invalidateQueries({ queryKey: ['processos_ativos'] });
    }
  });
}

export function useReativarProcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ 
      processoDescontinuadoId,
      justificativaReativacao 
    }: { 
      processoDescontinuadoId: string;
      justificativaReativacao: string;
    }) => {
      if (!justificativaReativacao.trim()) {
        throw new Error('A justificativa é obrigatória');
      }

      const { data: processoDesc, error: fetchError } = await supabase
        .from('processos')
        .select('*')
        .eq('id', processoDescontinuadoId)
        .single();

      if (fetchError) throw new Error('Processo não encontrado');
      if (processoDesc.status !== 'descontinuado') {
        throw new Error('Apenas processos descontinuados podem ser reativados');
      }

      // Determinar raiz
      const rootId = processoDesc.processo_pai_id || processoDesc.id;

      // Copiar dados (remover campos que não devem ser copiados)
      const { id, created_at, updated_at, ...dadosParaCopiar } = processoDesc;

      // Criar nova versão
      const { data: novaVersao, error: insertError } = await supabase
        .from('processos')
        .insert({
          ...dadosParaCopiar,
          processo_pai_id: rootId,
          versao: processoDesc.versao + 1,
          status: processoDesc.intersetorial ? 'pendente_auditores' : 'pendente_cq',
          ativo: false,
          justificativa_alteracao: `[REATIVAÇÃO] ${justificativaReativacao}`,
          ia_parecer: null,
          justificativa_ia: null
        })
        .select()
        .single();

      if (insertError) throw insertError;
      return novaVersao;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processos'] });
    }
  });
}