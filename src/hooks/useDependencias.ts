import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ITDependencia {
  id: string;
  it_origem_id: string;
  it_destino_id: string;
  tipo_relacao: string | null;
  origem?: {
    id: string;
    codigo: string;
    titulo: string;
  };
  destino?: {
    id: string;
    codigo: string;
    titulo: string;
  };
}

export function useDependencias() {
  return useQuery({
    queryKey: ['it_dependencias'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('it_dependencias')
        .select(`
          *,
          origem:instrucoes_trabalho!it_dependencias_it_origem_id_fkey(id, codigo, titulo),
          destino:instrucoes_trabalho!it_dependencias_it_destino_id_fkey(id, codigo, titulo)
        `);
      
      if (error) throw error;
      return data as ITDependencia[];
    },
  });
}

export function useCreateDependencia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dep: { it_origem_id: string; it_destino_id: string; tipo_relacao?: string }) => {
      const { data, error } = await supabase
        .from('it_dependencias')
        .insert(dep)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['it_dependencias'] });
    },
  });
}

export function useDeleteDependencia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('it_dependencias').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['it_dependencias'] });
    },
  });
}
