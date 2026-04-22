import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ROLE_LABELS } from '@/types';
import type { SolicitacaoAlteracao, AppRole, InstrucaoTrabalho } from '@/types';

export function useSolicitacoesAlteracao(itId?: string) {
  return useQuery({
    queryKey: ['solicitacoes_alteracao', itId],
    queryFn: async () => {
      let query = supabase.from('solicitacoes_alteracao').select('*').order('created_at', { ascending: false });
      if (itId) query = query.eq('it_id', itId);

      const { data, error } = await query;
      if (error) throw error;
      const solicitacoes = data as any[];

      const profileIds = [...new Set(solicitacoes.flatMap(s => [s.solicitante_id, s.respondido_por]).filter(Boolean))];
      
      if (profileIds.length > 0) {
        const idsString = profileIds.join(',');
        
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, user_id, full_name, setor_id')
          .or(`id.in.(${idsString}),user_id.in.(${idsString})`);

        const setorIds = [...new Set(profiles?.map(p => p.setor_id).filter(Boolean))];
        let setores: any[] = [];
        if (setorIds.length > 0) {
          const { data: setoresData } = await supabase.from('setores').select('id, nome').in('id', setorIds);
          setores = setoresData || [];
        }

        const { data: userRoles } = await supabase.from('user_roles').select('user_id, role').in('user_id', profileIds);

        return solicitacoes.map(s => {
          const solicitante = profiles?.find(p => p.id === s.solicitante_id || p.user_id === s.solicitante_id);
          const respondente = profiles?.find(p => p.id === s.respondido_por || p.user_id === s.respondido_por);
          
          const solSetor = setores.find(set => set.id === solicitante?.setor_id)?.nome;
          const respSetor = setores.find(set => set.id === respondente?.setor_id)?.nome;
          const solRole = userRoles?.find(ur => ur.user_id === s.solicitante_id)?.role;
          const respRole = userRoles?.find(ur => ur.user_id === s.respondido_por)?.role;

          return {
            ...s,
            solicitante_nome: solicitante?.full_name || 'Usuário Desconhecido',
            solicitante_setor: solSetor ? `- ${solSetor}` : '',
            solicitante_cargo: solRole ? ROLE_LABELS[solRole as AppRole] || solRole : 'Colaborador',
            respondente_nome: respondente?.full_name || 'Avaliador',
            respondente_setor: respSetor ? `- ${respSetor}` : '',
            respondente_cargo: respRole ? ROLE_LABELS[respRole as AppRole] || respRole : 'Avaliador'
          };
        }) as SolicitacaoAlteracao[];
      }
      return solicitacoes as SolicitacaoAlteracao[];
    },
    enabled: !!itId,
  });
}

export function useCreateSolicitacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sol: {
      it_id: string;
      solicitante_id: string;
      justificativa: string;
    }) => {
      const { data, error } = await supabase
        .from('solicitacoes_alteracao')
        .insert(sol)
        .select()
        .single();

      if (error) throw error;
      return data as SolicitacaoAlteracao;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes_alteracao', data.it_id] });
    },
  });
}

export function useRespondSolicitacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status, resposta, respondido_por, it_id }: {
      id: string;
      status: 'aprovada' | 'recusada';
      resposta?: string;
      respondido_por: string;
      it_id: string;
    }) => {
      
      const { data: solData, error: solError } = await supabase
        .from('solicitacoes_alteracao')
        .update({ status, resposta, respondido_por })
        .eq('id', id)
        .select()
        .single();

      if (solError) throw solError;

      if (status === 'aprovada') {
        const isDescontinuacao = solData.justificativa.includes('[PEDIDO DE DESCONTINUAÇÃO]');
        
        if (isDescontinuacao) {
          // Lógica de Descontinuação
          await supabase.from('instrucoes_trabalho').update({
            status: 'descontinuada',
            motivo_descontinuacao: solData.justificativa,
            data_descontinuacao: new Date().toISOString()
          }).eq('id', it_id);
          
        } else {
          // Lógica de Alteração (Máquina do Tempo)
          const { data: currentIT } = await supabase.from('instrucoes_trabalho').select('*').eq('id', it_id).single();

          if (currentIT && currentIT.status === 'publicada') {
            // Tira a foto do passado
            await supabase.from('it_versoes').insert({
              it_id: it_id,
              numero_versao: currentIT.versao_atual || 1,
              titulo: currentIT.titulo,
              descricao: currentIT.descricao,
              conteudo: currentIT.conteudo,
              conteudo_completo: currentIT,
              alteracoes: solData.justificativa,
              criado_por: currentIT.criado_por 
            });

            // Destranca para edição limpa
            await supabase.from('aprovacoes').delete().eq('it_id', it_id);
            await supabase.from('instrucoes_trabalho').update({
              status: 'rascunho',
              versao_atual: (currentIT.versao_atual || 1) + 1
            }).eq('id', it_id);
          } else {
            // Fallback de segurança
            await supabase.from('instrucoes_trabalho').update({ status: 'rascunho' }).eq('id', it_id);
          }
        }
      }

      return { ...solData, it_id } as SolicitacaoAlteracao;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes_alteracao', data.it_id] });
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', data.it_id] });
      queryClient.invalidateQueries({ queryKey: ['it', data.it_id] }); 
      queryClient.invalidateQueries({ queryKey: ['it_versoes', data.it_id] }); 
    },
  });
}