import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useAprovacoesProcesso(processoId: string) {
  return useQuery({
    queryKey: ['aprovacoes_processo', processoId],
    queryFn: async () => {
      if (!processoId) return [];
      
      const { data, error } = await supabase
        .from('aprovacoes_processo')
        .select(`
          *,
          profiles ( full_name ),
          setores ( nome )
        `)
        .eq('processo_id', processoId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error("Erro ao buscar aprovações do processo:", error);
        throw error;
      }
      return data;
    },
    enabled: !!processoId,
  });
}

export function useCreateAprovacaoProcesso() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (aprovacao: { 
      processo_id: string; 
      nivel: string; 
      status: string; 
      aprovador_id: string; 
      setor_id?: string; 
      comentario?: string;
      ia_parecer?: any; // <--- ADICIONE ESTA LINHA AQUI
    }) => {
      const { data, error } = await supabase
        .from('aprovacoes_processo')
        .insert([aprovacao])
        .select()
        .single();

      if (error) {
        console.error("Erro no insert da aprovação:", error);
        throw error;
      }
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['aprovacoes_processo', variables.processo_id] });
      queryClient.invalidateQueries({ queryKey: ['processos'] }); 
      queryClient.invalidateQueries({ queryKey: ['processo', variables.processo_id] });
    },
  });
}