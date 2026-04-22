import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { useProcesso, useUpdateProcesso, useCreateProcesso, useDescontinuarProcesso } from '@/hooks/useProcessos'; 
import { useAprovacoesProcesso, useCreateAprovacaoProcesso } from '@/hooks/useAprovacoesProcesso'; 
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { ApprovalBadge } from '@/components/aprovacoes/ApprovalBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { CRITICIDADE_LABELS, CRITICIDADE_COLORS } from '@/types';
import { ArrowLeft, Loader2, CheckCircle, AlertTriangle, Building2, BadgeDollarSign, GitBranch, Calendar, ShieldCheck, XCircle, Bot, Users, History, RotateCw, GitCompare, Trash2, FileEdit } from 'lucide-react';
import { format } from 'date-fns';

const FLOW_STEPS = [
  { status: 'pendente_auditores', label: 'Auditores' },
  { status: 'pendente_cq', label: 'Qualidade' },
  { status: 'pendente_master', label: 'Master' },
  { status: 'aprovado', label: 'Aprovado' }
];

function getProcessFlowProgress(status: string, intersetorial: boolean) {
  let steps = [];
  if (intersetorial) steps.push('pendente_auditores');
  steps.push('pendente_cq', 'pendente_master', 'aprovado');
  
  if (['rejeitado', 'descontinuado', 'inativo'].includes(status)) {
      return { steps: steps.map(s => ({ status: s, label: FLOW_STEPS.find(f => f.status === s)?.label || s, completed: false, current: false })), progress: 0 };
  }

  const currentIndex = steps.indexOf(status);
  const progress = currentIndex >= 0 ? ((currentIndex + 1) / steps.length) * 100 : 0;
  
  return {
    steps: steps.map(s => ({ status: s, label: FLOW_STEPS.find(f => f.status === s)?.label ?? s, completed: currentIndex >= steps.indexOf(s), current: s === status, })),
    progress,
  };
}

const RastroItem = ({ a }: { a: any }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const iaMotivo = a.ia_parecer?.motivo || "";
  const hasLongText = iaMotivo.length > 100;

  return (
    <div className="flex flex-col gap-3 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800/60 shadow-sm transition-all w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <ApprovalBadge nivel={a.nivel} status={a.status} aprovadorName={a.profiles?.full_name} setorName={a.setores?.nome} />
        <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium bg-white dark:bg-slate-950 px-2 py-1 rounded-md border dark:border-slate-800 shadow-sm w-fit">
          <Calendar size={12} /> {format(new Date(a.created_at), "dd/MM/yyyy 'às' HH:mm")}
        </span>
      </div>
      
      {a.comentario && (
        <div className="mt-1 pl-3 border-l-2 border-orange-400/70 dark:border-orange-500/50">
          <p className="text-[11px] font-bold text-orange-700 dark:text-orange-500/90 uppercase tracking-wider mb-1">Justificativa de Aprovação (Bypass)</p>
          <p className="text-sm text-slate-700 dark:text-slate-300 italic">"{a.comentario}"</p>
        </div>
      )}

      {a.ia_parecer && (
        <div className="mt-1 pl-3 border-l-2 border-indigo-400/70 dark:border-indigo-500/50 flex flex-col items-start">
           <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400/90 uppercase tracking-wider mb-1">Veredito da I.A ({a.nivel.replace('_', ' ')})</p>
           <div className={`text-sm text-slate-600 dark:text-slate-400 transition-all ${!isExpanded && hasLongText ? 'line-clamp-2' : ''}`}>
             <Badge variant="outline" className={`text-[10px] h-5 px-1.5 py-0 mr-2 border-none uppercase ${a.ia_parecer.status === 'aprovado' ? 'bg-green-500/10 text-green-600 dark:text-green-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'}`}>
               {a.ia_parecer.status}
             </Badge>
             {iaMotivo}
           </div>
           {hasLongText && (
             <button onClick={() => setIsExpanded(!isExpanded)} className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 hover:underline mt-1.5">
               {isExpanded ? 'Recolher detalhes' : 'Ler parecer completo'}
             </button>
           )}
        </div>
      )}
    </div>
  );
};

const DiffRow = ({ label, oldVal, newVal }: { label: string, oldVal: string, newVal: string }) => {
  const isChanged = oldVal !== newVal;
  return (
    <div className="flex flex-col gap-1.5 mb-5">
      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</span>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`p-3 rounded-lg border text-sm ${isChanged ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50 text-red-800 dark:text-red-300 line-through opacity-80' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'}`}>
          {oldVal || <span className="italic opacity-50">Não informado</span>}
        </div>
        <div className={`p-3 rounded-lg border text-sm ${isChanged ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/50 text-green-800 dark:text-green-300 font-medium' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'}`}>
          {newVal || <span className="italic opacity-50">Não informado</span>}
        </div>
      </div>
    </div>
  );
};

export default function ProcessoDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, profile, roles, isAdmin } = useAuth();
  
  const { data: processo, isLoading } = useProcesso(id!);
  const updateProcesso = useUpdateProcesso();
  const createProcesso = useCreateProcesso();
  const { data: aprovacoes } = useAprovacoesProcesso(id!);
  const createAprovacao = useCreateAprovacaoProcesso();

  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [motivoRecusa, setMotivoRecusa] = useState('');

  const [descontinuarModalOpen, setDescontinuarModalOpen] = useState(false);
  const [motivoDescontinuacao, setMotivoDescontinuacao] = useState('');
  const descontinuarProcesso = useDescontinuarProcesso();

  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [pendingApprovalLevel, setPendingApprovalLevel] = useState<'auditor' | 'controle_qualidade' | 'auditor_master' | null>(null);
  const [approvalAiResult, setApprovalAiResult] = useState<any>(null);
  const [isEvaluatingApprovalAI, setIsEvaluatingApprovalAI] = useState(false);
  const [approvalJustificativa, setApprovalJustificativa] = useState('');
  const [didRunApprovalAI, setDidRunApprovalAI] = useState(false);

  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [versionToCompare, setVersionToCompare] = useState<any>(null);

  const isSupremo = isAdmin || roles?.includes('auditor_master') || roles?.includes('admin');
  const canApproveAudit = isSupremo || (roles?.includes('auditor') && processo?.setor_afetado_ids?.includes(profile?.setor_id));
  const canValidateCQ = isSupremo || roles?.includes('controle_qualidade');
  const canApproveMaster = isSupremo || roles?.includes('auditor_master');

  const rootId = processo?.processo_pai_id || processo?.id;
  const { data: versoes, isLoading: loadingVersoes } = useQuery({
    queryKey: ['processo_versoes', rootId],
    queryFn: async () => {
      if (!rootId) return [];
      const { data, error } = await supabase.from('processos').select('*').or(`id.eq.${rootId},processo_pai_id.eq.${rootId}`).order('versao', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!rootId,
  });

  const handleRestaurarVersao = async (versaoAntigaId: string, numVersaoAntiga: number) => {
    try {
      const { data: oldData, error } = await supabase.from('processos').select('*').eq('id', versaoAntigaId).single();
      if (error) throw error;
      const { id: oldId, created_at, updated_at, ...restData } = oldData;
      await createProcesso.mutateAsync({
        ...restData, processo_pai_id: rootId, versao: (processo.versao || 1) + 1,
        justificativa_alteracao: `[RESTAURAÇÃO] Retornando para a estrutura da v${numVersaoAntiga}`,
        status: oldData.intersetorial ? 'pendente_auditores' : 'pendente_cq', ativo: false, ia_parecer: null, justificativa_ia: null
      } as any);
      toast({ title: 'Restauração Iniciada', description: `Um rascunho baseado na v${numVersaoAntiga} foi criado.` });
      navigate('/processos');
    } catch (err: any) { toast({ title: 'Erro ao restaurar', description: err.message, variant: 'destructive' }); }
  };

  const handleStatusChange = async (newStatus: string, isFinal: boolean = false, customMsg?: string) => {
    if (!processo) return;
    try { await updateProcesso.mutateAsync({ id: processo.id, status: newStatus, ativo: isFinal }); toast({ title: customMsg || `Processo avançado para ${newStatus.replace('_', ' ')}` }); } 
    catch (error: any) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); }
  };

  const handleReject = async () => {
    if (!processo || !motivoRecusa.trim()) { toast({ title: 'Motivo obrigatório', variant: 'destructive' }); return; }
    try {
      await updateProcesso.mutateAsync({ id: processo.id, status: 'rejeitado', ativo: false });
      await createAprovacao.mutateAsync({ processo_id: processo.id, nivel: processo.status.replace('pendente_', ''), status: 'rejeitado', comentario: motivoRecusa.trim(), aprovador_id: user?.id });
      toast({ title: 'Processo Recusado' }); setShowRejectDialog(false); setMotivoRecusa('');
    } catch (error: any) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); }
  };

  const handleDescontinuarNoDetalhe = async () => {
    if (!processo || !motivoDescontinuacao.trim()) {
      toast({ 
        title: 'Justificativa obrigatória', 
        variant: 'destructive' 
      });
      return;
    }

    try {
      await descontinuarProcesso.mutateAsync({
        processoId: processo.id,
        justificativa: motivoDescontinuacao.trim()
      });
      
      toast({ 
        title: 'Processo Descontinuado', 
        description: 'O processo foi descontinuado com sucesso.' 
      });
      
      setDescontinuarModalOpen(false);
      setMotivoDescontinuacao('');
      navigate('/processos');
    } catch (error: any) {
      toast({ 
        title: 'Erro ao descontinuar', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
  };

  const allSectorsApprovedProcesso = (responsavelId: string, affectedIds: string[], currentAprovacoes: any[]) => {
    const requiredSetores = new Set([responsavelId, ...affectedIds]);
    const aprovadosSetores = new Set(currentAprovacoes.filter(a => a.nivel === 'auditor' && a.status === 'aprovado').map(a => a.setor_id));
    for (let required of requiredSetores) if (!aprovadosSetores.has(required)) return false;
    return true;
  };

  const openApprovalModal = (nivel: 'auditor' | 'controle_qualidade' | 'auditor_master') => {
    setPendingApprovalLevel(nivel); setApprovalAiResult(null); setApprovalJustificativa(''); setDidRunApprovalAI(false); setApprovalModalOpen(true);
  };

  const handleApprovalAIEvaluation = async () => {
    if (!processo) return;
    setIsEvaluatingApprovalAI(true);
    try {
      const formData = {
        nome: processo.nome, descricao: processo.descricao, setor_id: processo.setor_id, nivel_criticidade: processo.nivel_criticidade, 
        intersetorial: processo.intersetorial, envolve_financeiro: processo.envolve_financeiro, setores_afetados: processo.setor_afetado_ids || [],
        descricao_responsabilidades: processo.descricao_responsabilidades, eh_inicio_fluxo: processo.eh_inicio_fluxo,
        processo_anterior_id: processo.processo_anterior_id, eh_finalizacao: processo.eh_finalizacao, processo_proximo_id: processo.processo_proximo_id
      };
      const { data, error } = await supabase.functions.invoke('evaluate-process', { body: { formData } });
      if (error) throw new Error(error.message);
      setApprovalAiResult(data); setDidRunApprovalAI(true);
    } catch (err: any) { toast({ title: 'Erro na Análise de I.A', description: err.message, variant: 'destructive' }); } 
    finally { setIsEvaluatingApprovalAI(false); }
  };

  const confirmApproval = async () => {
    if (!processo || !user || !pendingApprovalLevel) return;
    try {
      await createAprovacao.mutateAsync({
        processo_id: processo.id, nivel: pendingApprovalLevel, status: 'aprovado', aprovador_id: user.id,
        ...(isSupremo && pendingApprovalLevel !== 'auditor' ? {} : { setor_id: profile?.setor_id }),
        comentario: approvalJustificativa || undefined, ia_parecer: approvalAiResult || null
      });

      const updatedAprovacoes = [...(aprovacoes || []), { id: 'temp', nivel: pendingApprovalLevel, status: 'aprovado', setor_id: profile?.setor_id }];
      let nextStatus: string | null = null;

      if (processo.status === 'pendente_auditores') {
        let auditoresConcluidos = false;
        if (processo.intersetorial) {
          if (isSupremo && pendingApprovalLevel === 'auditor') auditoresConcluidos = true; 
          else auditoresConcluidos = allSectorsApprovedProcesso(processo.setor_id, processo.setor_afetado_ids || [], updatedAprovacoes);
        } else { auditoresConcluidos = true; }
        if (!auditoresConcluidos) { toast({ title: 'Selo registrado', description: 'Aguardando demais responsáveis.' }); setApprovalModalOpen(false); return; }
        nextStatus = 'pendente_cq';
      } 
      else if (processo.status === 'pendente_cq') nextStatus = 'pendente_master';
      else if (processo.status === 'pendente_master') nextStatus = 'aprovado';

      if (nextStatus) { await handleStatusChange(nextStatus, nextStatus === 'aprovado', isSupremo ? `Aprovação registrada e avançada.` : undefined); }
      setApprovalModalOpen(false);
    } catch (error) { toast({ title: 'Erro ao aprovar', variant: 'destructive' }); }
  };

  const openCompareModal = (v: any) => { setVersionToCompare(v); setCompareModalOpen(true); };

  if (isLoading) return <MainLayout><div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></MainLayout>;
  if (!processo) return <MainLayout><div className="text-center py-12"><p className="text-muted-foreground">Processo não encontrado.</p><Button className="mt-4" onClick={() => navigate('/processos')}>Voltar</Button></div></MainLayout>;

  const flowInfo = getProcessFlowProgress(processo.status, processo.intersetorial);
  const requireJustification = !didRunApprovalAI || (approvalAiResult && approvalAiResult.status !== 'aprovado');

  return (
    <MainLayout>
      <div className="mx-auto max-w-4xl space-y-6 pb-20">
        
        {/* HEADER E AÇÕES */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/processos')}><ArrowLeft className="h-5 w-5" /></Button>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">{processo.nome}</h1>
                <Badge variant="outline" className={`${CRITICIDADE_COLORS[processo.nivel_criticidade as any]} border-border`}>{CRITICIDADE_LABELS[processo.nivel_criticidade as any]}</Badge>
                {processo.status === 'rejeitado' && <Badge variant="destructive">Rejeitado</Badge>}
                {processo.status === 'inativo' && <Badge variant="secondary">Inativo</Badge>}
                {processo.status === 'aprovado' && <Badge className="bg-green-600">Ativo</Badge>}
              </div>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{processo.setor?.nome}</span>
                {(processo.envolve_financeiro || processo.intersetorial) && <span className="text-muted-foreground text-xs">•</span>}
                {processo.envolve_financeiro && <div className="flex items-center gap-1 text-amber-600 dark:text-amber-500"><BadgeDollarSign className="h-3.5 w-3.5" /><span className="text-[10px] uppercase font-bold">Financeiro</span></div>}
                {processo.intersetorial && <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400"><Building2 className="h-3.5 w-3.5" /><span className="text-[10px] uppercase font-bold">Intersetorial</span></div>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!['aprovado', 'rejeitado', 'descontinuado', 'inativo'].includes(processo.status) && (
              <>
                <Button variant="destructive" size="sm" onClick={() => setShowRejectDialog(true)}><XCircle className="h-4 w-4 mr-2" /> Rejeitar</Button>
                {processo.status === 'pendente_auditores' && canApproveAudit && (<Button size="sm" onClick={() => openApprovalModal('auditor')} className="bg-blue-600 hover:bg-blue-700"><ShieldCheck className="h-4 w-4 mr-2"/> {isSupremo ? 'Aprovar Auditoria (Admin)' : 'Aprovar Auditoria'}</Button>)}
                {processo.status === 'pendente_cq' && canValidateCQ && (<Button size="sm" onClick={() => openApprovalModal('controle_qualidade')} className="bg-cyan-600 hover:bg-cyan-700 text-white"><ShieldCheck className="h-4 w-4 mr-2"/> {isSupremo ? 'Validar Qualidade (Admin)' : 'Validar Qualidade'}</Button>)}
                {processo.status === 'pendente_master' && canApproveMaster && (<Button size="sm" onClick={() => openApprovalModal('auditor_master')} className="bg-emerald-600 hover:bg-emerald-700 text-white"><CheckCircle className="h-4 w-4 mr-2"/> Aprovação Final</Button>)}
              </>
            )}
            {processo?.status === 'aprovado' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/processos/editar/${processo.id}`)}
              >
                <FileEdit className="h-4 w-4 mr-2" />
                Alterar Processo
              </Button>
            )}
            {processo?.status === 'aprovado' && (canApproveMaster || isSupremo) && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  setDescontinuarModalOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Descontinuar Processo
              </Button>
            )}
          </div>
        </div>

        {/* PROGRESSO DO FLUXO */}
        {!['rejeitado', 'descontinuado', 'inativo'].includes(processo.status) && (
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-lg">Andamento da Validação</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Progress value={flowInfo.progress} className="h-2" />
              <div className="flex justify-between">
                {flowInfo.steps.map((step) => (
                  <div key={step.status} className="flex flex-col items-center gap-1">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${step.current ? 'bg-primary text-primary-foreground shadow-md' : step.completed ? 'bg-primary/20 text-primary' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>{step.completed && !step.current ? '✓' : ''}</div>
                    <span className={`text-xs text-center max-w-[70px] ${step.current ? 'font-bold text-primary' : 'text-muted-foreground'}`}>{step.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* CARDS INFO */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white"><Building2 className="h-5 w-5" /></div><div><p className="text-xs text-muted-foreground">Setor</p><p className="font-medium line-clamp-1" title={processo.setor?.nome}>{processo.setor?.nome}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800"><GitBranch className="h-5 w-5 text-slate-500" /></div><div><p className="text-xs text-muted-foreground">Versão</p><p className="font-medium">v{processo.versao || 1}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800"><Calendar className="h-5 w-5 text-slate-500" /></div><div><p className="text-xs text-muted-foreground">Criado em</p><p className="font-medium">{format(new Date(processo.created_at), "dd/MM/yyyy")}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800"><AlertTriangle className="h-5 w-5 text-slate-500" /></div><div><p className="text-xs text-muted-foreground">Criticidade</p><p className="font-medium">{CRITICIDADE_LABELS[processo.nivel_criticidade as any]}</p></div></CardContent></Card>
        </div>

        {/* INFORMAÇÕES DO PROCESSO */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Descrição do Processo</CardTitle></CardHeader>
          <CardContent><p className="text-slate-700 dark:text-slate-300 leading-relaxed">{processo.descricao}</p></CardContent>
        </Card>

        {processo.intersetorial && (
          <Card className={`border-2 transition-all ${['aprovado'].includes(processo.status) ? 'bg-slate-50 border-slate-200 dark:bg-slate-900 dark:border-slate-800' : 'border-blue-500/30'}`}>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-lg"><Users className="h-5 w-5 text-blue-500" />Responsabilidades Intersetoriais</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{processo.descricao_responsabilidades}</p>
              <div className="text-sm pt-2"><strong>Setores Envolvidos:</strong>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {processo.setores_afetados_detalhes?.map((setor: any) => (<Badge key={setor.id} variant="outline" className="text-xs font-semibold bg-white dark:bg-slate-950">{setor.nome}</Badge>))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-slate-50/50 dark:bg-slate-900/50 border-dashed">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><GitBranch className="h-5 w-5 text-slate-400"/> Cadeia Operacional</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-center justify-between text-sm gap-4">
              <div className="flex flex-col gap-1 w-full sm:w-1/3 text-center p-3 bg-white dark:bg-slate-950 rounded-lg border dark:border-slate-800">
                <span className="text-xs font-bold text-slate-400 uppercase">Processo Anterior</span>
                <span className={processo.eh_inicio_fluxo ? "text-green-600 font-semibold" : "font-medium"}>{processo.eh_inicio_fluxo ? "Início de Fluxo" : (processo.processo_anterior?.nome || "Não mapeado")}</span>
              </div>
              <ArrowLeft className="hidden sm:block h-5 w-5 text-slate-300 rotate-180 shrink-0"/>
              <div className="flex flex-col gap-1 w-full sm:w-1/3 text-center p-3 bg-primary/10 border border-primary/20 rounded-lg">
                <span className="text-xs font-bold text-primary uppercase">Processo Atual</span><span className="font-bold text-primary line-clamp-1" title={processo.nome}>{processo.nome}</span>
              </div>
              <ArrowLeft className="hidden sm:block h-5 w-5 text-slate-300 rotate-180 shrink-0"/>
              <div className="flex flex-col gap-1 w-full sm:w-1/3 text-center p-3 bg-white dark:bg-slate-950 rounded-lg border dark:border-slate-800">
                <span className="text-xs font-bold text-slate-400 uppercase">Próximo Processo</span>
                <span className={processo.eh_finalizacao ? "text-red-500 font-semibold" : "font-medium"}>{processo.eh_finalizacao ? "Fim de Fluxo" : (processo.processo_proximo?.nome || "Não mapeado")}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ========================================================= */}
        {/* BLOCOS 100% LARGURA - ORDEM AJUSTADA                      */}
        {/* ========================================================= */}

        {/* 1. VEREDITO INICIAL DA I.A */}
        {processo.ia_parecer && (
          <Card className="border-indigo-100 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-slate-950">
            <CardHeader className="pb-2"><CardTitle className="text-lg font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-2"><Bot className="h-5 w-5"/> Veredito Inicial da I.A (Avaliado na Criação)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-slate-600 dark:text-slate-400">Status Sugerido:</span> 
                <Badge variant="outline" className={`border-none ${processo.ia_parecer.status === 'aprovado' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : processo.ia_parecer.status === 'alerta' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>{processo.ia_parecer.status.toUpperCase()}</Badge>
              </div>
              <p className="text-slate-700 dark:text-slate-300 text-sm leading-relaxed italic">"{processo.ia_parecer.motivo}"</p>
              
              {processo.justificativa_ia && (
                <div className="mt-4 pt-4 border-t border-indigo-100 dark:border-indigo-900/50">
                  <p className="text-xs font-bold text-orange-600 dark:text-orange-500 mb-1 uppercase tracking-wider">Justificativa do Autor (Ignorou a I.A):</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-lg border dark:border-slate-800 shadow-sm">"{processo.justificativa_ia}"</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 2. HISTÓRICO DE VERSÕES */}
        <Card className="border-slate-200 dark:border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-4 bg-slate-50/50 dark:bg-slate-900/20">
            <CardTitle className="flex items-center gap-2 text-lg"><History className="h-5 w-5 text-slate-500" /> Histórico de Versões do Processo</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {loadingVersoes ? (
              <div className="flex justify-center p-4"><Loader2 className="animate-spin text-slate-400" /></div>
            ) : !versoes || versoes.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">Nenhum histórico de versão encontrado.</p>
            ) : (
              <div className="space-y-4">
                {versoes.map((v: any) => {
                  const isCurrent = v.id === processo.id;
                  return (
                    <div key={v.id} className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border transition-all ${isCurrent ? 'bg-primary/5 border-primary/30 shadow-sm' : 'bg-white dark:bg-slate-950 dark:border-slate-800'}`}>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-800 dark:text-slate-200">Versão {v.versao || 1}</span>
                          {isCurrent && <Badge variant="default" className="text-[10px] h-4 px-1 py-0">Atual</Badge>}
                          <Badge variant="outline" className={`text-[10px] h-4 px-1 py-0 border-none uppercase ${
                            v.status === 'aprovado' 
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                              : v.status === 'descontinuado'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              : v.status === 'substituido'
                              ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                              : v.status === 'rejeitado' 
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {v.status === 'descontinuado' 
                              ? 'DESCONTINUADO'
                              : v.status === 'substituido'
                              ? 'SUBSTITUÍDO' 
                              : v.status.replace('pendente_', 'Validação ')
                            }
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1"><Calendar size={12}/> Atualizado em {format(new Date(v.created_at), "dd/MM/yyyy 'às' HH:mm")}</p>
                        {v.justificativa_alteracao && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 italic mt-2 bg-slate-50 dark:bg-slate-900 p-2 rounded border dark:border-slate-800 line-clamp-2">"{v.justificativa_alteracao}"</p>
                        )}
                      </div>

                      <div className="mt-4 sm:mt-0 flex flex-wrap gap-2">
                        {!isCurrent && (
                           <Button variant="outline" size="sm" onClick={() => openCompareModal(v)} className="text-xs text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-900/10 hover:bg-blue-100 dark:hover:bg-blue-900/30">
                             <GitCompare className="h-3.5 w-3.5 mr-1.5" /> Comparar
                           </Button>
                        )}
                        {!isCurrent && processo.status === 'aprovado' && (
                          <Button variant="outline" size="sm" onClick={() => handleRestaurarVersao(v.id, v.versao)} className="text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                            <RotateCw className="h-3.5 w-3.5 mr-1.5" /> Restaurar
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. RASTRO DE AUDITORIA */}
        {aprovacoes && aprovacoes.filter(a => a.status === 'aprovado').length > 0 && (
          <Card className="border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/10">
            <CardHeader className="pb-4 border-b dark:border-slate-800">
              <CardTitle className="text-lg flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary"/> Rastro de Auditoria e Aprovações</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="flex flex-col gap-4">
                {aprovacoes.filter(a => a.status === 'aprovado').map(a => (<RastroItem key={a.id} a={a} />))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ========================================================= */}
        {/* MODAIS                                                    */}
        {/* ========================================================= */}

        {/* MODAL DE COMPARAÇÃO DE VERSÕES (DIFF) */}
        <Dialog open={compareModalOpen} onOpenChange={setCompareModalOpen}>
          <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
            <DialogHeader className="border-b dark:border-slate-800 pb-4 mb-4">
              <DialogTitle className="flex items-center gap-2 text-xl"><GitCompare className="text-primary" /> Comparação de Versões</DialogTitle>
              <DialogDescription>As marcações em <span className="text-red-500 font-bold">vermelho</span> representam como o processo era antes, e as em <span className="text-green-500 font-bold">verde</span> representam as alterações na versão atual.</DialogDescription>
            </DialogHeader>

            {versionToCompare && processo && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 text-center sticky top-0 bg-white dark:bg-slate-950 pt-2 pb-4 border-b dark:border-slate-800 z-10">
                  <div className="p-3 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-900/50"><p className="font-bold text-red-800 dark:text-red-400">Versão Anterior (v{versionToCompare.versao || 1})</p></div>
                  <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900/50"><p className="font-bold text-green-800 dark:text-green-400">Versão Atual (v{processo.versao || 1})</p></div>
                </div>

                <DiffRow label="Nome do Processo" oldVal={versionToCompare.nome} newVal={processo.nome} />
                <DiffRow label="Nível de Criticidade" oldVal={versionToCompare.nivel_criticidade.toUpperCase()} newVal={processo.nivel_criticidade.toUpperCase()} />
                <DiffRow label="Envolve Financeiro" oldVal={versionToCompare.envolve_financeiro ? "SIM" : "NÃO"} newVal={processo.envolve_financeiro ? "SIM" : "NÃO"} />
                <DiffRow label="Processo Intersetorial" oldVal={versionToCompare.intersetorial ? "SIM" : "NÃO"} newVal={processo.intersetorial ? "SIM" : "NÃO"} />
                <DiffRow label="Descrição Principal" oldVal={versionToCompare.descricao} newVal={processo.descricao} />
                {(versionToCompare.intersetorial || processo.intersetorial) && (<DiffRow label="Responsabilidades Intersetoriais" oldVal={versionToCompare.descricao_responsabilidades || ''} newVal={processo.descricao_responsabilidades || ''} />)}
                <DiffRow label="O Processo Inicia o Fluxo?" oldVal={versionToCompare.eh_inicio_fluxo ? "SIM" : "NÃO"} newVal={processo.eh_inicio_fluxo ? "SIM" : "NÃO"} />
                <DiffRow label="O Processo Finaliza o Fluxo?" oldVal={versionToCompare.eh_finalizacao ? "SIM" : "NÃO"} newVal={processo.eh_finalizacao ? "SIM" : "NÃO"} />
              </div>
            )}
            <DialogFooter className="mt-6 border-t dark:border-slate-800 pt-4"><Button onClick={() => setCompareModalOpen(false)}>Fechar Comparação</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={approvalModalOpen} onOpenChange={setApprovalModalOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader><DialogTitle className="flex items-center gap-2 text-primary"><ShieldCheck /> Validação de Auditoria</DialogTitle><DialogDescription>Recomenda-se a análise da Inteligência Artificial antes de fornecer seu selo de aprovação.</DialogDescription></DialogHeader>
            <div className="space-y-4 my-2">
              <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-lg border dark:border-slate-800 gap-4">
                <div className="text-sm text-slate-600 dark:text-slate-300 text-center sm:text-left">{didRunApprovalAI ? (<span className="text-green-600 dark:text-green-400 font-bold flex items-center justify-center sm:justify-start gap-1"><CheckCircle size={16}/> Análise concluída.</span>) : (<span>A I.A. fará uma varredura contra redundâncias e erros estruturais antes da sua aprovação.</span>)}</div>
                <Button onClick={handleApprovalAIEvaluation} disabled={isEvaluatingApprovalAI || didRunApprovalAI} className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white shadow-md">{isEvaluatingApprovalAI ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Bot className="h-4 w-4 mr-2" />}{didRunApprovalAI ? 'I.A Executada' : 'Avaliar com I.A'}</Button>
              </div>
              {approvalAiResult && (<div className="bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 p-4 rounded-lg text-sm text-indigo-900 dark:text-indigo-200"><div className="font-bold flex items-center gap-2 mb-2">Resultado da Avaliação: <Badge className={approvalAiResult.status === 'aprovado' ? 'bg-green-600' : 'bg-orange-600'}>{approvalAiResult.status.toUpperCase()}</Badge></div><p className="italic">"{approvalAiResult.motivo}"</p></div>)}
              {requireJustification && (<div className="space-y-2 pt-2"><Label className="text-orange-600 dark:text-orange-500 font-bold flex items-center gap-1"><AlertTriangle size={16} /> Justificativa Obrigatória (Bypass)</Label><p className="text-xs text-muted-foreground">Você está prestes a aprovar este processo sem a validação da I.A ou ignorando as recomendações dela. Explique o motivo.</p><Textarea placeholder="Ex: Aprovado manualmente pois a redundância citada pela I.A se refere a uma filial distinta..." value={approvalJustificativa} onChange={(e) => setApprovalJustificativa(e.target.value)} className="bg-white dark:bg-slate-950 border-orange-200 dark:border-orange-900/50 focus-visible:ring-orange-500" /></div>)}
            </div>
            <DialogFooter className="mt-4 border-t dark:border-slate-800 pt-4"><Button variant="outline" onClick={() => setApprovalModalOpen(false)}>Cancelar</Button><Button onClick={confirmApproval} disabled={requireJustification && !approvalJustificativa.trim()} className="bg-green-600 hover:bg-green-700 text-white">Confirmar Aprovação</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <DialogContent><DialogHeader><DialogTitle className="text-red-600 flex items-center gap-2"><AlertTriangle /> Rejeitar Processo</DialogTitle></DialogHeader><div className="space-y-3 my-2"><p className="text-sm text-muted-foreground">O processo voltará para o autor com o status de rejeitado. Especifique o que precisa ser corrigido.</p><Textarea placeholder="Motivo da recusa..." value={motivoRecusa} onChange={(e) => setMotivoRecusa(e.target.value)} rows={4} /></div><DialogFooter><Button variant="outline" onClick={() => setShowRejectDialog(false)}>Cancelar</Button><Button variant="destructive" onClick={handleReject} disabled={!motivoRecusa.trim()}>Confirmar Recusa</Button></DialogFooter></DialogContent>
        </Dialog>

        <Dialog open={descontinuarModalOpen} onOpenChange={setDescontinuarModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-red-600 flex items-center gap-2">
                <AlertTriangle /> Descontinuar Processo
              </DialogTitle>
              <DialogDescription>
                Esta ação marcará o processo como descontinuado. 
                Ele poderá ser reativado posteriormente criando uma nova versão.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 my-2">
              <Label>Justificativa da Descontinuação *</Label>
              <Textarea 
                placeholder="Ex: Processo substituído por novo fluxo no SAP..." 
                value={motivoDescontinuacao} 
                onChange={(e) => setMotivoDescontinuacao(e.target.value)} 
                rows={4}
                className="bg-white dark:bg-slate-950"
              />
            </div>
            <DialogFooter>
              <Button 
                variant="outline" 
                onClick={() => {
                  setDescontinuarModalOpen(false);
                  setMotivoDescontinuacao('');
                }}
              >
                Cancelar
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleDescontinuarNoDetalhe}
                disabled={!motivoDescontinuacao.trim()}
              >
                Confirmar Descontinuação
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}