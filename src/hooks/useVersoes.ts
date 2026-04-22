import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ROLE_LABELS } from '@/types';
import type { ITVersao, AppRole } from '@/types';

// Enriquecendo o seu tipo original com os novos dados
export type VersaoEnriquecida = ITVersao & { 
  autor?: { full_name: string };
  autor_nome: string;
  autor_setor: string;
  autor_cargo: string;
};

export function useVersoes(itId?: string) {
  return useQuery({
    queryKey: ['it_versoes', itId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('it_versoes')
        .select('*')
        .eq('it_id', itId!)
        .order('numero_versao', { ascending: false });

      if (error) throw error;
      const versoes = data || [];
      if (versoes.length === 0) return [];

      // 1. Pega os IDs de quem criou a versão
      const userIds = [...new Set(versoes.map(v => v.criado_por).filter(Boolean))];

      let profiles: any[] = [];
      if (userIds.length > 0) {
        const idsString = userIds.join(',');
        // Busca Perfis (buscando nos dois IDs por segurança)
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, user_id, full_name, setor_id')
          .or(`user_id.in.(${idsString}),id.in.(${idsString})`);
        profiles = profilesData || [];
      }

      // 2. Busca Setores
      const setorIds = [...new Set(profiles.map(p => p.setor_id).filter(Boolean))];
      let setores: any[] = [];
      if (setorIds.length > 0) {
        const { data: setoresData } = await supabase
          .from('setores')
          .select('id, nome')
          .in('id', setorIds);
        setores = setoresData || [];
      }

      // 3. Busca Cargos
      let userRoles: any[] = [];
      if (userIds.length > 0) {
        const { data: rolesData } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);
        userRoles = rolesData || [];
      }

      // 4. Costura tudo
      return versoes.map(v => {
        const autorPerfil = profiles.find(p => p.user_id === v.criado_por || p.id === v.criado_por);
        const autorSetor = setores.find(s => s.id === autorPerfil?.setor_id)?.nome;
        const autorRole = userRoles.find(ur => ur.user_id === v.criado_por)?.role;

        return {
          ...v,
          autor: autorPerfil ? { full_name: autorPerfil.full_name } : undefined, // Mantém compatibilidade com seu código antigo
          autor_nome: autorPerfil?.full_name || 'Usuário Desconhecido',
          autor_setor: autorSetor ? autorSetor : '',
          autor_cargo: autorRole ? ROLE_LABELS[autorRole as AppRole] || autorRole : 'Colaborador',
        };
      }) as VersaoEnriquecida[];
    },
    enabled: !!itId,
  });
}