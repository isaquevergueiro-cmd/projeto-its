import { useAuth } from '@/contexts/AuthContext';
import type { AppRole, InstrucaoTrabalho } from '@/types';

export interface Permissions {
  canCreateIT: boolean;
  canEditIT: (it: InstrucaoTrabalho) => boolean;
  canDeleteIT: (it: InstrucaoTrabalho) => boolean;
  canSendToReview: (it: InstrucaoTrabalho) => boolean;
  canReview: (it: InstrucaoTrabalho) => boolean;
  canSendToAudit: (it: InstrucaoTrabalho) => boolean;
  canRejectFromReview: (it: InstrucaoTrabalho) => boolean;
  canAudit: (it: InstrucaoTrabalho) => boolean;
  canApproveFromAudit: (it: InstrucaoTrabalho) => boolean;
  canRejectFromAudit: (it: InstrucaoTrabalho) => boolean;
  canValidateQuality: (it: InstrucaoTrabalho) => boolean;
  canRejectFromQuality: (it: InstrucaoTrabalho) => boolean;
  canApproveCritical: (it: InstrucaoTrabalho) => boolean;
  canRejectFromMaster: (it: InstrucaoTrabalho) => boolean;
  canPublish: (it: InstrucaoTrabalho) => boolean;
  canDescontinuar: (it: InstrucaoTrabalho) => boolean;
  canReativar: (it: InstrucaoTrabalho) => boolean;
  canRequestAlteration: (it: InstrucaoTrabalho) => boolean;
  canRequestDiscontinuation: (it: InstrucaoTrabalho) => boolean;
  canManageSolicitacoes: (it: InstrucaoTrabalho) => boolean;
  canRestoreVersion: (it: InstrucaoTrabalho) => boolean;
  canManageRoles: boolean;
  canManageSetores: boolean;
}

export function usePermissions(): Permissions {
  const { user, roles, isAdmin, profile } = useAuth();

  const isAdminOrMaster = isAdmin || roles?.includes('auditor_master') || roles?.includes('admin');
  const hasRole = (role: AppRole) => roles?.includes(role) || isAdminOrMaster;
  const isOwner = (it: InstrucaoTrabalho) => it.criado_por === user?.id;

  const isSpecialIT = (it: InstrucaoTrabalho) => {
    const isCritical = it.nivel_criticidade === 'alto' || (it.nivel_criticidade as any) === 'critica';
    const isFinanceiro = !!(it as any).processo?.envolve_financeiro || !!(it as any).envolve_financeiro;
    return isCritical || isFinanceiro || it.intersetorial;
  };

  // CORREÇÃO CRÍTICA: Agora checa a lista de múltiplos setores afetados
  const isAuditorForIT = (it: InstrucaoTrabalho) => {
    if (isAdminOrMaster) return true;
    if (!roles?.includes('auditor')) return false;
    const userSetorId = profile?.setor_id;
    if (!userSetorId) return false;

    const isResponsavel = it.setor_responsavel_id === userSetorId;
    const isAfetadoDireto = it.setor_afetado_id === userSetorId;
    // Checa na lista de múltiplos setores (it_setores)
    const isEnvolvidoNaLista = (it as any).it_setores?.some((s: any) => s.setor_id === userSetorId);

    return isResponsavel || isAfetadoDireto || isEnvolvidoNaLista;
  };

  return {
    canCreateIT: true,

    canEditIT: (it) => {
      if (it.status === 'recusada' && (it.contagem_recusas || 0) >= 3) return false;
      if (it.status === 'rascunho' || it.status === 'recusada') return isOwner(it) || hasRole('revisor') || hasRole('auditor');
      if (it.status === 'publicada') return isAdminOrMaster || (!isSpecialIT(it) && isAuditorForIT(it));
      return false;
    },

    canDeleteIT: (it) => {
      if ((it.contagem_recusas || 0) > 0) return false; 
      if (it.status !== 'rascunho' && it.status !== 'recusada') return false;
      return isAdminOrMaster;
    },

    canSendToReview: (it) => {
      if (it.status === 'recusada' && (it.contagem_recusas || 0) >= 3) return false;
      return (it.status === 'rascunho' || it.status === 'recusada') && (isOwner(it) || hasRole('revisor') || hasRole('auditor') || isAdminOrMaster);
    },

    canReview: (it) => it.status === 'em_revisao' && (hasRole('revisor') || hasRole('auditor')),
    canSendToAudit: (it) => it.status === 'em_revisao' && (hasRole('revisor') || hasRole('auditor')),
    canRejectFromReview: (it) => it.status === 'em_revisao' && (hasRole('revisor') || hasRole('auditor')),
    
    canAudit: (it) => it.status === 'em_auditoria' && (isAdminOrMaster || isAuditorForIT(it)),
    canApproveFromAudit: (it) => it.status === 'em_auditoria' && (isAdminOrMaster || isAuditorForIT(it)),
    canRejectFromAudit: (it) => it.status === 'em_auditoria' && (isAdminOrMaster || isAuditorForIT(it)),
    
    canValidateQuality: (it) => {
      // NOVA LÓGICA: O CQ pode aprovar na fase dele OU antecipar na fase dos Auditores
      const isValidStatus = it.status === 'em_validacao_qualidade' || it.status === 'em_auditoria';
      return isValidStatus && (hasRole('controle_qualidade') || isAdminOrMaster);
    },
    canRejectFromQuality: (it) => it.status === 'em_validacao_qualidade' && (hasRole('controle_qualidade') || isAdminOrMaster),
    
    canApproveCritical: (it) => it.status === 'em_auditoria_master' && isAdminOrMaster,
    canRejectFromMaster: (it) => it.status === 'em_auditoria_master' && isAdminOrMaster,
    
    // AJUSTE: Permite que Qualidade também publique se a IT for Especial
    canPublish: (it) => {
      if (it.status !== 'aprovada') return false;
      return isAdminOrMaster || hasRole('controle_qualidade');
    },

    canDescontinuar: (it) => {
      if (it.status !== 'publicada') return false;
      return isAdminOrMaster || (!isSpecialIT(it) && isAuditorForIT(it));
    },

    canReativar: (it) => it.status === 'descontinuada' && isAdminOrMaster,

    canRequestAlteration: (it) => it.status === 'publicada' && (isOwner(it) || hasRole('revisor') || isAuditorForIT(it)),
    canRequestDiscontinuation: (it) => it.status === 'publicada' && (isOwner(it) || hasRole('revisor') || isAuditorForIT(it)),
    
    canManageSolicitacoes: (it) => isAdminOrMaster || (!isSpecialIT(it) && isAuditorForIT(it)),
    
    // AJUSTE: Mestre pode restaurar mesmo se publicada (cria rascunho v+1)
    canRestoreVersion: (it) => {
        if (isAdminOrMaster) return true;
        return it.status !== 'publicada' && isOwner(it);
    },

    canManageRoles: isAdminOrMaster,
    canManageSetores: isAdminOrMaster,
  };
}