import React, { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useProcessos, useCreateProcesso } from '@/hooks/useProcessos';
import { useSetores } from '@/hooks/useSetores';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, CheckCircle, ArrowLeft, Info, GitMerge, PlayCircle,
  StopCircle, FileEdit, Bot, AlertTriangle, MessageSquareX, Users, Copy
} from 'lucide-react';
import type { NivelCriticidade } from '@/types';

const emptyForm = {
  nome: '',
  descricao: '',
  setor_id: '',
  nivel_criticidade: 'baixo' as NivelCriticidade,
  envolve_financeiro: false,
  intersetorial: false,
  setores_afetados: [] as string[],
  descricao_responsabilidades: '',
  eh_inicio_fluxo: true,
  setor_anterior_id: '',
  processo_anterior_id: '',
  eh_finalizacao: true,
  setor_proximo_id: '',
  processo_proximo_id: '',
  justificativa_alteracao: '',
};

export default function NovoProcesso() {
  const navigate = useNavigate();
  const { processoId } = useParams<{ processoId: string }>();
  const { profile, roles, isAdmin } = useAuth();
  const { toast } = useToast();
  const { data: processos } = useProcessos();
  const { data: setores } = useSetores();
  const createProcesso = useCreateProcesso();

  const [form, setForm] = useState(emptyForm);
  const [alterandoProcesso, setAlterandoProcesso] = useState<any>(null);
  const [modoReativacao, setModoReativacao] = useState(false);

  // IA STATES
  const [isEvaluatingAI, setIsEvaluatingAI] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiApproved, setAiApproved] = useState(false);
  const [lastAiFeedback, setLastAiFeedback] = useState<any>(null);
  const [showJustificativaInput, setShowJustificativaInput] = useState(false);
  const [justificativaIA, setJustificativaIA] = useState('');

  const canSelectAnySector = isAdmin || roles.includes('controle_qualidade') || roles.includes('auditor_master');
  const availableSectors = canSelectAnySector ? setores : setores?.filter(s => s.id === profile?.setor_id);

  // Carregar dados quando for edição (processoId presente)
  useEffect(() => {
    if (processoId && processos) {
      const p = processos.find(proc => proc.id === processoId);
      if (p) {
        setAlterandoProcesso(p);

        // Detectar se é processo descontinuado (modo reativação)
        if (p.status === 'descontinuado') {
          setModoReativacao(true); // Novo estado
          toast({
            title: 'Modo Reativação',
            description: 'Você está criando uma nova versão de um processo descontinuado.',
            duration: 5000
          });
        }

        setForm({
          nome: p.nome || '',
          descricao: p.descricao || '',
          setor_id: p.setor_id || '',
          nivel_criticidade: p.nivel_criticidade || 'baixo',
          envolve_financeiro: p.envolve_financeiro || false,
          intersetorial: p.intersetorial || false,
          setores_afetados: p.setor_afetado_ids || [],
          descricao_responsabilidades: p.descricao_responsabilidades || '',
          eh_inicio_fluxo: p.eh_inicio_fluxo ?? true,
          eh_finalizacao: p.eh_finalizacao ?? true,
          setor_anterior_id: '',
          processo_anterior_id: '',
          setor_proximo_id: '',
          processo_proximo_id: '',
          justificativa_alteracao: '',
        });
      }
    } else if (!processoId) {
      // Criação: pré-selecionar setor se não é admin
      setForm(prev => ({
        ...prev,
        setor_id: canSelectAnySector ? '' : (profile?.setor_id || ''),
      }));
    }
  }, [processoId, processos]);

  const handleFormChange = (updates: any) => {
    setForm(prev => ({ ...prev, ...updates }));
    setAiApproved(false);
    setAiResult(null);
    setJustificativaIA('');
    setShowJustificativaInput(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'Copiado para a área de transferência!', description: 'Cole no campo correspondente.' });
  };

  const handleAIEvaluation = async () => {
    if (!form.nome || !form.setor_id || !form.descricao) {
      toast({ title: 'Preencha o Nome, Setor e a Descrição para a I.A analisar.', variant: 'destructive' });
      return;
    }
    if (form.intersetorial && (!form.setores_afetados.length || !form.descricao_responsabilidades.trim())) {
      toast({ title: 'Preencha os setores e responsabilidades', variant: 'destructive' });
      return;
    }

    setIsEvaluatingAI(true);
    try {
      const payload = { ...form, previous_evaluation: lastAiFeedback, is_update: !!alterandoProcesso };
      const { data, error } = await supabase.functions.invoke('evaluate-process', { body: { formData: payload } });

      if (error) {
        console.error('🔍 DEBUG EDGE FUNCTION:', error);
        const msg = error.context?.message || error.message || 'Erro desconhecido';
        const step = error.context?.failed_at_step || 'Desconhecido';
        throw new Error(`Falhou no passo: [${step}]. Detalhe: ${msg}`);
      }

      setAiResult(data);
      setShowJustificativaInput(false);
      setJustificativaIA('');
      setShowAiModal(true);

      if (data.status === 'aprovado') {
        setAiApproved(true);
        setLastAiFeedback(null);
      } else {
        setAiApproved(false);
        setLastAiFeedback(data);
      }
    } catch (err: any) {
      toast({ title: 'Erro na Análise de I.A', description: err.message, variant: 'destructive', duration: 10000 });
    } finally {
      setIsEvaluatingAI(false);
    }
  };

  const handleSubmit = async () => {
    if (!aiApproved) {
      toast({ title: 'Auditoria Pendente', description: 'A Inteligência Artificial precisa aprovar antes do envio.', variant: 'destructive' });
      return;
    }
    if (alterandoProcesso && !modoReativacao && !form.justificativa_alteracao.trim()) {
      toast({ title: 'Justificativa obrigatória', description: 'Informe o motivo da alteração antes de enviar.', variant: 'destructive' });
      return;
    }
    try {
      let statusInicial = 'pendente_cq';
      if (form.intersetorial) statusInicial = 'pendente_auditores';

      const payload = {
        nome: form.nome,
        descricao: form.descricao,
        setor_id: form.setor_id,
        nivel_criticidade: form.nivel_criticidade,
        intersetorial: form.intersetorial,
        envolve_financeiro: form.envolve_financeiro,
        eh_inicio_fluxo: form.eh_inicio_fluxo,
        eh_finalizacao: form.eh_finalizacao,
        setor_afetado_ids: form.intersetorial ? form.setores_afetados : [],
        descricao_responsabilidades: form.intersetorial ? form.descricao_responsabilidades : null,
        ia_parecer: aiResult,
        justificativa_ia: justificativaIA || null,
      };

      if (modoReativacao && alterandoProcesso) {
        const rootId = alterandoProcesso.processo_pai_id || alterandoProcesso.id;
        
        await createProcesso.mutateAsync({
          ...payload,
          processo_pai_id: rootId,
          versao: (alterandoProcesso.versao || 1) + 1,
          status: statusInicial,
          ativo: false,
          justificativa_alteracao: form.justificativa_alteracao 
            ? `[REATIVAÇÃO] ${form.justificativa_alteracao}`
            : `[REATIVAÇÃO] Processo reativado`,
        } as any);
        toast({ title: 'Processo Reativado e Enviado para Validação!' });
      } else if (alterandoProcesso) {
        await createProcesso.mutateAsync({
          ...payload,
          processo_pai_id: alterandoProcesso.id,
          versao: (alterandoProcesso.versao || 1) + 1,
          justificativa_alteracao: form.justificativa_alteracao,
          status: statusInicial,
          ativo: false,
        } as any);
        toast({ title: 'Solicitação de Alteração Criada!' });
      } else {
        await createProcesso.mutateAsync({
          ...payload,
          status: statusInicial,
          ativo: false,
          processo_anterior_id: !form.eh_inicio_fluxo ? form.processo_anterior_id : null,
          processo_proximo_id: !form.eh_finalizacao ? form.processo_proximo_id : null,
        } as any);
        toast({ title: 'Processo Criado!' });
      }

      navigate('/processos');
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    }
  };

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6 pb-20">
        {/* Header */}
        <div className="flex items-center gap-4 border-b dark:border-slate-800 pb-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/processos')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {alterandoProcesso ? (modoReativacao ? `Reativar Processo (Nova v${(alterandoProcesso.versao || 1) + 1})` : `Atualizar Processo (Nova v${(alterandoProcesso.versao || 1) + 1})`) : 'Novo Processo'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {alterandoProcesso
                ? 'A arquitetura de vizinhos (Origem/Destino) não pode ser alterada em uma atualização.'
                : 'Preencha os dados para criar o mapeamento de um novo processo.'}
            </p>
          </div>
        </div>

        {/* Painel de Memória da I.A. */}
        {lastAiFeedback && lastAiFeedback.status !== 'aprovado' && (
          <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 rounded-xl p-5 shadow-sm space-y-4 relative">
            <div className="absolute top-4 right-4"><Bot className="h-6 w-6 text-indigo-400 opacity-50" /></div>
            <h3 className="font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-2 text-sm uppercase tracking-wider">
              Lembretes da Última Avaliação da I.A
            </h3>

            {lastAiFeedback.sugestoes_texto && (lastAiFeedback.sugestoes_texto.nova_descricao || lastAiFeedback.sugestoes_texto.novas_responsabilidades) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {lastAiFeedback.sugestoes_texto.nova_descricao && (
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-indigo-100 dark:border-indigo-800/30 relative group">
                    <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(lastAiFeedback.sugestoes_texto.nova_descricao)}>
                      <Copy className="h-3 w-3 text-indigo-500" />
                    </Button>
                    <p className="text-[10px] font-bold text-indigo-500 uppercase mb-1">Descrição Sugerida</p>
                    <p className="text-xs italic text-slate-700 dark:text-slate-300">"{lastAiFeedback.sugestoes_texto.nova_descricao}"</p>
                  </div>
                )}
                {lastAiFeedback.sugestoes_texto.novas_responsabilidades && (
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-indigo-100 dark:border-indigo-800/30 relative group">
                    <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(lastAiFeedback.sugestoes_texto.novas_responsabilidades)}>
                      <Copy className="h-3 w-3 text-indigo-500" />
                    </Button>
                    <p className="text-[10px] font-bold text-indigo-500 uppercase mb-1">Responsabilidades Sugeridas</p>
                    <p className="text-xs italic text-slate-700 dark:text-slate-300">"{lastAiFeedback.sugestoes_texto.novas_responsabilidades}"</p>
                  </div>
                )}
              </div>
            )}

            {lastAiFeedback.pontos_melhoria && lastAiFeedback.pontos_melhoria.length > 0 && (
              <div className="text-xs text-indigo-800 dark:text-indigo-200 bg-white/50 dark:bg-slate-900/50 p-3 rounded-lg border border-indigo-100 dark:border-indigo-900/30">
                <p className="font-bold mb-1">Pontos para ajustar:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {lastAiFeedback.pontos_melhoria.map((p: string, i: number) => <li key={i}>{p}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Justificativa de Alteração */}
        {alterandoProcesso && (
          <Card className="border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/20 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-orange-800 dark:text-orange-400 flex items-center gap-2">
                <FileEdit size={16} /> Justificativa da Alteração *
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={form.justificativa_alteracao}
                onChange={(e) => handleFormChange({ justificativa_alteracao: e.target.value })}
                placeholder="Ex: Adicionado novo critério..."
                className="bg-white dark:bg-slate-950"
                rows={2}
              />
            </CardContent>
          </Card>
        )}

        {/* Informações Básicas */}
        <Card className="shadow-sm">
          <CardHeader className="border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 pb-4">
            <CardTitle className="text-lg">Informações Básicas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-sm font-bold">Nome do Processo *</Label>
                <Input value={form.nome} onChange={(e) => handleFormChange({ nome: e.target.value })} placeholder="Ex: Homologação de Fornecedores" className="bg-white dark:bg-slate-950" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-bold">Setor Responsável *</Label>
                <Select
                  value={form.setor_id}
                  onValueChange={(v) => handleFormChange({ setor_id: v, setores_afetados: form.setores_afetados.filter(id => id !== v) })}
                  disabled={!canSelectAnySector}
                >
                  <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue placeholder="Selecione o setor" /></SelectTrigger>
                  <SelectContent>{availableSectors?.map(s => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-bold flex justify-between">Descrição Breve *</Label>
              <Textarea value={form.descricao} onChange={(e) => handleFormChange({ descricao: e.target.value })} placeholder="Descreva detalhadamente o que este processo faz e seu objetivo principal..." rows={4} className="bg-white dark:bg-slate-950" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-sm font-bold">Nível de Criticidade *</Label>
                <Select value={form.nivel_criticidade} onValueChange={(v) => handleFormChange({ nivel_criticidade: v as NivelCriticidade })}>
                  <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixo">Baixo</SelectItem>
                    <SelectItem value="medio">Médio</SelectItem>
                    <SelectItem value="alto">Alto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 flex flex-col justify-center">
                <Label className="text-sm font-bold mb-2">Características Especiais</Label>
                <div className="flex gap-6">
                  <div className="flex items-center gap-2">
                    <Switch id="financeiro" checked={form.envolve_financeiro} onCheckedChange={(v) => handleFormChange({ envolve_financeiro: v })} />
                    <Label htmlFor="financeiro" className="cursor-pointer font-normal">Envolve Financeiro</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="intersetorial" checked={form.intersetorial} onCheckedChange={(v) => handleFormChange({ intersetorial: v, setores_afetados: [], descricao_responsabilidades: '' })} />
                    <Label htmlFor="intersetorial" className="cursor-pointer font-normal">Intersetorial</Label>
                  </div>
                </div>
              </div>
            </div>

            {form.intersetorial && (
              <div className="p-5 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 rounded-xl space-y-6">
                <div className="space-y-3">
                  <Label className="text-sm font-bold text-blue-800 dark:text-blue-400 flex items-center gap-2"><Info size={16} /> Quais outros setores participam? *</Label>
                  <div className="flex flex-wrap gap-2">
                    {setores?.filter(s => s.id !== form.setor_id).map(s => {
                      const isSelected = form.setores_afetados.includes(s.id);
                      return (
                        <Badge
                          key={s.id}
                          variant={isSelected ? 'default' : 'outline'}
                          className={`cursor-pointer px-3 py-1.5 text-xs ${isSelected ? 'bg-blue-600' : 'bg-white dark:bg-slate-900'}`}
                          onClick={() => handleFormChange({ setores_afetados: isSelected ? form.setores_afetados.filter(id => id !== s.id) : [...form.setores_afetados, s.id] })}
                        >
                          {s.nome}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-blue-800 dark:text-blue-400 flex justify-between">
                    <span className="flex items-center gap-2"><Users size={16} /> Papel de cada setor *</span>
                  </Label>
                  <Textarea value={form.descricao_responsabilidades} onChange={(e) => handleFormChange({ descricao_responsabilidades: e.target.value })} rows={3} className="bg-white dark:bg-slate-950" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Conexões do Processo */}
        <Card className="shadow-sm">
          <CardHeader className="border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 pb-4">
            <CardTitle className="text-lg flex items-center gap-2"><GitMerge size={20} className="text-primary" /> Conexões do Processo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            {alterandoProcesso ? (
              <div className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border dark:border-slate-700 italic flex items-start gap-3">
                <Info size={18} className="text-blue-500 shrink-0 mt-0.5" />
                A edição da topologia é bloqueada durante atualizações para não romper a cadeia global. Você está avaliando apenas o conteúdo de negócio e regras.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Início */}
                <div className="space-y-4">
                  <Label className="text-sm font-bold flex items-center gap-2"><PlayCircle size={18} className="text-green-500" /> É o início da cadeia?</Label>
                  <div className="flex gap-2">
                    <Button type="button" variant={form.eh_inicio_fluxo ? 'default' : 'outline'} className={`flex-1 ${form.eh_inicio_fluxo ? 'bg-green-600 hover:bg-green-700' : ''}`} onClick={() => handleFormChange({ eh_inicio_fluxo: true, processo_anterior_id: '', setor_anterior_id: '' })}>Sim</Button>
                    <Button type="button" variant={!form.eh_inicio_fluxo ? 'default' : 'outline'} className={`flex-1 ${!form.eh_inicio_fluxo ? 'bg-slate-800' : ''}`} onClick={() => handleFormChange({ eh_inicio_fluxo: false })}>Não</Button>
                  </div>
                  {!form.eh_inicio_fluxo && (
                    <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-500 uppercase">Setor Anterior</Label>
                        <Select value={form.setor_anterior_id} onValueChange={(v) => handleFormChange({ setor_anterior_id: v, processo_anterior_id: '' })}>
                          <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue /></SelectTrigger>
                          <SelectContent>{setores?.map(s => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-500 uppercase">Processo Anterior</Label>
                        <Select value={form.processo_anterior_id} onValueChange={(v) => handleFormChange({ processo_anterior_id: v })} disabled={!form.setor_anterior_id}>
                          <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue /></SelectTrigger>
                          <SelectContent>{processos?.filter(p => p.setor_id === form.setor_anterior_id && p.status === 'aprovado').map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Finalização */}
                <div className="space-y-4">
                  <Label className="text-sm font-bold flex items-center gap-2"><StopCircle size={18} className="text-red-500" /> É o último processo?</Label>
                  <div className="flex gap-2">
                    <Button type="button" variant={form.eh_finalizacao ? 'default' : 'outline'} className={`flex-1 ${form.eh_finalizacao ? 'bg-red-600 hover:bg-red-700' : ''}`} onClick={() => handleFormChange({ eh_finalizacao: true, processo_proximo_id: '', setor_proximo_id: '' })}>Sim</Button>
                    <Button type="button" variant={!form.eh_finalizacao ? 'default' : 'outline'} className={`flex-1 ${!form.eh_finalizacao ? 'bg-slate-800' : ''}`} onClick={() => handleFormChange({ eh_finalizacao: false })}>Não</Button>
                  </div>
                  {!form.eh_finalizacao && (
                    <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-500 uppercase">Próximo Setor</Label>
                        <Select value={form.setor_proximo_id} onValueChange={(v) => handleFormChange({ setor_proximo_id: v, processo_proximo_id: '' })}>
                          <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue /></SelectTrigger>
                          <SelectContent>{setores?.map(s => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-500 uppercase">Próximo Processo</Label>
                        <Select value={form.processo_proximo_id} onValueChange={(v) => handleFormChange({ processo_proximo_id: v })} disabled={!form.setor_proximo_id}>
                          <SelectTrigger className="bg-white dark:bg-slate-950"><SelectValue /></SelectTrigger>
                          <SelectContent>{processos?.filter(p => p.setor_id === form.setor_proximo_id && p.status === 'aprovado').map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Footer de Ações */}
        <div className="flex items-center justify-between pt-4">
          <Button variant="ghost" onClick={() => navigate('/processos')} className="px-6">Cancelar</Button>

          {aiApproved ? (
            <Button onClick={handleSubmit} disabled={createProcesso.isPending} className="px-8 shadow-md h-11 bg-green-600 hover:bg-green-700 text-white">
              {createProcesso.isPending && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              {alterandoProcesso ? (modoReativacao ? 'Salvar Reativação' : 'Enviar para Validação') : 'Salvar Processo'}
            </Button>
          ) : (
            <Button onClick={handleAIEvaluation} disabled={isEvaluatingAI} className="px-8 shadow-md h-11 bg-indigo-600 hover:bg-indigo-700 text-white">
              {isEvaluatingAI ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Bot className="h-5 w-5 mr-2" />}
              Analisar com I.A
            </Button>
          )}
        </div>
      </div>

      {/* Modal Resultado IA */}
      <Dialog open={showAiModal} onOpenChange={setShowAiModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {aiResult?.status === 'aprovado' && <CheckCircle className="text-green-500" />}
              {aiResult?.status === 'alerta' && <AlertTriangle className="text-orange-500" />}
              {aiResult?.status === 'rejeitado' && <MessageSquareX className="text-red-500" />}
              Auditoria de Inteligência Artificial
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 my-2 text-sm">
            <p><strong>Parecer:</strong> {aiResult?.motivo}</p>
            {aiResult?.sugestoes_texto && (aiResult.sugestoes_texto.nova_descricao || aiResult.sugestoes_texto.novas_responsabilidades) && (
              <div className="bg-indigo-50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-300 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800/50 space-y-3">
                <div className="font-bold flex items-center gap-2"><Bot size={16} /> Como a I.A. sugere reescrever:</div>
                {aiResult.sugestoes_texto.nova_descricao && (
                  <div className="bg-white dark:bg-slate-900 p-3 rounded border border-indigo-100 dark:border-indigo-800/30">
                    <p className="text-xs font-semibold text-indigo-500 uppercase mb-1">Sugestão de Descrição</p>
                    <p className="italic">"{aiResult.sugestoes_texto.nova_descricao}"</p>
                  </div>
                )}
                {aiResult.sugestoes_texto.novas_responsabilidades && (
                  <div className="bg-white dark:bg-slate-900 p-3 rounded border border-indigo-100 dark:border-indigo-800/30">
                    <p className="text-xs font-semibold text-indigo-500 uppercase mb-1">Sugestão de Responsabilidades</p>
                    <p className="italic">"{aiResult.sugestoes_texto.novas_responsabilidades}"</p>
                  </div>
                )}
              </div>
            )}
            {aiResult?.pontos_melhoria && aiResult.pontos_melhoria.length > 0 && (
              <div>
                <strong>Pontos de Atenção / Melhoria:</strong>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  {aiResult.pontos_melhoria.map((ponto: string, i: number) => <li key={i}>{ponto}</li>)}
                </ul>
              </div>
            )}
          </div>

          {aiResult?.status !== 'aprovado' && showJustificativaInput && (
            <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-lg space-y-3 border border-slate-200 dark:border-slate-800">
              <Label className="text-red-600 dark:text-red-400 font-bold flex items-center gap-1"><Info size={16} /> Justificativa Obrigatória</Label>
              <p className="text-xs text-muted-foreground">Você está optando por ignorar os avisos. Explique o motivo corporativo.</p>
              <Textarea value={justificativaIA} onChange={(e) => setJustificativaIA(e.target.value)} placeholder="Ex: A criticidade sugerida não se aplica pois..." className="bg-white dark:bg-slate-950 border-red-200 dark:border-red-900/50 focus-visible:ring-red-500" rows={4} />
            </div>
          )}

          <DialogFooter className="mt-4 border-t dark:border-slate-800 pt-4">
            {aiResult?.status === 'aprovado' ? (
              <Button onClick={() => { setShowAiModal(false); setAiApproved(true); }} className="bg-green-600 hover:bg-green-700 text-white w-full sm:w-auto">Aceitar e Prosseguir</Button>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 w-full justify-between">
                <Button variant="outline" onClick={() => setShowAiModal(false)} className="w-full sm:w-auto">Voltar e Ajustar Processo</Button>
                {!showJustificativaInput ? (
                  <Button variant="destructive" onClick={() => setShowJustificativaInput(true)} className="w-full sm:w-auto">Ignorar e Justificar Decisão</Button>
                ) : (
                  <Button onClick={() => { setShowAiModal(false); setAiApproved(true); }} disabled={!justificativaIA.trim()} className="bg-red-600 hover:bg-red-700 text-white w-full sm:w-auto">Confirmar e Salvar</Button>
                )}
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
