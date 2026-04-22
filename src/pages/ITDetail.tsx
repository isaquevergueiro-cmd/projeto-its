import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { VersionHistory } from '@/components/versoes/VersionHistory';
import { MainLayout } from '@/components/layout/MainLayout';
import { useInstrucaoTrabalho, useUpdateIT, useDescontinuarIT, useReativarIT } from '@/hooks/useInstrucoesTrabalho';
import { useVersoes } from '@/hooks/useVersoes';
import { usePermissions } from '@/hooks/usePermissions';
import { useSolicitacoesAlteracao, useCreateSolicitacao, useRespondSolicitacao } from '@/hooks/useSolicitacoesAlteracao';
import { useAprovacoesByIT, useCreateAprovacao } from '@/hooks/useAprovacoes';
import { ApprovalBadge } from '@/components/aprovacoes/ApprovalBadge';
import { IntersetorialApprovalStatus, allSectorsApproved } from '@/components/aprovacoes/IntersetorialApprovalStatus';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { STATUS_LABELS, STATUS_COLORS, CRITICIDADE_LABELS, CRITICIDADE_COLORS } from '@/types';
import type { Anexo, ITStatus } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useUploadAnexo, useDeleteAnexo } from '@/hooks/useAnexos';
import { FileUpload } from '@/components/anexos/FileUpload';
import { AnexosList } from '@/components/anexos/AnexosList';
import {
  ArrowLeft,
  Edit,
  Send,
  XCircle,
  FileText,
  Calendar,
  Building2,
  GitBranch,
  Paperclip,
  Loader2,
  Plus,
  CheckCircle,
  Eye,
  ShieldCheck,
  Award,
  AlertTriangle,
  MessageSquarePlus,
  ThumbsUp,
  ThumbsDown,
  User,
  Trash2,
  BadgeDollarSign,
  RotateCw,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const FLOW_STEPS = [
  { status: 'rascunho', label: 'Rascunho' },
  { status: 'recusada', label: 'Recusada' },
  { status: 'em_revisao', label: 'Revisão' },
  { status: 'em_auditoria', label: 'Auditoria' },
  { status: 'em_validacao_qualidade', label: 'Qualidade' },
  { status: 'em_auditoria_master', label: 'Master' },
  { status: 'aprovada', label: 'Aprovada' },
  { status: 'publicada', label: 'Ativo' },
];

function getFlowProgress(status: ITStatus, isCritical: boolean, isIntersetorial: boolean, envolveFinanceiro: boolean) {
  let steps = [status === 'recusada' ? 'recusada' : 'rascunho', 'em_revisao', 'em_auditoria'];
  if (isIntersetorial || isCritical || envolveFinanceiro) {
    steps.push('em_validacao_qualidade');
    steps.push('em_auditoria_master');
  }
  steps.push('aprovada', 'publicada');
  const currentIndex = steps.indexOf(status);
  const progress = currentIndex >= 0 ? ((currentIndex + 1) / steps.length) * 100 : 0;
  return {
    steps: steps.map(s => ({
      status: s,
      label: FLOW_STEPS.find(f => f.status === s)?.label ?? s,
      completed: currentIndex >= steps.indexOf(s),
      current: s === status,
    })),
    progress,
  };
}

function ExpandableContentCard({ title, content }: { title: string; content: string }) {
  const [expanded, setExpanded] = useState(false);

  const cleanTitle = title.replace(/^\d+\.\s*/, ''); // Isola apenas a palavra (Ex: "Passo a Passo")

  // Tenta remover o titulo apenas se ele estiver exatamente no inicio do bloco de conteudo (ignora tags vazias e espacos)
  const titleRegex = new RegExp(`^(?:<[^>]+>|\\s|&nbsp;)*(?:\\d+\\.\\s*)?${cleanTitle}[:\\s]*(?:<[^>]+>|\\s|&nbsp;)*`, 'i');

  // Regex agressivo mas seguro para o bloco de cabeçalhos das ITs em PDF
  const pdfGarbageRegex = /(?:<[^>]*>\s*)*Instrução de Trabalho[\s\S]{1,150}?Código[\s\S]{1,100}?Versão[\s\S]{1,100}?Pág[\s\S]{1,100}?Área[\s\S]{1,100}?Data de Aprovação[\s\S]{1,100}?\/\d+(?:<[^>]*>|&nbsp;|\s)+[A-Za-z0-9]+/gi;

  const displayContent = content
    .replace(titleRegex, '')
    .replace(pdfGarbageRegex, '')
    .replace(/\b\d+\.\d+\.?\s*/g, '')

    // Formatação: Para setores indicados com dois pontos antes do bullet (ex: "Operacional: • ") - força negrito e quebra
    .replace(/\b([A-Z][A-Za-zÀ-ÿ\s()]{2,120}):\s*(?:●|&bull;|•)\s*/g, '<b class="block mt-4 mb-0.5 text-foreground font-bold text-[14px]">$1:</b><span class="text-primary inline-block mr-1.5 font-bold text-base leading-none">&bull;</span>')

    // Converte os circulos manuais restantes para formato HTML mais bonito
    .replace(/(?:●|&bull;|•)\s*/g, '<br/><span class="text-primary inline-block mr-1.5 mt-1.5 font-bold text-base leading-none">&bull;</span>')

    // Remove tags de imagem quebradas
    .replace(/<img[^>]*>/gi, '');

  // Limpa as tags HTML apenas para checar o comprimento real do texto lido
  const plainText = displayContent.replace(/<[^>]+>/g, '');
  const isLong = plainText.length > 200;

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <div
          className={`font-sans text-muted-foreground text-sm leading-relaxed
            [&>h1]:text-xl [&>h1]:font-bold [&>h1]:mb-3 [&>h1]:mt-4 [&>h1]:text-foreground
            [&>h2]:text-lg [&>h2]:font-bold [&>h2]:mb-2 [&>h2]:mt-4 [&>h2]:text-foreground
            [&>h3]:text-base [&>h3]:font-bold [&>h3]:mb-1 [&>h3]:mt-3 [&>h3]:text-foreground
            [&>p]:mb-3 last:[&>p]:mb-0
            [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-3
            [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-3
            [&_b]:font-bold [&_strong]:font-bold [&_b]:text-foreground [&_strong]:text-foreground
            [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-md [&_img]:my-3 [&_img]:border [&_img]:border-border [&_img]:shadow-sm
            ${!expanded && isLong ? 'line-clamp-3 overflow-hidden text-ellipsis break-words' : ''}
          `}
          dangerouslySetInnerHTML={{ __html: displayContent }}
        />
        {isLong && (
          <Button
            variant="link"
            size="sm"
            className="mt-2 px-0 font-medium text-primary hover:text-primary/80 transition-colors"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Ler menos ↑' : 'Ler mais ↓'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function ITDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, profile, roles, isAdmin } = useAuth();
  const { data: it, isLoading } = useInstrucaoTrabalho(id!);
  const updateIT = useUpdateIT();
  const descontinuarIT = useDescontinuarIT();
  const reativarIT = useReativarIT();
  const uploadAnexo = useUploadAnexo();
  const deleteAnexo = useDeleteAnexo();
  const permissions = usePermissions();

  const { data: solicitacoes } = useSolicitacoesAlteracao(id);
  const { data: versoes } = useVersoes(id);
  const createSolicitacao = useCreateSolicitacao();
  const respondSolicitacao = useRespondSolicitacao();
  const { data: aprovacoes } = useAprovacoesByIT(id);
  const createAprovacao = useCreateAprovacao();

  const [motivoDescontinuacao, setMotivoDescontinuacao] = useState('');
  const [respostaText, setRespostaText] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [solicitacaoTipo, setSolicitacaoTipo] = useState<'alteracao' | 'descontinuacao'>('alteracao');
  const [showSolicitacaoDialog, setShowSolicitacaoDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [motivoRecusa, setMotivoRecusa] = useState('');

  const handleStatusChange = async (newStatus: ITStatus, successMessage: string) => {
    if (!it) return;
    try {
      await updateIT.mutateAsync({ id: it.id, status: newStatus });
      toast({ title: successMessage });
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const handleReject = async () => {
    if (!it || !motivoRecusa.trim()) {
      toast({ title: 'Motivo obrigatório', variant: 'destructive' });
      return;
    }
    try {
      await updateIT.mutateAsync({ 
        id: it.id, 
        status: 'recusada', 
        motivo_recusa: motivoRecusa.trim(), 
        rejector_name: profile?.full_name 
      } as any);
      toast({ title: 'IT Recusada' });
      setShowRejectDialog(false);
      setMotivoRecusa('');
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const handleNextApprovalStep = async (intendedNivel?: 'revisor' | 'auditor' | 'controle_qualidade' | 'auditor_master') => {
    if (!it || !user) return;
    const isSupremo = isAdmin || roles?.includes('auditor_master') || roles?.includes('admin');

    // 1. Identifica o nível do selo baseado no parâmetro informado ou no status atual da IT
    let currentNivel = intendedNivel;
    if (!currentNivel) {
      if (it.status === 'em_revisao') currentNivel = 'revisor';
      else if (it.status === 'em_auditoria') currentNivel = 'auditor';
      else if (it.status === 'em_validacao_qualidade') currentNivel = 'controle_qualidade';
      else if (it.status === 'em_auditoria_master') currentNivel = 'auditor_master';
    }

    if (currentNivel) {
      try {
        await createAprovacao.mutateAsync({
          it_id: it.id,
          nivel: currentNivel,
          status: 'aprovado',
          aprovador_id: user.id,
          ...(isSupremo && currentNivel !== 'auditor' ? {} : { setor_id: profile?.setor_id })
        } as any);
      } catch (error) {
        console.error("Erro ao gravar aprovação:", error);
      }
    }

    const updatedAprovacoes = [
      ...(aprovacoes || []),
      { id: 'temp', nivel: currentNivel, status: 'aprovado', setor_id: profile?.setor_id } as any
    ];

    const envolveFinanceiro = !!(it as any).processo?.envolve_financeiro || !!(it as any).envolve_financeiro;
    const isCritical = it.nivel_criticidade === 'alto' || (it.nivel_criticidade as any) === 'critica';
    const isSpecialIT = it.intersetorial || isCritical || envolveFinanceiro;

    let nextStatus: ITStatus | null = null;

    if (it.status === 'em_revisao') {
      nextStatus = 'em_auditoria';
    }
    else if (it.status === 'em_auditoria') {
      let auditoresConcluidos = false;

      if (it.intersetorial) {
        if (isSupremo && currentNivel === 'auditor') {
          auditoresConcluidos = true; 
        } else {
          const relatedSectors = ((it as any).it_setores || []).map((is: any) => ({ id: is.setor_id }));
          auditoresConcluidos = allSectorsApproved(it.setor_responsavel_id, (it as any).setor_afetado_id, relatedSectors, updatedAprovacoes, 'auditor');
        }
      } else {
        auditoresConcluidos = (isSupremo && currentNivel === 'auditor') || updatedAprovacoes.some(a => a.nivel === 'auditor' && a.status === 'aprovado');
      }

      if (!auditoresConcluidos) {
        toast({ title: 'Selo registrado', description: 'Aguardando demais responsáveis.' });
        return;
      }

      const qcAlreadyApproved = updatedAprovacoes.some(a => a.nivel === 'controle_qualidade' && a.status === 'aprovado');

      if (isSpecialIT) {
        nextStatus = qcAlreadyApproved ? 'em_auditoria_master' : 'em_validacao_qualidade';
      } else {
        nextStatus = 'aprovada';
      }
    }
    else if (it.status === 'em_validacao_qualidade') {
      nextStatus = 'em_auditoria_master';
    }
    else if (it.status === 'em_auditoria_master') {
      nextStatus = 'aprovada';
    }

    if (nextStatus) {
      const msg = isSupremo ? `Avanço de status realizado` : `IT avançada para ${STATUS_LABELS[nextStatus]}`;
      await handleStatusChange(nextStatus, msg);
    }
  };

  const handleReativar = async () => {
    if (!it) return;
    try {
      await reativarIT.mutateAsync(it.id);
      toast({ title: 'IT Reativada!', description: 'Retornou ao rascunho.' });
    } catch (error: any) {
      toast({ title: 'Erro ao reativar', variant: 'destructive' });
    }
  };

  const handleFilesUpload = async (files: File[]) => {
    if (!user || !it) return;
    for (const file of files) {
      try { await uploadAnexo.mutateAsync({ file, itId: it.id, userId: user.id }); }
      catch (error) { toast({ title: 'Erro', variant: 'destructive' }); return; }
    }
    toast({ title: 'Enviados' }); setShowUploadForm(false);
  };

  const handleDeleteAnexo = async (anexo: Anexo) => {
    if (!it) return;
    try { await deleteAnexo.mutateAsync({ anexo, itId: it.id }); toast({ title: 'Excluído' }); }
    catch (error) { toast({ title: 'Erro', variant: 'destructive' }); }
  };

  const handleDescontinuar = async () => {
    if (!it || !motivoDescontinuacao.trim()) return;
    try { await descontinuarIT.mutateAsync({ id: it.id, motivo: motivoDescontinuacao }); toast({ title: 'Descontinuada' }); }
    catch (error) { toast({ title: 'Erro', variant: 'destructive' }); }
  };

  const handleRespondSolicitacao = async (solId: string, status: 'aprovada' | 'recusada') => {
    if (!user || !it) return;
    try { 
      await respondSolicitacao.mutateAsync({ id: solId, status, resposta: respostaText || undefined, respondido_por: user.id, it_id: it.id }); 
      toast({ title: 'Respondida' }); setRespostaText(''); 
    } catch (error) { toast({ title: 'Erro', variant: 'destructive' }); }
  };

  const handleSolicitarAcao = async () => {
    if (!it || !user || !justificativa.trim()) return;
    try {
      const prefix = solicitacaoTipo === 'descontinuacao' ? '[PEDIDO DE DESCONTINUAÇÃO] ' : '';
      await createSolicitacao.mutateAsync({ it_id: it.id, solicitante_id: user.id, justificativa: prefix + justificativa.trim() });
      toast({ title: 'Solicitação enviada' }); setJustificativa(''); setShowSolicitacaoDialog(false);
    } catch (error) { toast({ title: 'Erro', variant: 'destructive' }); }
  };

  if (isLoading) return <MainLayout><div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></MainLayout>;
  if (!it) return <MainLayout><div className="flex flex-col items-center justify-center py-12"><FileText className="mb-4 h-12 w-12 text-muted-foreground/50" /><Button onClick={() => navigate('/its')}>Voltar</Button></div></MainLayout>;

  const envolveFinanceiro = !!(it as any).processo?.envolve_financeiro || !!(it as any).envolve_financeiro;
  const isCritical = it.nivel_criticidade === 'alto' || (it.nivel_criticidade as any) === 'critica';
  const flowInfo = getFlowProgress(it.status, isCritical, it.intersetorial, envolveFinanceiro);
  
  const rejections = versoes?.filter((v: any) => v.alteracoes?.match(/IT RECUSADA/i)).slice(0, 3) || [];

  return (
    <MainLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* HEADER */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-bold tracking-tight">{it.codigo}</h1>
                <Badge className={STATUS_COLORS[it.status]}>{STATUS_LABELS[it.status]}</Badge>
                <Badge variant="outline" className={CRITICIDADE_COLORS[it.nivel_criticidade]}>{CRITICIDADE_LABELS[it.nivel_criticidade]}</Badge>
                <div className="flex items-center gap-3 ml-2 border-l pl-3 border-border">
                  {envolveFinanceiro && <div className="flex items-center gap-1.5 text-amber-600"><BadgeDollarSign className="h-4 w-4" /><span className="text-[10px] uppercase font-bold tracking-wider">Financeiro</span></div>}
                  {it.intersetorial && <div className="flex items-center gap-1.5 text-blue-600"><Building2 className="h-4 w-4" /><span className="text-[10px] uppercase font-bold tracking-wider">Intersetorial</span></div>}
                </div>
              </div>
              <p className="text-lg text-muted-foreground mt-1">{it.titulo}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Ações Gerais */}
            {(permissions.canRequestAlteration(it) || permissions.canRequestDiscontinuation(it)) && it.status !== 'descontinuada' && (
              <Dialog open={showSolicitacaoDialog} onOpenChange={setShowSolicitacaoDialog}>
                <DialogTrigger asChild><Button variant="outline" size="sm"><MessageSquarePlus className="mr-2 h-4 w-4" /> Solicitar</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Solicitação</DialogTitle></DialogHeader>
                  <div className="flex gap-2 my-2">
                    <Button variant={solicitacaoTipo === 'alteracao' ? 'default' : 'outline'} size="sm" onClick={() => setSolicitacaoTipo('alteracao')}>Alteração</Button>
                    <Button variant={solicitacaoTipo === 'descontinuacao' ? 'destructive' : 'outline'} size="sm" onClick={() => setSolicitacaoTipo('descontinuacao')}>Descontinuação</Button>
                  </div>
                  <Textarea placeholder="Justifique..." value={justificativa} onChange={(e) => setJustificativa(e.target.value)} rows={4} />
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setShowSolicitacaoDialog(false)}>Cancelar</Button>
                    <Button onClick={handleSolicitarAcao} variant={solicitacaoTipo === 'descontinuacao' ? 'destructive' : 'default'}>Enviar</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}

            {permissions.canEditIT(it) && it.status !== 'descontinuada' && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/its/${it.id}/editar`)}><Edit className="mr-2 h-4 w-4" /> Atualizar</Button>
            )}

            {permissions.canDescontinuar(it) && (
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="destructive" size="sm"><XCircle className="mr-2 h-4 w-4" /> Descontinuar</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Descontinuar IT?</AlertDialogTitle></AlertDialogHeader>
                  <Textarea placeholder="Motivo..." value={motivoDescontinuacao} onChange={(e) => setMotivoDescontinuacao(e.target.value)} />
                  <AlertDialogFooter>
                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDescontinuar} className="bg-destructive hover:bg-destructive/90">Confirmar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            {/* BOTOES DE STATUS/APROVACAO */}
            {permissions.canSendToReview(it) && <Button size="sm" onClick={() => handleStatusChange('em_revisao', 'Enviada')}>Enviar Revisão</Button>}
            {permissions.canSendToAudit(it) && <Button size="sm" onClick={() => handleNextApprovalStep('revisor')}>Aprovar Revisão</Button>}
            
            {(permissions.canRejectFromReview(it) || permissions.canRejectFromAudit(it) || permissions.canRejectFromQuality(it) || permissions.canRejectFromMaster(it)) && (
              <Button variant="destructive" size="sm" onClick={() => setShowRejectDialog(true)}>Rejeitar</Button>
            )}

            {permissions.canApproveFromAudit(it) && <Button size="sm" onClick={() => handleNextApprovalStep('auditor')}>Aprovar Auditoria</Button>}

            {permissions.canValidateQuality(it) && !aprovacoes?.some(a => a.nivel === 'controle_qualidade' && a.status === 'aprovado') && (
              <Button size="sm" onClick={() => handleNextApprovalStep('controle_qualidade')} className="bg-purple-600 hover:bg-purple-700 text-white">Validar Qualidade</Button>
            )}
            
            {permissions.canApproveCritical(it) && <Button size="sm" onClick={() => handleNextApprovalStep('auditor_master')}>Aprovar (Master)</Button>}
            {permissions.canPublish(it) && <Button variant="secondary" size="sm" onClick={() => handleStatusChange('publicada', 'Publicada')}>Publicar</Button>}
          </div>
        </div>

        {/* DIALOG DE REJEICAO */}
        <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Recusar Instrução de Trabalho</DialogTitle>
              <DialogDescription>A IT voltará para o status de Recusada.</DialogDescription>
            </DialogHeader>
            <Textarea
              placeholder="Motivo da recusa..."
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
              rows={4}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowRejectDialog(false)}>Cancelar</Button>
              <Button variant="destructive" onClick={handleReject} disabled={!motivoRecusa.trim()}>Confirmar Recusa</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* FLUXO */}
        {it.status !== 'descontinuada' && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Fluxo de Aprovação</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Progress value={flowInfo.progress} className="h-2" />
              <div className="flex justify-between">
                {flowInfo.steps.map((step) => (
                  <div key={step.status} className="flex flex-col items-center gap-1 text-center">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${step.current ? 'bg-primary text-primary-foreground' : step.completed ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                      {step.completed && !step.current ? '✓' : ''}
                    </div>
                    <span className={`text-[10px] w-12 ${step.current ? 'font-bold text-primary' : 'text-muted-foreground'}`}>{step.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* MAPEAMENTO BILATERAL */}
        {(it.setor_origem || it.setor_destino) && (
          <Card className="border-primary/10 bg-primary/5 shadow-sm overflow-hidden">
            <CardHeader className="py-3 px-4 border-b border-primary/10 bg-primary/10">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-primary">
                <GitBranch className="h-4 w-4" /> Mapeamento Bilateral do Processo
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="flex items-center justify-around p-6 gap-4 relative">
                {/* SETOR ORIGEM */}
                <div className="flex flex-col items-center gap-2 z-10 flex-1 text-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Início do Processo</div>
                  <div 
                    className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-md transition-transform hover:scale-105"
                    style={{ backgroundColor: it.setor_origem?.cor || '#94a3b8' }}
                  >
                    <Building2 className="h-7 w-7 text-white" />
                  </div>
                  <div className="font-bold text-foreground mt-1">{it.setor_origem?.nome || 'Não definido'}</div>
                  <div className="text-xs text-muted-foreground max-w-[120px]">{it.setor_origem?.descricao || 'Setor de abertura'}</div>
                </div>

                {/* SETA DE FLUXO */}
                <div className="flex flex-col items-center justify-center pointer-events-none">
                  <div className="h-[2px] w-12 md:w-24 bg-gradient-to-r from-primary/20 via-primary to-primary/20 relative">
                     <div className="absolute right-0 -top-1 border-y-4 border-y-transparent border-l-8 border-l-primary"></div>
                  </div>
                </div>

                {/* SETOR DESTINO */}
                <div className="flex flex-col items-center gap-2 z-10 flex-1 text-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Finalização</div>
                  <div 
                    className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-md transition-transform hover:scale-105"
                    style={{ backgroundColor: it.setor_destino?.cor || '#94a3b8' }}
                  >
                    <CheckCircle className="h-7 w-7 text-white" />
                  </div>
                  <div className="font-bold text-foreground mt-1">{it.setor_destino?.nome || 'Não definido'}</div>
                  <div className="text-xs text-muted-foreground max-w-[120px]">{it.setor_destino?.descricao || 'Setor de conclusão'}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* CARDS INFO */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg text-white" style={{ backgroundColor: it.setor_responsavel?.cor ?? '#3B82F6' }}><Building2 className="h-5 w-5" /></div><div><p className="text-xs text-muted-foreground">Setor</p><p className="font-medium truncate">{it.setor_responsavel?.nome}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground"><GitBranch className="h-5 w-5" /></div><div><p className="text-xs text-muted-foreground">Versão</p><p className="font-medium">v{it.versao_atual}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Calendar className="h-5 w-5" /></div><div><p className="text-xs text-muted-foreground">Criada em</p><p className="font-medium">{format(new Date(it.created_at), "dd/MM/yyyy")}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground"><AlertTriangle className="h-5 w-5" /></div><div><p className="text-xs text-muted-foreground">Criticidade</p><p className="font-medium truncate">{CRITICIDADE_LABELS[it.nivel_criticidade]}</p></div></CardContent></Card>
        </div>

        {/* HISTORICO DE RECUSAS */}
        {rejections.length > 0 && (
          <Card className="border-red-200 bg-red-50/10">
            <CardHeader className="pb-2"><CardTitle className="text-red-700 flex items-center gap-2 text-lg"><AlertTriangle className="h-5 w-5" />Histórico de Recusas</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {rejections.map((v: any) => {
                const motive = v.alteracoes?.match(/Motivo:\s*(.+)/i)?.[1] || v.alteracoes;
                return (
                  <div key={v.id} className="rounded-md bg-white p-3 border border-red-100 shadow-sm">
                    <p className="text-sm font-medium text-red-900 leading-relaxed">{motive}</p>
                    <div className="flex justify-between items-center mt-2">
                       <span className="text-[10px] font-bold text-red-700 uppercase">Por: {(v as any).autor_nome || v.autor?.full_name || 'Desconhecido'}</span>
                       <span className="text-[10px] text-red-500 font-medium">{format(new Date(v.created_at), "dd MMM yyyy HH:mm", { locale: ptBR })}</span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* SETORES AFETADOS */}
        {it.intersetorial && (
          <>
            <Card className="border-primary/20">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-lg"><Building2 className="h-5 w-5 text-primary" />Setores Afetados</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {((it as any).it_setores || []).map((is: any, idx: number) => (
                    <Badge key={idx} variant="outline" className="text-xs" style={{ borderColor: is.setor?.cor, color: is.setor?.cor }}>
                      {is.setor?.nome}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
            {it.setor_responsavel && ['em_auditoria', 'em_validacao_qualidade', 'em_auditoria_master'].includes(it.status) && (
              <IntersetorialApprovalStatus 
                setorResponsavel={it.setor_responsavel} 
                setorAfetado={(it as any).setor_afetado} 
                setoresRelacionados={((it as any).it_setores || []).map((is: any) => is.setor).filter(Boolean)} 
                aprovacoes={aprovacoes || []} 
                nivel="auditor" 
              />
            )}
          </>
        )}

        {/* SELOS */}
        {aprovacoes && aprovacoes.some(a => a.status === 'aprovado') && !['rascunho', 'recusada'].includes(it.status) && (
          <Card><CardHeader><CardTitle className="text-lg">Selos de Aprovação</CardTitle></CardHeader>
            <CardContent><div className="flex flex-wrap gap-2">{aprovacoes.filter(a => a.status === 'aprovado').map(a => (<ApprovalBadge key={a.id} nivel={a.nivel} status={a.status} aprovadorName={a.aprovador?.full_name} setorName={a.setor?.nome} />))}</div></CardContent>
          </Card>
        )}

        {/* CONTEUDO */}
        {[
          { key: 'objetivo', title: '1. Objetivo' },
          { key: 'aplicacao', title: '2. Aplicação' },
          { key: 'responsabilidade', title: '3. Responsabilidade' },
          { key: 'passo_a_passo', title: '4. Passo a Passo' },
          { key: 'consideracoes_finais', title: '5. Considerações Finais' },
        ].map(({ key, title }) => {
          const content = (it as any)[key];
          if (!content) return null;
          return <ExpandableContentCard key={key} title={title} content={content} />;
        })}

        {/* SOLICITACOES */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><MessageSquarePlus className="h-5 w-5" /> Solicitações de Modificação</CardTitle></CardHeader>
          <CardContent>
            {!solicitacoes || solicitacoes.length === 0 ? <p className="text-sm text-muted-foreground italic">Nenhuma solicitação.</p> : (
              <div className="space-y-4">
                {solicitacoes.map((sol) => (
                  <div key={sol.id} className="rounded-lg border p-4 bg-muted/5">
                    <div className="flex items-center justify-between mb-2">
                       <Badge variant={sol.status === 'pendente' ? 'outline' : 'default'}>{sol.status}</Badge>
                       <span className="text-[10px] text-muted-foreground">{format(new Date(sol.created_at), "dd/MM HH:mm")}</span>
                    </div>
                    <p className="text-sm">{sol.justificativa}</p>
                    {sol.status === 'pendente' && permissions.canManageSolicitacoes(it) && (
                      <div className="flex gap-2 pt-3 mt-3 border-t">
                        <Textarea placeholder="Resposta..." value={respostaText} onChange={(e) => setRespostaText(e.target.value)} rows={2} className="flex-1" />
                        <div className="flex flex-col gap-1">
                          <Button size="sm" onClick={() => handleRespondSolicitacao(sol.id, 'aprovada')} className="bg-green-600 hover:bg-green-700">Aprovar</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleRespondSolicitacao(sol.id, 'recusada')}>Recusar</Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ANEXOS */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><Paperclip className="h-5 w-5" />Anexos</CardTitle>
            {it.status !== 'descontinuada' && <Button variant="outline" size="sm" onClick={() => setShowUploadForm(!showUploadForm)}><Plus className="mr-2 h-4 w-4" /> Adicionar</Button>}
          </CardHeader>
          <CardContent>
            {showUploadForm && <div className="rounded-lg border p-4 bg-muted/30 mb-4"><FileUpload onFilesSelected={handleFilesUpload} isUploading={uploadAnexo.isPending} /></div>}
            <AnexosList anexos={it.anexos || []} onDelete={handleDeleteAnexo} isDeleting={deleteAnexo.isPending} canDelete={it.status === 'rascunho'} />
          </CardContent>
        </Card>

        <VersionHistory itId={it.id} currentVersion={it.versao_atual} />

        {/* DESCONTINUADO */}
        {it.status === 'descontinuada' && (
          <Card className="border-destructive/30 bg-destructive/5">
            <CardHeader><CardTitle className="text-destructive">IT Descontinuada</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm"><strong>Data:</strong> {it.data_descontinuacao ? format(new Date(it.data_descontinuacao), "dd/MM/yyyy") : 'N/A'}</p>
              <p className="mt-2 text-sm italic">"{it.motivo_descontinuacao || 'Sem motivo informado'}"</p>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}