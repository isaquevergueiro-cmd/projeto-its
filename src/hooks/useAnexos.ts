import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Anexo } from '@/types';

export function useUploadAnexo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      file,
      itId,
      userId,
      versaoId,
    }: {
      file: File;
      itId: string;
      userId: string;
      versaoId?: string;
    }) => {
      // Gera um nome único para o arquivo
      const fileExt = file.name.split('.').pop();
      const fileName = `${itId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      // Faz o upload pro storage - CORRIGIDO PARA 'anexos'
      const { error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Pega a URL Pública - CORRIGIDO PARA 'anexos'
      const { data: urlData } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName);

      // Salva no banco de dados
      const { data, error } = await supabase
        .from('anexos')
        .insert({
          it_id: itId,
          nome_arquivo: file.name,
          url: urlData.publicUrl,
          tipo_arquivo: file.type,
          tamanho_bytes: file.size,
          criado_por: userId,
          versao_id: versaoId,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Anexo;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', variables.itId] });
    },
  });
}

export function useDeleteAnexo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ anexo, itId }: { anexo: Anexo; itId: string }) => {
      // Extrai o caminho do arquivo da URL - CORRIGIDO PARA '/anexos/'
      const url = new URL(anexo.url);
      const pathParts = url.pathname.split('/anexos/');
      if (pathParts.length > 1) {
        const filePath = pathParts[1];
        // Deleta do storage - CORRIGIDO PARA 'anexos'
        await supabase.storage.from('anexos').remove([filePath]);
      }

      // Deleta do banco de dados
      const { error } = await supabase.from('anexos').delete().eq('id', anexo.id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['instrucao_trabalho', variables.itId] });
    },
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}