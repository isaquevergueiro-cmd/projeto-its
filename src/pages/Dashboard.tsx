import React, { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useDashboardStats } from '@/hooks/useDashboardStats';
import { useInstrucoesTrabalho } from '@/hooks/useInstrucoesTrabalho';
import { useProcessos } from '@/hooks/useProcessos';
import { useSetores } from '@/hooks/useSetores';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import {
  FileText, CheckCircle2, Clock, XCircle, Plus,
  ChevronDown, ChevronUp, X, ArrowLeftRight,
  DollarSign, AlertTriangle, UserCheck, Users,
  AlertOctagon
} from 'lucide-react';

// ─── Tipos ────────────────────────────────────────────────────────────────────

type FilterKey =
  | 'total' | 'publicadas' | 'aprovacao' | 'descontinuadas'
  | 'intersetorial' | 'financeiro' | 'criticidade'
  | null;

const STATUS_APROVACAO = ['em_revisao', 'em_auditoria', 'em_validacao_qualidade', 'em_auditoria_master'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function agruparPorSetor(items: any[], setoresList?: any[]) {
  const map = new Map<string, { nome: string; cor: string; count: number }>();
  for (const item of items) {
    let objSetor = item.setor_responsavel || item.setor;

    if (!objSetor && item.setor_id && setoresList) {
      objSetor = setoresList.find(s => s.id === item.setor_id);
    }

    const id = objSetor?.id ?? 'sem-setor';
    const nome = objSetor?.nome ?? 'Sem setor';
    const cor = objSetor?.cor ?? '#94A3B8';

    const prev = map.get(id) ?? { nome, cor, count: 0 };
    map.set(id, { ...prev, count: prev.count + 1 });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

// Descobre quem é a pessoa que precisa aprovar (Auditor, Master ou Líder do Setor)
function getResponsavelAprovacao(item: any, setoresList?: any[]) {
  let objSetor = item.setor_responsavel || item.setor;
  if (!objSetor && item.setor_id && setoresList) {
    objSetor = setoresList.find(s => s.id === item.setor_id);
  }

  return item.auditor?.nome 
      ?? item.auditor_master?.nome 
      ?? objSetor?.lider?.nome 
      ?? objSetor?.responsavel?.nome 
      ?? item.avaliador 
      ?? 'Sem líder/auditor definido';
}

function agruparPorResponsavel(items: any[], setoresList?: any[]) {
  const map = new Map<string, { nome: string; count: number }>();
  for (const item of items) {
    const nome = getResponsavelAprovacao(item, setoresList);
    const prev = map.get(nome) ?? { nome, count: 0 };
    map.set(nome, { ...prev, count: prev.count + 1 });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

// Agrupa por Fase do Fluxo em vez de Nome (Ideal para nosso fluxo Master/Qualidade)
function agruparPorFaseAprovacao(items: any[]) {
  const map: Record<string, { nome: string; count: number; cor: string }> = {
    'em_revisao': { nome: '1. Revisão Setorial', count: 0, cor: '#3b82f6' }, // Azul
    'em_auditoria': { nome: '2. Auditoria de Setor', count: 0, cor: '#eab308' }, // Amarelo
    'em_validacao_qualidade': { nome: '3. Controle de Qualidade', count: 0, cor: '#a855f7' }, // Roxo
    'em_auditoria_master': { nome: '4. Auditoria Master', count: 0, cor: '#ef4444' }, // Vermelho
  };

  items.forEach(item => {
    if (map[item.status]) {
      map[item.status].count += 1;
    }
  });

  return Object.values(map).filter(fase => fase.count > 0);
}

const CRITICIDADE_CONFIG = {
  alto: { label: 'Alta', cor: '#EF4444', bg: 'bg-red-100', text: 'text-red-700' },
  medio: { label: 'Média', cor: '#F59E0B', bg: 'bg-amber-100', text: 'text-amber-700' },
  baixo: { label: 'Baixa', cor: '#22C55E', bg: 'bg-green-100', text: 'text-green-700' },
} as const;

// ─── Sub-componente: Barras por setor ─────────────────────────────────────────

function BarrasSetor({ items, grupos, tipo }: { items: any[]; grupos: ReturnType<typeof agruparPorSetor>, tipo: string }) {
  if (grupos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground italic text-center py-4">
        Nenhum {tipo} encontrado para este filtro.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {grupos.map(setor => {
        const pct = items.length > 0 ? Math.round((setor.count / items.length) * 100) : 0;
        return (
          <div key={setor.nome} className="flex items-center gap-3">
            <div className="flex items-center gap-2 w-36 shrink-0">
              <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: setor.cor }} />
              <span className="text-sm font-medium truncate">{setor.nome}</span>
            </div>
            <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: setor.cor, opacity: 0.85 }}
              />
            </div>
            <div className="flex items-center gap-1 w-20 shrink-0 justify-end">
              <span className="text-sm font-bold">{setor.count}</span>
              <span className="text-xs text-muted-foreground">({pct}%)</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function Dashboard() {
  const navigate = useNavigate();

  // Pegando dados do usuário logado
  const { profile, roles = [], isAdmin } = useAuth();
  const NOME_USUARIO_LOGADO = profile?.nome || profile?.name || 'Usuário';

  // Dados
  const { data: stats } = useDashboardStats();
  const { data: allITs } = useInstrucoesTrabalho();
  const { data: allProcessos } = useProcessos();
  const { data: setores } = useSetores();

  // Filtros
  const [activeFilterIT, setActiveFilterIT] = useState<FilterKey>(null);
  const [activeFilterProcesso, setActiveFilterProcesso] = useState<FilterKey>(null);

  const toggleFilterIT = (key: FilterKey) => setActiveFilterIT(prev => (prev === key ? null : key));
  const toggleFilterProcesso = (key: FilterKey) => setActiveFilterProcesso(prev => (prev === key ? null : key));

  // ==========================================
  // LÓGICAS DE CÁLCULO DE PENDÊNCIAS POR USUÁRIO
  // ==========================================
  const calcularPendentesDoUsuario = (itensAguardando: any[]) => {
    return itensAguardando.filter(item => {
      if (isAdmin) return true; // Admin vê tudo pendente como "dele" para aprovar

      const isMeuSetor = item.setor_responsavel_id === profile?.setor_id;
      const isSetorAfetado = item.it_setores?.some((s: any) => s.setor_id === profile?.setor_id) || item.setor_afetado_id === profile?.setor_id;

      if (item.status === 'em_revisao' && roles.includes('revisor') && isMeuSetor) return true;
      if (item.status === 'em_auditoria' && roles.includes('auditor') && (isMeuSetor || isSetorAfetado)) return true;
      if (item.status === 'em_validacao_qualidade' && roles.includes('controle_qualidade')) return true;
      if (item.status === 'em_auditoria_master' && roles.includes('auditor_master')) return true;

      return false;
    }).length;
  };

  // ==========================================
  // LÓGICAS PARA ITs
  // ==========================================
  const totalITs = allITs?.length ?? 0;
  const totalIntersetorialIT = useMemo(() => allITs?.filter(it => it.intersetorial).length ?? 0, [allITs]);
  const totalFinanceiroIT = useMemo(() => allITs?.filter(it => it.envolve_financeiro).length ?? 0, [allITs]);

  const filteredITs = useMemo(() => {
    if (!allITs) return [];
    switch (activeFilterIT) {
      case 'total': return allITs;
      case 'publicadas': return allITs.filter(it => it.status === 'publicada');
      case 'aprovacao': return allITs.filter(it => STATUS_APROVACAO.includes(it.status));
      case 'descontinuadas': return allITs.filter(it => it.status === 'descontinuada');
      case 'intersetorial': return allITs.filter(it => it.intersetorial);
      case 'financeiro': return allITs.filter(it => it.envolve_financeiro);
      default: return [];
    }
  }, [allITs, activeFilterIT]);

  const setoresDetalhadosIT = useMemo(() => agruparPorSetor(filteredITs, setores), [filteredITs, setores]);

  const criticidadeDetalhadaIT = useMemo(() => {
    if (!allITs) return [];
    return (['alto', 'medio', 'baixo'] as const).map(nivel => ({
      nivel,
      ...CRITICIDADE_CONFIG[nivel],
      count: allITs.filter(it => it.nivel_criticidade === nivel).length,
      setores: agruparPorSetor(allITs.filter(it => it.nivel_criticidade === nivel), setores),
    }));
  }, [allITs]);

  const itsAguardandoAprovacao = useMemo(() => allITs?.filter(it => STATUS_APROVACAO.includes(it.status)) || [], [allITs]);
  const fasesAprovacaoIT = useMemo(() => agruparPorFaseAprovacao(itsAguardandoAprovacao), [itsAguardandoAprovacao]);
  const pendentesUsuarioLogadoIT = useMemo(() => calcularPendentesDoUsuario(itsAguardandoAprovacao), [itsAguardandoAprovacao, profile, roles, isAdmin]);

  const filterLabelIT: Record<NonNullable<FilterKey>, string> = {
    total: 'Total de ITs',
    publicadas: 'ITs Publicadas',
    aprovacao: 'Em Aprovação',
    descontinuadas: 'Descontinuadas',
    intersetorial: 'ITs Intersetoriais',
    financeiro: 'Envolvem Financeiro',
    criticidade: 'Criticidade',
  };

  const [expandedVerificacaoSetor, setExpandedVerificacaoSetor] = useState<string | null>(null);

  const sugestoesVerificacao = useMemo(() => {
    if (!allITs) return [];
    const limite = new Date();
    limite.setMonth(limite.getMonth() - 6);
    return allITs.filter(it => {
      if (!it.updated_at) return false;
      const updated = new Date(it.updated_at);
      if (Number.isNaN(updated.getTime())) return false;
      return updated <= limite;
    });
  }, [allITs]);

  const sugestoesVerificacaoPorSetor = useMemo(() => {
    const map = new Map<string, { id: string; nome: string; cor: string; items: any[] }>();
    for (const it of sugestoesVerificacao) {
      let objSetor = it.setor_responsavel || it.setor;
      if (!objSetor && it.setor_id && setores) {
        objSetor = setores.find(s => s.id === it.setor_id);
      }
      const id   = objSetor?.id   ?? 'sem-setor';
      const nome = objSetor?.nome ?? 'Sem setor';
      const cor  = objSetor?.cor  ?? '#94A3B8';
      const prev = map.get(id) ?? { id, nome, cor, items: [] };
      prev.items.push(it);
      map.set(id, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.items.length - a.items.length);
  }, [sugestoesVerificacao, setores]);


  // ==========================================
  // LÓGICAS PARA PROCESSOS
  // ==========================================
  const totalProcessos = allProcessos?.length ?? 0;
  const procPublicados = allProcessos?.filter(p => p.status === 'publicada').length ?? 0;
  const procAprovacao = allProcessos?.filter(p => STATUS_APROVACAO.includes(p.status)).length ?? 0;
  const procDescontinuados = allProcessos?.filter(p => p.status === 'descontinuada').length ?? 0;

  const totalIntersetorialProc = useMemo(() => allProcessos?.filter(p => p.intersetorial).length ?? 0, [allProcessos]);
  const totalFinanceiroProc = useMemo(() => allProcessos?.filter(p => p.envolve_financeiro).length ?? 0, [allProcessos]);

  const filteredProcessos = useMemo(() => {
    if (!allProcessos) return [];
    switch (activeFilterProcesso) {
      case 'total': return allProcessos;
      case 'publicadas': return allProcessos.filter(p => p.status === 'publicada');
      case 'aprovacao': return allProcessos.filter(p => STATUS_APROVACAO.includes(p.status));
      case 'descontinuadas': return allProcessos.filter(p => p.status === 'descontinuada');
      case 'intersetorial': return allProcessos.filter(p => p.intersetorial);
      case 'financeiro': return allProcessos.filter(p => p.envolve_financeiro);
      default: return [];
    }
  }, [allProcessos, activeFilterProcesso]);

  const setoresDetalhadosProc = useMemo(() => agruparPorSetor(filteredProcessos, setores), [filteredProcessos, setores]);

  const criticidadeDetalhadaProc = useMemo(() => {
    if (!allProcessos) return [];
    return (['alto', 'medio', 'baixo'] as const).map(nivel => ({
      nivel,
      ...CRITICIDADE_CONFIG[nivel],
      count: allProcessos.filter(p => p.nivel_criticidade === nivel).length,
      setores: agruparPorSetor(allProcessos.filter(p => p.nivel_criticidade === nivel), setores),
    }));
  }, [allProcessos]);

  const processosAguardandoAprovacao = useMemo(() => allProcessos?.filter(p => STATUS_APROVACAO.includes(p.status)) || [], [allProcessos]);
  const fasesAprovacaoProc = useMemo(() => agruparPorFaseAprovacao(processosAguardandoAprovacao), [processosAguardandoAprovacao]);
  const pendentesUsuarioLogadoProc = useMemo(() => calcularPendentesDoUsuario(processosAguardandoAprovacao), [processosAguardandoAprovacao, profile, roles, isAdmin]);

  const filterLabelProcesso: Record<NonNullable<FilterKey>, string> = {
    total: 'Processo de ITs',
    publicadas: 'Processos Publicados',
    aprovacao: 'Em Aprovação',
    descontinuadas: 'Descontinuadas',
    intersetorial: 'Processos Intersetoriais',
    financeiro: 'Processos Financeiros',
    criticidade: 'Criticidade',
  };


  // ─────────────────────────────────────────────────────────────────────────

  return (
    <MainLayout>
      <div className="space-y-16 pb-10">

        {/* Dash ITs */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Dashboard de ITs</h1>
              <p className="text-muted-foreground">Visão geral das Instruções de Trabalho</p>
            </div>
            <Button onClick={() => navigate('/its/nova')}>
              <Plus className="mr-2 h-4 w-4" /> Nova IT
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {([
              { key: 'total' as FilterKey, title: 'Total de ITs', value: stats?.total_its ?? 0, icon: FileText, color: 'text-primary', bg: 'bg-primary/10', ring: 'ring-primary' },
              { key: 'publicadas' as FilterKey, title: 'ITs Publicadas', value: stats?.its_ativas ?? 0, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-100', ring: 'ring-green-500' },
              { key: 'aprovacao' as FilterKey, title: 'Em Aprovação', value: itsAguardandoAprovacao.length, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100', ring: 'ring-amber-500' },
              { key: 'descontinuadas' as FilterKey, title: 'Descontinuadas', value: stats?.its_descontinuadas ?? 0, icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', ring: 'ring-red-500' },
            ] as const).map(stat => {
              const isActive = activeFilterIT === stat.key;
              return (
                <Card
                  key={stat.key}
                  className={`cursor-pointer transition-all duration-200 hover:shadow-md ${isActive ? `ring-2 ${stat.ring} shadow-md` : 'hover:ring-1 hover:ring-border'}`}
                  onClick={() => toggleFilterIT(stat.key)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.title}</p>
                        <p className="text-3xl font-bold">{stat.value}</p>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <div className={`rounded-full p-3 ${stat.bg}`}>
                          <stat.icon className={`h-6 w-6 ${stat.color}`} />
                        </div>
                        {isActive ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {activeFilterIT === 'aprovacao' && (
            <div className="grid gap-6 md:grid-cols-3 animate-in fade-in slide-in-from-top-2">
              <Card className="col-span-1 border-2 border-amber-300 bg-amber-50/50 flex flex-col justify-center items-center p-6 text-center">
                <div className="h-16 w-16 bg-amber-200 text-amber-700 rounded-full flex items-center justify-center mb-4"><UserCheck className="h-8 w-8" /></div>
                <h3 className="text-lg font-semibold text-amber-900">Aguardando Você</h3>
                <p className="text-5xl font-extrabold text-amber-600 my-2">{pendentesUsuarioLogadoIT}</p>
                <Button className="mt-4 w-full bg-amber-600 hover:bg-amber-700 text-white shadow" onClick={() => navigate('/gerencia-its')}>Ir para Gerência</Button>
              </Card>

              <Card className="col-span-2 border-2 border-dashed border-amber-200">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Clock className="h-5 w-5 text-amber-600" /> Fila de Aprovação por Etapa
                    </CardTitle>
                    <CardDescription>Onde estão paradas as {itsAguardandoAprovacao.length} ITs pendentes?</CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setActiveFilterIT(null)}><X className="h-4 w-4" /></Button>
                </CardHeader>
                <CardContent>
                  {fasesAprovacaoIT.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic text-center py-4">Nenhuma IT aguardando aprovação.</p>
                  ) : (
                    <div className="space-y-4 pr-2">
                      {fasesAprovacaoIT.map(fase => {
                        const pct = Math.round((fase.count / itsAguardandoAprovacao.length) * 100);
                        return (
                          <div key={fase.nome} className="flex items-center gap-3">
                            <span className="text-sm font-medium w-48 truncate">{fase.nome}</span>
                            <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: fase.cor }} />
                            </div>
                            <span className="text-sm font-bold w-12 text-right">{fase.count}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <Card className={`cursor-pointer transition-all duration-200 hover:shadow-md ${activeFilterIT === 'intersetorial' ? 'ring-2 ring-violet-500 shadow-md' : 'hover:ring-1 hover:ring-border'}`} onClick={() => toggleFilterIT('intersetorial')}>
              <CardContent className="p-6">
                 <div className="flex items-center justify-between">
                   <div>
                     <p className="text-sm text-muted-foreground">ITs Intersetoriais</p>
                     <p className="text-3xl font-bold">{totalIntersetorialIT}</p>
                   </div>
                   <div className="rounded-full p-3 bg-violet-100"><ArrowLeftRight className="h-6 w-6 text-violet-600" /></div>
                 </div>
              </CardContent>
            </Card>

            <Card className={`cursor-pointer transition-all duration-200 hover:shadow-md ${activeFilterIT === 'financeiro' ? 'ring-2 ring-emerald-500 shadow-md' : 'hover:ring-1 hover:ring-border'}`} onClick={() => toggleFilterIT('financeiro')}>
              <CardContent className="p-6">
                 <div className="flex items-center justify-between">
                   <div>
                     <p className="text-sm text-muted-foreground">Envolvem Financeiro</p>
                     <p className="text-3xl font-bold">{totalFinanceiroIT}</p>
                   </div>
                   <div className="rounded-full p-3 bg-emerald-100"><DollarSign className="h-6 w-6 text-emerald-600" /></div>
                 </div>
              </CardContent>
            </Card>

            <Card className={`cursor-pointer transition-all duration-200 hover:shadow-md ${activeFilterIT === 'criticidade' ? 'ring-2 ring-orange-500 shadow-md' : 'hover:ring-1 hover:ring-border'}`} onClick={() => toggleFilterIT('criticidade')}>
              <CardContent className="p-6">
                 <div className="flex items-center justify-between">
                   <div className="flex-1">
                     <p className="text-sm text-muted-foreground mb-2">Criticidade</p>
                     <div className="space-y-1">
                       {(['alto', 'medio', 'baixo'] as const).map(nivel => {
                         const cfg = CRITICIDADE_CONFIG[nivel];
                         const count = allITs?.filter(it => it.nivel_criticidade === nivel).length ?? 0;
                         const pct = totalITs ? Math.round((count / totalITs) * 100) : 0;
                         return (
                           <div key={nivel} className="flex items-center gap-2">
                             <span className={`text-[10px] font-bold w-8 ${cfg.text}`}>{cfg.label.slice(0, 4)}</span>
                             <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                               <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: cfg.cor }} />
                             </div>
                             <span className="text-xs font-bold w-5 text-right">{count}</span>
                           </div>
                         );
                       })}
                     </div>
                   </div>
                   <div className="rounded-full p-3 bg-orange-100 ml-3 shrink-0"><AlertTriangle className="h-6 w-6 text-orange-500" /></div>
                 </div>
              </CardContent>
            </Card>
          </div>

          {activeFilterIT && activeFilterIT !== 'criticidade' && activeFilterIT !== 'aprovacao' && (
            <Card className="border-2 border-dashed border-primary/30 bg-primary/5">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                 <div>
                   <CardTitle className="text-base">Detalhamento por Setor — <span className="text-primary">{filterLabelIT[activeFilterIT]}</span></CardTitle>
                   <CardDescription>{filteredITs.length} ITs em {setoresDetalhadosIT.length} setores</CardDescription>
                 </div>
                 <Button variant="ghost" size="icon" onClick={() => setActiveFilterIT(null)}><X className="h-4 w-4" /></Button>
              </CardHeader>
              <CardContent><BarrasSetor items={filteredITs} grupos={setoresDetalhadosIT} tipo="IT" /></CardContent>
            </Card>
          )}

          {activeFilterIT === 'criticidade' && (
            <Card className="border-2 border-dashed border-orange-300 bg-orange-50/30">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <div>
                   <CardTitle className="text-base">Detalhamento por Criticidade (ITs)</CardTitle>
                   <CardDescription>Distribuição de ITs por nível de criticidade e setor</CardDescription>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setActiveFilterIT(null)}><X className="h-4 w-4" /></Button>
              </CardHeader>
              <CardContent className="space-y-6">
                {criticidadeDetalhadaIT.map(nivel => (
                  <div key={nivel.nivel}>
                    <div className="flex items-center gap-3 mb-3">
                      <span className={`inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1 rounded-full ${nivel.bg} ${nivel.text}`}>
                        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: nivel.cor }} />{nivel.label}
                      </span>
                      <span className="text-2xl font-bold">{nivel.count}</span>
                      <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: totalITs ? `${Math.round((nivel.count / totalITs) * 100)}%` : '0%', backgroundColor: nivel.cor, opacity: 0.7 }} />
                      </div>
                    </div>
                    {nivel.setores.length > 0 ? (
                      <div className="pl-4 border-l-2 space-y-1.5" style={{ borderColor: nivel.cor }}>
                        {nivel.setores.map(setor => {
                          const pct = nivel.count > 0 ? Math.round((setor.count / nivel.count) * 100) : 0;
                          return (
                            <div key={setor.nome} className="flex items-center gap-3">
                              <div className="flex items-center gap-2 w-32 shrink-0">
                                <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: setor.cor }} />
                                <span className="text-xs font-medium truncate">{setor.nome}</span>
                              </div>
                              <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: setor.cor, opacity: 0.75 }} />
                              </div>
                              <div className="flex items-center gap-1 w-16 shrink-0 justify-end">
                                <span className="text-xs font-bold">{setor.count}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : <p className="pl-4 text-xs text-muted-foreground italic">Nenhuma IT com esta criticidade.</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </section>

        <hr className="border-t-2 border-dashed border-border my-8" />

        {/* Dash Processos */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Gerência de Processos</h1>
              <p className="text-muted-foreground">Visão geral dos Processos do Sistema</p>
            </div>
            <Button onClick={() => navigate('/processos/novo')}><Plus className="mr-2 h-4 w-4" /> Novo Processo</Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {([
              { key: 'total' as FilterKey, title: 'Processos', value: totalProcessos, icon: FileText, color: 'text-primary', bg: 'bg-primary/10', ring: 'ring-primary' },
              { key: 'publicadas' as FilterKey, title: 'Processos Publicados', value: procPublicados, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-100', ring: 'ring-green-500' },
              { key: 'aprovacao' as FilterKey, title: 'Em Aprovação', value: processosAguardandoAprovacao.length, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100', ring: 'ring-amber-500' },
              { key: 'descontinuadas' as FilterKey, title: 'Descontinuadas', value: procDescontinuados, icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', ring: 'ring-red-500' },
            ] as const).map(stat => {
              const isActive = activeFilterProcesso === stat.key;
              return (
                <Card
                  key={stat.key}
                  className={`cursor-pointer transition-all duration-200 hover:shadow-md ${isActive ? `ring-2 ${stat.ring} shadow-md` : 'hover:ring-1 hover:ring-border'}`}
                  onClick={() => toggleFilterProcesso(stat.key)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.title}</p>
                        <p className="text-3xl font-bold">{stat.value}</p>
                      </div>
                      <div className={`rounded-full p-3 ${stat.bg}`}><stat.icon className={`h-6 w-6 ${stat.color}`} /></div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {activeFilterProcesso === 'aprovacao' && (
            <div className="grid gap-6 md:grid-cols-3 animate-in fade-in slide-in-from-top-2">
              <Card className="col-span-1 border-2 border-amber-300 bg-amber-50/50 flex flex-col justify-center items-center p-6 text-center">
                <div className="h-16 w-16 bg-amber-200 text-amber-700 rounded-full flex items-center justify-center mb-4"><UserCheck className="h-8 w-8" /></div>
                <h3 className="text-lg font-semibold text-amber-900">Aguardando Você</h3>
                <p className="text-5xl font-extrabold text-amber-600 my-2">{pendentesUsuarioLogadoProc}</p>
                <Button className="mt-4 w-full bg-amber-600 hover:bg-amber-700 text-white shadow" onClick={() => navigate('/processos')}>Ir para Gerência</Button>
              </Card>

              <Card className="col-span-2 border-2 border-dashed border-amber-200">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2"><Clock className="h-5 w-5 text-amber-600" /> Fila por Etapa</CardTitle>
                    <CardDescription>Onde estão parados os {processosAguardandoAprovacao.length} processos?</CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setActiveFilterProcesso(null)}><X className="h-4 w-4" /></Button>
                </CardHeader>
                <CardContent>
                  {fasesAprovacaoProc.length === 0 ? <p className="text-sm text-muted-foreground italic text-center py-4">Nenhum processo aguardando aprovacão.</p> : (
                    <div className="space-y-4">
                      {fasesAprovacaoProc.map(fase => {
                        const pct = Math.round((fase.count / processosAguardandoAprovacao.length) * 100);
                        return (
                          <div key={fase.nome} className="flex items-center gap-3">
                            <span className="text-sm font-medium w-48 truncate">{fase.nome}</span>
                            <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: fase.cor }} />
                            </div>
                            <span className="text-sm font-bold w-12 text-right">{fase.count}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
}