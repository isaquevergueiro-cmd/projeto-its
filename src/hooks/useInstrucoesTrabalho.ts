import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { InstrucaoTrabalho, ITStatus } from '@/types';

const castStatus = (status: ITStatus) => status as any;

export function useInstrucoesTrabalho(filters?: {
  status?: string | string[];
  setor_id?: string;
  processo_id?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ['instrucoes_trabalho', filters],
    queryFn: async () => {
      let query = supabase
        .from('instrucoes_trabalho')
        .select(`
          *,
          setor_responsavel:setores!setor_responsavel_id(*),
          setor_afetado:setores!setor_afetado_id(*),
          setor_origem:setores!setor_origem_id(*),
          setor_destino:setores!setor_destino_id(*),
          it_setores(setor_id, setor:setores(*)),
          processo:processos(*)
        `)
        .order('updated_at', { ascending: false });

      if (filters?.status) {
        if (Array.isArray(filters.status)) {
          query = query.in('status', filters.status);
        } else {
          query = query.eq('status', filters.status);
        }
      }

      if (filters?.setor_id) {
        query = query.eq('setor_responsavel_id', filters.setor_id);
      }

      if (filters?.processo_id) {
        query = query.eq('processo_id', filters.processo_id);
      }

      if (filters?.search) {
        query = query.or(`titulo.ilike.%${filters.search}%,codigo.ilike.%${filters.search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data as any) as InstrucaoTrabalho[];
    },
  });
}

export function useInstrucaoTrabalho(id: string) {
  return useQuery({
    queryKey: ['instrucao_trabalho', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .select(`
          *,
          setor_responsavel:setores!setor_responsavel_id(*),
          setor_afetado:setores!setor_afetado_id(*),
          setor_origem:setores!setor_origem_id(*),
          setor_destino:setores!setor_destino_id(*),
          it_setores(setor_id, setor:setores(*)), 
          processo:processos(*),
          anexos(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return (data as any) as InstrucaoTrabalho;
    },
    enabled: !!id,
  });
}

export function useCreateIT() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (it: any) => {
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .insert(it as any)
        .select()
        .single();

      if (error) throw error;
      return data as InstrucaoTrabalho;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
    },
  });
}

export function useUpdateIT() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, motivo_versao, rejector_name, ...updates }: Partial<InstrucaoTrabalho> & { id: string; motivo_versao?: string; rejector_name?: string }) => {
      
      const { data: currentIT, error: fetchError } = await supabase
        .from('instrucoes_trabalho')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) throw fetchError;

      const supabaseUpdates: any = { ...updates };

      if (currentIT.status === 'publicada' && updates.status !== 'publicada') {
        await supabase.from('it_versoes').insert({
          it_id: id,
          numero_versao: currentIT.versao_atual || 1,
          titulo: currentIT.titulo,
          descricao: currentIT.descricao,
          conteudo: currentIT.conteudo,
          conteudo_completo: currentIT,
          alteracoes: motivo_versao || "Atualização direta pelo usuário",
          criado_por: currentIT.criado_por 
        });
        supabaseUpdates.versao_atual = (currentIT.versao_atual || 1) + 1;
        supabaseUpdates.status = 'rascunho';
        
        await supabase.from('aprovacoes').delete().eq('it_id', id);
      }

      if (updates.status === 'recusada') {
        const novaContagem = (currentIT.contagem_recusas || 0) + 1;
        supabaseUpdates.contagem_recusas = novaContagem;

        await supabase.from('it_versoes').insert({
          it_id: id,
          numero_versao: currentIT.versao_atual || 1,
          titulo: currentIT.titulo,
          descricao: currentIT.descricao,
          conteudo: currentIT.conteudo,
          conteudo_completo: currentIT,
          alteracoes: `[IT RECUSADA - Tentativa ${novaContagem}/3] Avaliada por ${rejector_name || 'Avaliador'}. Motivo: ${updates.motivo_recusa}`,
          criado_por: currentIT.criado_por 
        } as any);

        await supabase.from('aprovacoes').delete().eq('it_id', id);
      }

      if (updates.status === 'em_revisao' && currentIT.status !== 'em_revisao') {
        await supabase.from('aprovacoes').delete().eq('it_id', id);
      }

      const { data: updatedIT, error } = await supabase
        .from('instrucoes_trabalho')
        .update(supabaseUpdates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return updatedIT as InstrucaoTrabalho;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', data.id] });
      queryClient.invalidateQueries({ queryKey: ['it_versoes', data.id] }); 
      queryClient.invalidateQueries({ queryKey: ['aprovacoes', data.id] });
    },
  });
}

export function useDeleteIT() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('instrucoes_trabalho')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
    },
  });
}

export function useDescontinuarIT() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .update({
          status: castStatus('descontinuada'),
          motivo_descontinuacao: motivo,
          data_descontinuacao: new Date().toISOString(),
        } as any)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as InstrucaoTrabalho;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', data.id] });
    },
  });
}

export function useRestaurarVersao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ itId, versao }: { itId: string; versao: any }) => {
      const dadosAntigos = versao.conteudo_completo;
      if (!dadosAntigos) throw new Error("Esta versão não possui dados de restauração.");

      const { id, created_at, updated_at, versao_atual, ...restauracao } = dadosAntigos;

      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .update({
          ...restauracao,
          status: 'rascunho',
          versao_atual: (versao_atual || 1) + 1,
          motivo_recusa: null,
          contagem_recusas: 0
        })
        .eq('id', itId)
        .select()
        .single();

      if (error) throw error;
      
      await supabase.from('aprovacoes').delete().eq('it_id', itId);

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', data.id] });
      queryClient.invalidateQueries({ queryKey: ['it_versoes', data.id] });
      queryClient.invalidateQueries({ queryKey: ['aprovacoes', data.id] });
    },
  });
}

export function useReativarIT() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .update({
          status: 'rascunho', 
          motivo_descontinuacao: null,
          data_descontinuacao: null,
          // Reset de recusas para garantir um novo ciclo limpo
          contagem_recusas: 0,
          motivo_recusa: null
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      // Faxina de segurança: remove selos antigos da IT que estava descontinuada
      await supabase.from('aprovacoes').delete().eq('it_id', id);

      return data as InstrucaoTrabalho;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', data.id] });
      queryClient.invalidateQueries({ queryKey: ['aprovacoes', data.id] });
    },
  });
}