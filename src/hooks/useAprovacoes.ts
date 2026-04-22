import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ApprovalLevel, ApprovalStatus } from '@/types';

export interface Aprovacao {
  id: string;
  it_id: string;
  versao_id?: string;
  nivel: ApprovalLevel;
  status: ApprovalStatus;
  aprovador_id?: string;
  comentario?: string;
  setor_id?: string;
  created_at: string;
  updated_at: string;
  aprovador?: { full_name: string; email: string };
  setor?: { id: string; nome: string; cor: string };
}

export function useAprovacoesByIT(itId?: string) {
  return useQuery({
    queryKey: ['aprovacoes', itId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('aprovacoes')
        .select(`
          *,
          setor:setores(id, nome, cor)
        `)
        .eq('it_id', itId!)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch aprovador profiles separately
      const aprovadorIds = data
        .map((a: any) => a.aprovador_id)
        .filter(Boolean);

      let profiles: Record<string, any> = {};
      if (aprovadorIds.length > 0) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('user_id, full_name, email')
          .in('user_id', aprovadorIds);
        if (profileData) {
          profiles = Object.fromEntries(profileData.map(p => [p.user_id, p]));
        }
      }

      return data.map((a: any) => ({
        ...a,
        aprovador: profiles[a.aprovador_id] || null,
      })) as Aprovacao[];
    },
    enabled: !!itId,
  });
}

export function useCreateAprovacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      it_id: string;
      nivel: ApprovalLevel;
      status: ApprovalStatus;
      aprovador_id: string;
      comentario?: string;
      setor_id?: string;
    }) => {
      const { data, error } = await supabase
        .from('aprovacoes')
        .insert(params as any)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['aprovacoes', vars.it_id] });
      queryClient.invalidateQueries({ queryKey: ['instrucoes_trabalho'] });
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', vars.it_id] });
    },
  });
}

export function usePendingApprovals() {
  return useQuery({
    queryKey: ['pending_approvals'],
    queryFn: async () => {
      // Get ITs in approval-related statuses AND Drafts
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .select(`
          *,
          setor_responsavel:setores!setor_responsavel_id(*),
          setor_afetado:setores!setor_afetado_id(*),
          processo:processos(*)
        `)
        .in('status', [
          'rascunho',
          'recusada', // <-- ITs recusadas ficam visíveis na gerência
          'em_revisao',
          'em_auditoria',
          'em_validacao_qualidade',
          'em_auditoria_master',
          'aprovada',
        ] as any)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return data;
    },
  });
}