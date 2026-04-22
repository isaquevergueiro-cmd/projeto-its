import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Setor } from '@/types';

export function useSetores() {
  return useQuery({
    queryKey: ['setores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('setores')
        .select('*')
        .eq('ativo', true)
        .order('nome');

      if (error) throw error;
      return data as Setor[];
    },
  });
}

export function useCreateSetor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (setor: Omit<Setor, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('setores')
        .insert(setor)
        .select()
        .single();

      if (error) throw error;
      return data as Setor;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setores'] });
    },
  });
}

export function useUpdateSetor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Setor> & { id: string }) => {
      const { data, error } = await supabase
        .from('setores')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Setor;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setores'] });
    },
  });
}
