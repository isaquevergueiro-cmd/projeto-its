import React, { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/contexts/AuthContext';
import { usePendingApprovals, useAprovacoesByIT, useCreateAprovacao } from '@/hooks/useAprovacoes';
import { useUpdateIT } from '@/hooks/useInstrucoesTrabalho';
import { usePermissions } from '@/hooks/usePermissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { STATUS_LABELS, STATUS_COLORS, CRITICIDADE_LABELS, CRITICIDADE_COLORS } from '@/types';
import type { InstrucaoTrabalho, ITStatus } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, FileText, Loader2, ShieldCheck, Send } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query'; // <-- Importação crucial para o Auto-refresh!

// --- NOVO COMPONENTE INTELIGENTE PARA OS SELOS ---
function ApprovalStatusSection({ it }: { it: InstrucaoTrabalho }) {
  const { data: aprovacoes, isLoading } = useAprovacoesByIT(it.id);
  
  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (!aprovacoes?.length) return <span className="text-xs text-muted-foreground italic">Aguardando avaliações...</span>;

  // Lógica heurística para separar as aprovações antigas das novas
  const statusOrder = { rascunho: 0, em_revisao: 1, em_auditoria: 2, em_validacao_qualidade: 3, em_auditoria_master: 4, aprovada: 5, publicada: 6, descontinuada: 7 };
  const levelOrder = { revisor: 1, auditor: 2, controle_qualidade: 3, auditor_master: 4 };

  const currentIndex = statusOrder[it.status as keyof typeof statusOrder] || 0;

  const oldApprovals: any[] = [];
  const currentApprovals: any[] = [];

  aprovacoes.forEach(a => {
    const aLevelIdx = levelOrder[a.nivel as keyof typeof levelOrder] || 0;
    
    // Se a aprovação é de um nível superior ao status atual, ela com certeza é do passado.
    if (aLevelIdx > currentIndex) {
       oldApprovals.push(a);
    } else if (it.status === 'rascunho') {
       // No rascunho, não tem aprovação ativa. Tudo vai pro histórico.
       oldApprovals.push(a);
    } else {
       // Se bate com o nível atual, é o check novo que a pessoa acabou de dar!
       currentApprovals.push(a);
    }
  });

  const BadgeRow = ({ a }: { a: any }) => (
    <div className="flex items-center gap-2 text-xs">
      <Badge variant="outline" className={a.status === 'aprovado' ? 'border-green-500 text-green-700 bg-green-50' : 'border-red-500 text-red-700 bg-red-50'}>
        {a.status === 'aprovado' ? '✓' : '✗'} {a.setor?.nome || a.nivel}
      </Badge>
      <span className="text-muted-foreground truncate max-w-[120px]" title={a.aprovador?.full_name}>
        {a.aprovador?.full_name}
      </span>
    </div>
  );

  return (
    <div className="space-y-3">
      {currentApprovals.length > 0 && (
        <div className="space-y-1.5">
          {currentApprovals.map(a => <BadgeRow key={a.id} a={a} />)}
        </div>
      )}

      {oldApprovals.length > 0 && (
        <div className={`space-y-1.5 ${currentApprovals.length > 0 ? 'border-t border-muted/60 pt-2 mt-2' : ''} opacity-60 grayscale-[30%]`}>
          <div className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
            Ciclo Anterior
          </div>
          {oldApprovals.map(a => <BadgeRow key={a.id} a={a} />)}
        </div>
      )}
    </div>
  );
}
// ------------------------------------------------

export default function GerenciaIT() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, profile } = useAuth();
  const permissions = usePermissions();
  const { data: pendingITs, isLoading } = usePendingApprovals();
  const updateIT = useUpdateIT();
  const createAprovacao = useCreateAprovacao();
  const queryClient = useQueryClient(); // <-- Instanciando o atualizador de tela

  const [filter, setFilter] = useState<'all' | 'meu_setor' | 'intersetorial'>('all');
  const [selectedIT, setSelectedIT] = useState<InstrucaoTrabalho | null>(null);
  const [actionType, setActionType] = useState<'aprovar' | 'rejeitar' | null>(null);
  const [comentario, setComentario] = useState('');
  const [processing, setProcessing] = useState(false);

  const filteredITs = pendingITs?.filter((it: any) => {
    if (filter === 'meu_setor') return it.setor_responsavel_id === profile?.setor_id;
    if (filter === 'intersetorial') return it.intersetorial;
    return true;
  }) as InstrucaoTrabalho[] | undefined;

  const canActOnIT = (it: InstrucaoTrabalho) => {
    if (it.status === 'em_revisao') return permissions.canReview(it);
    if (it.status === 'em_auditoria') return permissions.canApproveFromAudit(it);
    if (it.status === 'em_validacao_qualidade') return permissions.canValidateQuality(it);
    if (it.status === 'em_auditoria_master') return permissions.canApproveCritical(it);
    return false;
  };

  const getRequiredLevel = (status: ITStatus) => {
    switch (status) {
      case 'em_revisao': return 'revisor';
      case 'em_auditoria': return 'auditor';
      case 'em_validacao_qualidade': return 'controle_qualidade';
      case 'em_auditoria_master': return 'auditor_master';
      default: return 'auditor';
    }
  };

  const getNextStatus = (it: InstrucaoTrabalho): ITStatus => {
    const isSpecialIT = it.intersetorial || it.nivel_criticidade === 'alto' || !!(it as any).processo?.envolve_financeiro;
    if (it.status === 'em_revisao') return 'em_auditoria';
    if (it.status === 'em_auditoria') return isSpecialIT ? 'em_validacao_qualidade' : 'aprovada';
    if (it.status === 'em_validacao_qualidade') return 'em_auditoria_master';
    return 'aprovada';
  };

  const handleAction = async () => {
    if (!selectedIT || !user) return;
    setProcessing(true);
    try {
      await createAprovacao.mutateAsync({
        it_id: selectedIT.id,
        nivel: getRequiredLevel(selectedIT.status) as any,
        status: actionType === 'aprovar' ? 'aprovado' : 'rejeitado',
        aprovador_id: user.id,
        comentario: comentario.trim() || undefined,
        setor_id: profile?.setor_id,
      });

    if (actionType === 'aprovar') {
        // ... (código de aprovação)
      } else {
        await updateIT.mutateAsync({ 
          id: selectedIT.id, 
          status: 'recusada', 
          motivo_recusa: comentario,
          rejector_name: profile?.full_name // <--- Envia o nome pro histórico
        } as any);
        toast({ title: 'Recusada', description: 'A IT foi recusada e o motivo foi gravado.' });
      } 
      
      // MÁGICA DO AUTO-REFRESH:
      queryClient.invalidateQueries({ queryKey: ['pending_approvals'] });
      
      setSelectedIT(null); setActionType(null); setComentario('');
    } catch (error: any) {
      toast({ title: 'Erro na aprovação', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  const handleSendToReview = async (it: InstrucaoTrabalho, e: React.MouseEvent) => {
    e.stopPropagation();
    setProcessing(true);
    try {
      await updateIT.mutateAsync({ id: it.id, status: 'em_revisao' });
      toast({ title: 'Enviada com sucesso', description: 'A IT foi enviada para Revisão.' });
      
      // MÁGICA DO AUTO-REFRESH:
      queryClient.invalidateQueries({ queryKey: ['pending_approvals'] });
      
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-primary" /> Gerência de ITs
          </h1>
          <p className="text-muted-foreground">Gerencie as Instruções de Trabalho pendentes para o seu setor ou cargo.</p>
        </div>
        
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList>
            <TabsTrigger value="all">Todas</TabsTrigger>
            <TabsTrigger value="meu_setor">Meu Setor</TabsTrigger>
            <TabsTrigger value="intersetorial">Intersetoriais</TabsTrigger>
          </TabsList>
        </Tabs>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : !filteredITs?.length ? (
              <div className="flex flex-col items-center py-12">
                <FileText className="mb-4 h-12 w-12 text-muted-foreground/50" />
                <p className="text-muted-foreground">Nenhuma IT pendente de avaliação no momento.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código & Título</TableHead>
                    <TableHead>Setor Origem</TableHead>
                    <TableHead>Status Atual</TableHead>
                    <TableHead>Criticidade</TableHead>
                    <TableHead>Avaliações</TableHead>
                    <TableHead className="text-right w-[180px]">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredITs.map((it) => {
                    const hasPermission = canActOnIT(it);
                    const canSend = it.status === 'rascunho' && permissions.canSendToReview(it);
                    
                    return (
                      <TableRow key={it.id} className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => navigate(`/its/${it.id}`)}>
                        <TableCell>
                          <div className="font-mono font-medium text-primary">{it.codigo}</div>
                          <div className="text-sm text-muted-foreground truncate max-w-[200px]" title={it.titulo}>{it.titulo}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: (it as any).setor_responsavel?.cor ?? '#3B82F6' }} />
                            <span className="text-sm font-medium">{(it as any).setor_responsavel?.nome ?? 'N/A'}</span>
                          </div>
                          {it.intersetorial && (
                            <Badge variant="outline" className="mt-1 text-[10px] h-4 py-0 border-primary text-primary">Intersetorial</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge className={STATUS_COLORS[it.status]}>{STATUS_LABELS[it.status]}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={CRITICIDADE_COLORS[it.nivel_criticidade]}>{CRITICIDADE_LABELS[it.nivel_criticidade]}</Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {/* Enviando a IT inteira para a mágica visual acontecer */}
                          <ApprovalStatusSection it={it} />
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          {canSend ? (
                            <Button size="sm" variant="outline" className="w-full text-blue-600 border-blue-300 hover:bg-blue-50 hover:text-blue-700" onClick={(e) => handleSendToReview(it, e)} disabled={processing}>
                              <Send className="mr-2 h-3 w-3" />
                              Enviar p/ Revisão
                            </Button>
                          ) : hasPermission ? (
                            <div className="flex items-center justify-end gap-1">
                              <Button size="sm" variant="outline" className="text-green-600 border-green-300 hover:bg-green-50 hover:text-green-700 flex-1" onClick={() => { setSelectedIT(it); setActionType('aprovar'); }}>
                                <CheckCircle className="mr-1 h-3 w-3" /> Aprovar
                              </Button>
                              <Button size="sm" variant="outline" className="text-red-600 border-red-300 hover:bg-red-50 hover:text-red-700" onClick={() => { setSelectedIT(it); setActionType('rejeitar'); }}>
                                <XCircle className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex justify-end">
                              <span className="text-[11px] text-muted-foreground italic px-2 py-1 bg-muted/30 rounded-md">
                                Apenas visualização
                              </span>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Modal de Confirmação */}
        <Dialog open={!!selectedIT && !!actionType} onOpenChange={(open) => { if (!open) { setSelectedIT(null); setActionType(null); setComentario(''); }}}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {actionType === 'aprovar' ? <CheckCircle className="h-5 w-5 text-green-600" /> : <XCircle className="h-5 w-5 text-red-600" />}
                {actionType === 'aprovar' ? 'Aprovar Instrução' : 'Rejeitar Instrução'}
              </DialogTitle>
              <DialogDescription>
                Você está avaliando a IT: <strong>{selectedIT?.codigo}</strong>
              </DialogDescription>
            </DialogHeader>
            <Textarea 
              placeholder={actionType === 'aprovar' ? "Comentário opcional de aprovação..." : "Justificativa da recusa (Obrigatório)..."} 
              value={comentario} 
              onChange={(e) => setComentario(e.target.value)} 
              rows={3} 
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => { setSelectedIT(null); setActionType(null); setComentario(''); }}>Cancelar</Button>
              <Button onClick={handleAction} disabled={processing || (actionType === 'rejeitar' && !comentario.trim())} className={actionType === 'aprovar' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}>
                {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {actionType === 'aprovar' ? 'Confirmar Aprovação' : 'Confirmar Rejeição'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}