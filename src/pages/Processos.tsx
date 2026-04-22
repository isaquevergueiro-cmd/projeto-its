import React, { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useProcessos, useDeleteProcesso, useCreateProcesso, useDescontinuarProcesso } from '@/hooks/useProcessos';
import { useSetores } from '@/hooks/useSetores';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogFooter, AlertDialogDescription } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Loader2, CheckCircle, ShieldCheck, Search, UserCheck, MessageSquareX, Clock, FileEdit, Filter, RotateCw } from 'lucide-react';
import { CRITICIDADE_LABELS, CRITICIDADE_COLORS } from '@/types';
import type { NivelCriticidade } from '@/types';

const ProcessApprovalTimeline = ({ processo }: { processo: any }) => {
  const aprovacoes = processo.aprovacoes_processo || [];
  const rejeicao = aprovacoes.find((a: any) => a.status === 'rejeitado');

  if (processo.status === 'descontinuado' || processo.status === 'inativo') {
    return (
      <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg w-fit">
        <Trash2 size={16} />
        <span className="text-xs font-bold uppercase tracking-wider">{processo.status}</span>
      </div>
    );
  }

  if (rejeicao) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 px-3 py-1.5 rounded-lg w-fit cursor-help">
              <MessageSquareX size={16} className="text-red-500 dark:text-red-400" />
              <div className="flex flex-col text-left">
                <span className="text-[10px] font-bold uppercase tracking-wider">Recusado por {rejeicao.aprovador?.full_name?.split(' ')[0]}</span>
                <span className="text-xs truncate max-w-[150px]">{rejeicao.comentario}</span>
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent className="bg-red-900 dark:bg-slate-800 text-white max-w-[300px] border-none shadow-xl p-4">
            <p className="font-bold text-sm mb-1">Motivo da Recusa:</p>
            <p className="text-sm opacity-90">{rejeicao.comentario}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (processo.status === 'aprovado') {
    return (
      <div className="flex items-center gap-1.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900/50 text-green-700 dark:text-green-400 px-3 py-1.5 rounded-lg w-fit">
        <CheckCircle size={16} />
        <span className="text-xs font-bold uppercase">Ativo</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {aprovacoes.map((ap: any) => (
        <TooltipProvider key={ap.id}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center justify-center h-7 w-7 rounded-full bg-green-100 dark:bg-green-900/40 border-2 border-green-500 dark:border-green-600 text-green-700 dark:text-green-400 font-bold text-[10px] shadow-sm cursor-help">
                {ap.aprovador?.full_name?.charAt(0).toUpperCase() || <UserCheck size={12} />}
              </div>
            </TooltipTrigger>
            <TooltipContent className="bg-slate-800 dark:bg-slate-700 text-white border-none text-xs">
              <p className="font-bold">{ap.aprovador?.full_name}</p>
              <p className="opacity-70 capitalize">Papel: {ap.nivel.replace('_', ' ')}</p>
              {ap.comentario && <p className="mt-1 italic text-green-300 dark:text-green-400">"{ap.comentario}"</p>}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ))}
      <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider ml-1">
        <Clock size={12} className="animate-pulse" /> Aguardando
      </div>
    </div>
  );
};

export default function Processos() {
  const navigate = useNavigate();
  const { roles, isAdmin } = useAuth();
  const { toast } = useToast();
  const { data: processos, isLoading } = useProcessos();
  const { data: setores } = useSetores();
  const deleteProcesso = useDeleteProcesso();
  const createProcesso = useCreateProcesso();
  const descontinuarProcesso = useDescontinuarProcesso();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [setorFilter, setSetorFilter] = useState<string>('all');
  const [criticidadeFilter, setCriticidadeFilter] = useState('all');
  const [financeiroFilter, setFinanceiroFilter] = useState(false);
  const [intersetorialFilter, setIntersetorialFilter] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [descontinuarModalOpen, setDescontinuarModalOpen] = useState(false);
  const [processoParaDescontinuar, setProcessoParaDescontinuar] = useState<any>(null);
  const [motivoDescontinuacao, setMotivoDescontinuacao] = useState('');

  const canAccess = isAdmin || roles.includes('auditor') || roles.includes('controle_qualidade') || roles.includes('auditor_master');
  if (!canAccess) return <Navigate to="/" replace />;

  const filteredProcessos = useMemo(() => {
    if (!processos) return [];
    let filtered = processos.filter((p) => {
      if (p.status === 'substituido') return false;
      if (p.processo_pai_id && p.status === 'rejeitado') return false;
      if (search && !p.nome.toLowerCase().includes(search.toLowerCase())) return false;
      if (setorFilter !== 'all') { const isMainSector = p.setor_id === setorFilter; const isAffectedSector = p.setor_afetado_ids?.includes(setorFilter); if (!isMainSector && !isAffectedSector) return false; }
      if (criticidadeFilter !== 'all' && p.nivel_criticidade !== criticidadeFilter) return false;
      if (financeiroFilter && !p.envolve_financeiro) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'ativo' && p.status !== 'aprovado') return false;
        if (statusFilter === 'inativo' && !['descontinuado', 'inativo'].includes(p.status)) return false;
        if (statusFilter === 'rascunho' && ['aprovado', 'descontinuado', 'inativo'].includes(p.status)) return false;
      }
      if (intersetorialFilter && !p.intersetorial) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const getStatusWeight = (status: string) => { if (['aprovado'].includes(status)) return 2; if (['descontinuado', 'inativo'].includes(status)) return 3; return 1; };
      const weightA = getStatusWeight(a.status); const weightB = getStatusWeight(b.status);
      if (weightA !== weightB) return weightA - weightB;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
    return filtered;
  }, [processos, search, setorFilter, criticidadeFilter, financeiroFilter, statusFilter, intersetorialFilter]);

  const openCreate = () => {
    navigate('/processos/novo');
  };

  const openEdit = (p: any) => {
    navigate(`/processos/editar/${p.id}`);
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await deleteProcesso.mutateAsync(deletingId);
      toast({ title: 'Processo inativado!' });
      setDeleteDialogOpen(false);
    } catch (error: any) {
      toast({ title: 'Erro', variant: 'destructive' });
    }
  };

  const handleDescontinuar = async () => {
    if (!processoParaDescontinuar || !motivoDescontinuacao.trim()) {
      toast({ 
        title: 'Justificativa obrigatória', 
        description: 'Informe o motivo da descontinuação',
        variant: 'destructive' 
      });
      return;
    }

    try {
      await descontinuarProcesso.mutateAsync({
        processoId: processoParaDescontinuar.id,
        justificativa: motivoDescontinuacao.trim()
      });
      
      toast({ 
        title: 'Processo Descontinuado', 
        description: 'O processo foi marcado como descontinuado com sucesso.' 
      });
      
      setDescontinuarModalOpen(false);
      setProcessoParaDescontinuar(null);
      setMotivoDescontinuacao('');
    } catch (error: any) {
      toast({ 
        title: 'Erro ao descontinuar', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6 pb-20">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold flex items-center gap-3"><ShieldCheck className="h-8 w-8 text-primary" /> Mapeamento &amp; Aprovação</h1>
          <Button onClick={openCreate} className="shadow-md"><Plus className="mr-2 h-4 w-4" /> Novo Processo</Button>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg"><Filter className="h-5 w-5" />Filtros</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3 items-center">
              {/* Busca */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Buscar..." className="pl-9 bg-white dark:bg-slate-950" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>

              {/* Setor */}
              <Select value={setorFilter} onValueChange={setSetorFilter}>
                <SelectTrigger className="w-[190px] bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Todos os Setores" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Setores</SelectItem>
                  {setores?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Criticidade */}
              <Select value={criticidadeFilter} onValueChange={setCriticidadeFilter}>
                <SelectTrigger className="w-[170px] bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Todas Criticidades" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="baixo">Baixo</SelectItem>
                  <SelectItem value="medio">Médio</SelectItem>
                  <SelectItem value="alto">Alto</SelectItem>
                </SelectContent>
              </Select>

              {/* Status */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[160px] bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Todos Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="inativo">Inativo</SelectItem>
                  <SelectItem value="rascunho">Rascunho</SelectItem>
                </SelectContent>
              </Select>

              {/* Financeiro */}
              <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-white dark:bg-slate-950 h-10">
                <Switch
                  id="financeiro"
                  checked={financeiroFilter}
                  onCheckedChange={setFinanceiroFilter}
                />
                <Label htmlFor="financeiro" className="cursor-pointer text-sm whitespace-nowrap">
                  Financeiro
                </Label>
              </div>

              {/* Intersetorial */}
              <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-white dark:bg-slate-950 h-10">
                <Switch
                  id="intersetorial"
                  checked={intersetorialFilter}
                  onCheckedChange={setIntersetorialFilter}
                />
                <Label htmlFor="intersetorial" className="cursor-pointer text-sm whitespace-nowrap">
                  Intersetorial
                </Label>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" /></div>
            ) : (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                  <TableRow>
                    <TableHead>Processo</TableHead>
                    <TableHead>Andamento</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProcessos?.length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="h-40 text-center text-muted-foreground">Nenhum processo encontrado.</TableCell></TableRow>
                  ) : (
                    filteredProcessos?.map((p) => {
                      const isDescontinuationDraft = p.processo_pai_id && p.justificativa_alteracao?.startsWith('[DESCONTINUAÇÃO]');
                      return (
                        <TableRow key={p.id} className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50" onClick={() => navigate(`/processos/${p.id}`)}>
                          <TableCell>
                            <div className="font-bold text-slate-800 dark:text-slate-100 text-[15px] flex items-center gap-2">
                              {p.processo_pai_id && !['aprovado', 'descontinuado', 'inativo'].includes(p.status) && !isDescontinuationDraft && (
                                <Badge className="bg-orange-500 hover:bg-orange-500 border-none text-[9px] uppercase px-1 py-0 h-4">Rascunho v{p.versao}</Badge>
                              )}
                              {isDescontinuationDraft && p.status !== 'aprovado' && (
                                <Badge className="bg-red-500 hover:bg-red-500 border-none text-[9px] uppercase px-1 py-0 h-4">Descontinuação</Badge>
                              )}
                              {p.nome}
                            </div>
                            <div className="flex gap-2 mt-1 items-center">
                              <span className="text-[11px] font-semibold text-slate-500">{p.setor?.nome}</span>
                              <Badge className={CRITICIDADE_COLORS[p.nivel_criticidade as NivelCriticidade] + ' text-[9px] h-3 px-1 py-0'}>{CRITICIDADE_LABELS[p.nivel_criticidade as NivelCriticidade]}</Badge>
                              {p.intersetorial && <Badge variant="outline" className="ml-1 text-[9px] h-3 px-1 py-0">Inter</Badge>}
                            </div>
                          </TableCell>
                          <TableCell><ProcessApprovalTimeline processo={p} /></TableCell>
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1">
                              {p.status === 'aprovado' && (
                                <>
                                  <Button size="sm" variant="ghost" onClick={() => openEdit(p)}>
                                    <FileEdit className="h-4 w-4 mr-1" /> Alterar
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setProcessoParaDescontinuar(p);
                                      setDescontinuarModalOpen(true);
                                    }}
                                  >
                                    <Trash2 className="h-4 w-4 mr-1" /> Descontinuar
                                  </Button>
                                </>
                              )}
                              {p.status === 'descontinuado' && (
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/processos/editar/${p.id}`);
                                  }}
                                >
                                  <RotateCw className="h-4 w-4 mr-1" /> Reativar
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Inativar processo?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação irá inativar o processo selecionado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Descontinuar Modal */}
      <AlertDialog open={descontinuarModalOpen} onOpenChange={setDescontinuarModalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Solicitar Descontinuação</AlertDialogTitle>
            <AlertDialogDescription>Informe o motivo para a descontinuação deste processo.</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={motivoDescontinuacao}
            onChange={(e) => setMotivoDescontinuacao(e.target.value)}
            placeholder="Descreva o motivo..."
            rows={3}
            className="mt-2"
          />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setMotivoDescontinuacao('')}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDescontinuar}>Enviar Solicitação</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}