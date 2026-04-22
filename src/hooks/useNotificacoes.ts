import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { InstrucaoTrabalho } from '@/types';

export interface NotificacaoDinamica {
  id: string;
  it_id: string;
  tipo: 'acao_necessaria' | 'alerta';
  titulo: string;
  mensagem: string;
  data: string;
  lida: boolean;
  grupo: 'Revisão' | 'Auditoria' | 'Qualidade' | 'Master' | 'Minhas ITs';
}

export function useNotificacoes() {
  const { user, profile, roles, isAdmin } = useAuth();

  return useQuery({
    queryKey: ['notificacoes_dinamicas', user?.id],
    queryFn: async () => {
      if (!user || !profile) return [];

      // CORREÇÃO: Usando .neq() repetido. É 100% seguro contra falhas do Supabase!
      const { data: its, error } = await supabase
        .from('instrucoes_trabalho')
        .select('*, setor_responsavel:setores!setor_responsavel_id(*), it_setores(setor_id)')
        .neq('status', 'rascunho')
        .neq('status', 'descontinuada')
        .neq('status', 'publicada')
        .order('updated_at', { ascending: false });

      if (error) {
        console.error("Erro na busca de ITs para notificação:", error);
        throw error;
      }

      let notificacoes: NotificacaoDinamica[] = [];
      const userRoles = Array.isArray(roles) ? roles : [];
      
      const isRevisor = isAdmin || userRoles.includes('revisor');
      const isAuditor = isAdmin || userRoles.includes('auditor');
      const isQualidade = isAdmin || userRoles.includes('controle_qualidade');
      const isMaster = isAdmin || userRoles.includes('auditor_master');

      (its as InstrucaoTrabalho[]).forEach(it => {
        // Valida se o setor do Auditor está envolvido na IT (Responsável, Afetado ou Intersetorial)
        const isSetorEnvolvido = 
          it.setor_responsavel_id === profile.setor_id || 
          it.setor_afetado_id === profile.setor_id || 
          (it as any).it_setores?.some((is: any) => is.setor_id === profile.setor_id);

        if (it.status === 'recusada' && it.criado_por === user.id) {
          notificacoes.push({
            id: `recusada-${it.id}`, it_id: it.id, tipo: 'alerta',
            titulo: `IT Recusada: ${it.codigo}`,
            mensagem: `A instrução foi devolvida para correções.`,
            data: it.updated_at, lida: false, grupo: 'Minhas ITs'
          });
        }

        if (it.status === 'em_revisao' && isRevisor && (isAdmin || isSetorEnvolvido)) {
          notificacoes.push({
            id: `revisao-${it.id}`, it_id: it.id, tipo: 'acao_necessaria',
            titulo: `Revisão Pendente: ${it.codigo}`,
            mensagem: `A IT aguarda sua revisão inicial.`,
            data: it.updated_at, lida: false, grupo: 'Revisão'
          });
        }

        // AQUI ESTÁ O SEU TESTE: Se for Auditor e o setor estiver envolvido, ele recebe!
        if (it.status === 'em_auditoria' && isAuditor && (isAdmin || isSetorEnvolvido)) {
          notificacoes.push({
            id: `auditoria-${it.id}`, it_id: it.id, tipo: 'acao_necessaria',
            titulo: `Auditoria Pendente: ${it.codigo}`,
            mensagem: `A instrução aguarda aprovação do seu setor.`,
            data: it.updated_at, lida: false, grupo: 'Auditoria'
          });
        }

        if (it.status === 'em_validacao_qualidade' && isQualidade) {
          notificacoes.push({
            id: `qualidade-${it.id}`, it_id: it.id, tipo: 'acao_necessaria',
            titulo: `Validação de Qualidade: ${it.codigo}`,
            mensagem: `A instrução aguarda a validação de Qualidade.`,
            data: it.updated_at, lida: false, grupo: 'Qualidade'
          });
        }

        if (it.status === 'em_auditoria_master' && isMaster) {
          notificacoes.push({
            id: `master-${it.id}`, it_id: it.id, tipo: 'acao_necessaria',
            titulo: `Aprovação Final Master: ${it.codigo}`,
            mensagem: `A instrução aguarda aprovação da diretoria Master.`,
            data: it.updated_at, lida: false, grupo: 'Master'
          });
        }
      });

      return notificacoes;
    },
    enabled: !!user && !!profile,
    refetchInterval: 5000, // Atualiza super rápido (5 segundos) para seus testes
  });
}

export function useUnreadNotificacoesCount() {
  const { data: notificacoes } = useNotificacoes();
  return { data: notificacoes?.length || 0 };
}

export function useMarkNotificacaoAsRead() {
  return useMutation({ mutationFn: async () => {} });
}
export function useMarkAllAsRead() {
  return useMutation({ mutationFn: async () => {} });
}