// Tipos base do sistema de Instruções de Trabalho

export type AppRole = 'admin' | 'gestor' | 'qualidade' | 'diretoria' | 'colaborador' | 'revisor' | 'auditor' | 'controle_qualidade' | 'auditor_master';
export type ITStatus = 'rascunho' | 'em_revisao' | 'em_auditoria' | 'em_validacao_qualidade' | 'em_auditoria_master' | 'em_aprovacao' | 'aprovada' | 'publicada' | 'descontinuada' | 'recusada';
export type NivelCriticidade = 'baixo' | 'medio' | 'alto';
export type ApprovalStatus = 'pendente' | 'aprovado' | 'revisao_solicitada' | 'rejeitado';
export type ApprovalLevel = 'gestor' | 'qualidade' | 'diretoria' | 'revisor' | 'auditor' | 'controle_qualidade' | 'auditor_master';

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_url?: string;
  setor_id?: string;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
}

export interface Setor {
  id: string;
  nome: string;
  descricao?: string;
  cor: string;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export type ProcessoStatus = 'pendente' | 'aprovado' | 'rejeitado';

export interface Processo {
  id: string;
  nome: string;
  descricao?: string;
  setor_id: string;
  nivel_criticidade: NivelCriticidade;
  intersetorial: boolean;
  setor_afetado_id?: string;
  descricao_responsabilidades?: string;
  envolve_financeiro: boolean;
  status: ProcessoStatus;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  setor?: Setor;
  setor_afetado?: Setor;
}

export const PROCESSO_STATUS_LABELS: Record<ProcessoStatus, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
};

export const PROCESSO_STATUS_COLORS: Record<ProcessoStatus, string> = {
  pendente: 'bg-yellow-100 text-yellow-800',
  aprovado: 'bg-green-100 text-green-800',
  rejeitado: 'bg-red-100 text-red-800',
};

export interface InstrucaoTrabalho {
  id: string;
  codigo: string;
  titulo: string;
  descricao?: string;
  conteudo?: string;
  objetivo?: string;
  aplicacao?: string;
  responsabilidade?: string;
  passo_a_passo?: string;
  consideracoes_finais?: string;
  status: ITStatus;
  versao_atual: number;
  setor_responsavel_id: string;
  processo_id?: string;
  criado_por: string;
  motivo_descontinuacao?: string;
  data_descontinuacao?: string;
  nivel_criticidade: NivelCriticidade;
  intersetorial: boolean;
  envolve_financeiro: boolean;
  setor_afetado_id?: string;
  setor_origem_id?: string;
  setor_destino_id?: string;
  descricao_impacto_intersetorial?: string;
  motivo_recusa?: string;
  contagem_recusas: number;
  created_at: string;
  updated_at: string;
  setor_responsavel?: Setor;
  processo?: Processo;
  setores_relacionados?: Setor[];
  anexos?: Anexo[];
  setor_afetado?: Setor;
  setor_origem?: Setor;
  setor_destino?: Setor;
}

export interface SolicitacaoAlteracao {
  id: string;
  it_id: string;
  solicitante_id: string;
  justificativa: string;
  status: 'pendente' | 'aprovada' | 'recusada';
  resposta?: string;
  respondido_por?: string;
  created_at: string;
  updated_at: string;
}

export interface ITVersao {
  id: string;
  it_id: string;
  numero_versao: number;
  titulo: string;
  descricao?: string;
  conteudo?: string;
  objetivo?: string;
  aplicacao?: string;
  responsabilidade?: string;
  passo_a_passo?: string;
  consideracoes_finais?: string;
  alteracoes?: string;
  criado_por: string;
  created_at: string;
}

export interface Aprovacao {
  id: string;
  it_id: string;
  versao_id?: string;
  nivel: ApprovalLevel;
  status: ApprovalStatus;
  aprovador_id?: string;
  comentario?: string;
  created_at: string;
  updated_at: string;
  aprovador?: Profile;
}

export interface Anexo {
  id: string;
  it_id: string;
  versao_id?: string;
  nome_arquivo: string;
  url: string;
  tipo_arquivo?: string;
  tamanho_bytes?: number;
  criado_por: string;
  created_at: string;
}

export interface Notificacao {
  id: string;
  usuario_id: string;
  titulo: string;
  mensagem: string;
  tipo: string;
  lida: boolean;
  it_id?: string;
  created_at: string;
}

export interface ITSetor {
  id: string;
  it_id: string;
  setor_id: string;
}

export interface ITDependencia {
  id: string;
  it_origem_id: string;
  it_destino_id: string;
  tipo_relacao: string;
}

// Tipos para o dashboard
export interface DashboardStats {
  total_its: number;
  its_ativas: number;
  its_pendentes: number;
  its_descontinuadas: number;
  its_por_setor: { setor: string; count: number; cor: string }[];
  its_por_status: { status: ITStatus; count: number }[];
}

// Tipos para visualização de árvore
export interface TreeNode {
  id: string;
  name: string;
  type: 'setor' | 'processo' | 'it';
  children?: TreeNode[];
  data?: Setor | Processo | InstrucaoTrabalho;
  color?: string;
}

// Tipos para matriz
export interface MatrixCell {
  setor_id: string;
  processo_id: string;
  its: InstrucaoTrabalho[];
  count: number;
}

export interface MatrixData {
  setores: Setor[];
  processos: Processo[];
  cells: MatrixCell[];
}

// Status labels e cores
export const STATUS_LABELS: Record<ITStatus, string> = {
  rascunho: 'Rascunho',
  em_revisao: 'Em Revisão',
  em_auditoria: 'Em Auditoria',
  em_validacao_qualidade: 'Validação Qualidade',
  em_auditoria_master: 'Auditoria Master',
  em_aprovacao: 'Em Aprovação',
  aprovada: 'Aprovada',
  publicada: 'Ativa',
  descontinuada: 'Descontinuada',
  recusada: 'Recusada',
};

export const STATUS_COLORS: Record<ITStatus, string> = {
  rascunho: 'bg-muted text-muted-foreground',
  em_revisao: 'bg-orange-100 text-orange-800',
  em_auditoria: 'bg-purple-100 text-purple-800',
  em_validacao_qualidade: 'bg-cyan-100 text-cyan-800',
  em_auditoria_master: 'bg-indigo-100 text-indigo-800',
  em_aprovacao: 'bg-amber-100 text-amber-800',
  aprovada: 'bg-blue-100 text-blue-800',
  publicada: 'bg-green-100 text-green-800',
  descontinuada: 'bg-red-100 text-red-800',
  recusada: 'bg-red-100 text-red-800 border border-red-300',
};

export const CRITICIDADE_LABELS: Record<NivelCriticidade, string> = {
  baixo: 'Baixo',
  medio: 'Médio',
  alto: 'Alto',
};

export const CRITICIDADE_COLORS: Record<NivelCriticidade, string> = {
  baixo: 'bg-green-100 text-green-800',
  medio: 'bg-yellow-100 text-yellow-800',
  alto: 'bg-red-100 text-red-800',
};

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  gestor: 'Gestor',
  qualidade: 'Qualidade',
  diretoria: 'Diretoria',
  colaborador: 'Colaborador',
  revisor: 'Revisor',
  auditor: 'Auditor',
  controle_qualidade: 'Controle de Qualidade',
  auditor_master: 'Auditor Master',
};

export const APPROVAL_LEVEL_LABELS: Record<ApprovalLevel, string> = {
  gestor: 'Gestor do Setor',
  qualidade: 'Qualidade',
  diretoria: 'Diretoria',
  revisor: 'Revisor',
  auditor: 'Auditor',
  controle_qualidade: 'Controle de Qualidade',
  auditor_master: 'Auditor Master',
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  revisao_solicitada: 'Revisão Solicitada',
  rejeitado: 'Rejeitado',
};
