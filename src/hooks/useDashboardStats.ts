import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { DashboardStats, ITStatus } from '@/types';

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard_stats'],
    staleTime: 0, // ← sempre considera dados desatualizados
    refetchOnWindowFocus: true, // ← rebusca ao focar na janela
    queryFn: async (): Promise<DashboardStats> => {
      const { data: its, error: itsError } = await supabase
        .from('instrucoes_trabalho')
        .select('id, status, setor_responsavel_id');
      if (itsError) throw itsError;

      const { data: setores, error: setoresError } = await supabase
        .from('setores')
        .select('id, nome, cor')
        .eq('ativo', true);
      if (setoresError) throw setoresError;

      const total_its = its?.length ?? 0;
      const its_ativas = its?.filter(it => it.status === 'publicada').length ?? 0;
      const its_pendentes = its?.filter(it => it.status === 'em_aprovacao').length ?? 0;
      const its_descontinuadas = its?.filter(it => it.status === 'descontinuada').length ?? 0;

      const its_por_setor = setores?.map(setor => ({
        setor: setor.nome,
        count: its?.filter(it => it.setor_responsavel_id === setor.id).length ?? 0,
        cor: setor.cor ?? '#3B82F6',
      })) ?? [];

      const statusList: ITStatus[] = ['rascunho', 'em_aprovacao', 'aprovada', 'publicada', 'descontinuada'];
      const its_por_status = statusList.map(status => ({
        status,
        count: its?.filter(it => it.status === status).length ?? 0,
      }));

      return {
        total_its,
        its_ativas,
        its_pendentes,
        its_descontinuadas,
        its_por_setor,
        its_por_status,
      };
    },
  });
}