import React, { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useInstrucoesTrabalho } from '@/hooks/useInstrucoesTrabalho';
import { useSetores } from '@/hooks/useSetores';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { STATUS_LABELS, STATUS_COLORS, CRITICIDADE_LABELS, CRITICIDADE_COLORS } from '@/types';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Filter, FileText, MoreVertical, DollarSign, Loader2 } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/contexts/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// Dicionário de pesos para garantir a ordenação exata solicitada
const STATUS_WEIGHT = {
  'em_revisao': 1,
  'em_auditoria': 2,
  'em_validacao_qualidade': 3,
  'em_auditoria_master': 4,
  'em_aprovacao': 5,
  'rascunho': 6,
  'aprovada': 7, // Aprovada mas não publicada
  'publicada': 8, // Ativos
  'recusada': 9,
  'descontinuada': 10
};

export default function ITList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [setorFilter, setSetorFilter] = useState('all');
  
  // NOVOS ESTADOS DE FILTRO
  const [criticidadeFilter, setCriticidadeFilter] = useState('all');
  const [financeiroFilter, setFinanceiroFilter] = useState(false);

  const { data: setores } = useSetores();
  const permissions = usePermissions();
  const { roles, isAdmin, profile } = useAuth();

  const hasGlobalView = isAdmin || roles?.some(r => ['auditor_master', 'controle_qualidade'].includes(r));
  const hasManagementRole = roles?.some(r => ['auditor', 'revisor', 'auditor_master'].includes(r)) || isAdmin;

  const getResolvedStatus = (filter) => {
    if (filter === 'all') return undefined;
    if (filter === 'em_avaliacao') {
      return ['em_revisao', 'em_auditoria', 'em_validacao_qualidade', 'em_auditoria_master', 'em_aprovacao'];
    }
    return filter;
  };

  const { data: rawIts, isLoading } = useInstrucoesTrabalho({
    search: search || undefined,
    status: getResolvedStatus(statusFilter),
  });

  const relatedSectorIds = useMemo(() => {
    if (hasGlobalView) return null; 
    const ids = new Set();
    
    if (profile?.setor_id) ids.add(profile.setor_id);
    
    rawIts?.forEach(it => {
      if (it.setor_responsavel_id) ids.add(it.setor_responsavel_id);
      if (it.setor_afetado_id) ids.add(it.setor_afetado_id);
      if (it.it_setores) {
        it.it_setores.forEach((s) => ids.add(s.setor_id));
      }
    });
    return Array.from(ids);
  }, [rawIts, profile?.setor_id, hasGlobalView]);

  const setoresPermitidos = hasGlobalView 
    ? setores 
    : setores?.filter(s => relatedSectorIds?.includes(s.id) && s.id !== profile?.setor_id); 

  const displayedIts = useMemo(() => {
    if (!rawIts) return [];
    
    // 1. FILTRAGEM
    let filtered = rawIts.filter(it => {
      // Filtro Setor
      if (setorFilter !== 'all') {
        const isInSetor = it.setor_responsavel_id === setorFilter || 
                          it.setor_afetado_id === setorFilter || 
                          it.it_setores?.some((s) => s.setor_id === setorFilter);
        if (!isInSetor) return false;
      }
      
      // Filtro Criticidade
      if (criticidadeFilter !== 'all' && it.nivel_criticidade !== criticidadeFilter) {
        return false;
      }

      // Filtro Financeiro
      if (financeiroFilter && !it.envolve_financeiro) {
        return false;
      }

      return true;
    });

    // 2. ORDENAÇÃO CUSTOMIZADA (Revisão -> Rascunho -> Ativos -> Recusadas -> Descontinuadas)
    filtered.sort((a, b) => {
      const weightA = STATUS_WEIGHT[a.status] || 99;
      const weightB = STATUS_WEIGHT[b.status] || 99;
      
      if (weightA !== weightB) {
        return weightA - weightB; // Ordena pelo peso do status
      }
      
      // Desempate: Se for o mesmo status, as mais recentes atualizadas ficam no topo
      return new Date(b.updated_at) - new Date(a.updated_at);
    });

    return filtered;
  }, [rawIts, setorFilter, criticidadeFilter, financeiroFilter]);

  return (
    <MainLayout>
      <div className="space-y-6 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Instruções de Trabalho</h1>
            <p className="text-muted-foreground">
              Gerencie as ITs e acompanhe o fluxo
            </p>
          </div>
          {permissions.canCreateIT && (
            <Button onClick={() => navigate('/its/nova')}>
              <Plus className="mr-2 h-4 w-4" />
              Nova IT
            </Button>
          )}
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Filter className="h-5 w-5" />
              Filtros e Pesquisa
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              {/* LINHA 1 DE FILTROS: Busca e Status */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por código ou título..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                     <SelectItem value="all">Todos os status</SelectItem>
                     <SelectItem value="rascunho">Rascunho</SelectItem>
                     <SelectItem value="recusada">Recusada</SelectItem>
                     <SelectItem value="em_avaliacao">Em Avaliação (Revisões)</SelectItem> 
                     <SelectItem value="aprovada">Aprovada (Aguard. Pub.)</SelectItem>
                     <SelectItem value="publicada">Ativa / Publicada</SelectItem>
                     <SelectItem value="descontinuada">Descontinuada</SelectItem>
                  </SelectContent>
                </Select>
                
                <Select value={setorFilter} onValueChange={setSetorFilter}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Setor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os setores</SelectItem>
                    {setoresPermitidos?.map((setor) => (
                      <SelectItem key={setor.id} value={setor.id}>
                        {setor.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* LINHA 2 DE FILTROS: Criticidade e Financeiro */}
              <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-500">Criticidade:</span>
                  <Select value={criticidadeFilter} onValueChange={setCriticidadeFilter}>
                    <SelectTrigger className="w-[140px] h-8 text-xs">
                      <SelectValue placeholder="Qualquer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Qualquer nível</SelectItem>
                      <SelectItem value="baixo">Baixa</SelectItem>
                      <SelectItem value="medio">Média</SelectItem>
                      <SelectItem value="alto">Alta</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700">
                  <Switch 
                    id="financeiro-filter" 
                    checked={financeiroFilter} 
                    onCheckedChange={setFinanceiroFilter} 
                  />
                  <Label htmlFor="financeiro-filter" className="text-sm cursor-pointer flex items-center gap-1">
                    <DollarSign size={14} className="text-green-600" /> Apenas Financeiras
                  </Label>
                </div>
              </div>

            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-primary h-8 w-8" />
              </div>
            ) : displayedIts?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="mb-4 h-12 w-12 text-muted-foreground/50" />
                <p className="text-muted-foreground">
                  Nenhuma instrução de trabalho encontrada para estes filtros.
                </p>
                {permissions.canCreateIT && (
                  <Button className="mt-4" onClick={() => navigate('/its/nova')}>
                    <Plus className="mr-2 h-4 w-4" />
                    Criar nova IT
                  </Button>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Título</TableHead>
                    <TableHead>Setor(es) Envolvido(s)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Criticidade</TableHead>
                    <TableHead>Versão</TableHead>
                    <TableHead>Atualização</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedIts?.map((it) => (
                    <TableRow
                      key={it.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/its/${it.id}`)}
                    >
                      <TableCell className="font-mono font-medium">
                        {it.codigo}
                      </TableCell>
                      <TableCell>
                        <div className="max-w-[300px] truncate">{it.titulo}</div>
                        {it.envolve_financeiro && (
                          <span className="text-[10px] text-green-600 font-bold flex items-center mt-1">
                            <DollarSign size={10} className="mr-0.5" /> Financeiro
                          </span>
                        )}
                      </TableCell>
                      
                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: it.setor_responsavel?.cor ?? '#3B82F6' }}
                            />
                            <span className="font-medium">{it.setor_responsavel?.nome ?? 'N/A'}</span>
                          </div>
                          
                          {it.intersetorial && (() => {
                            const afetadosMap = new Map();

                            if (it.setor_afetado && it.setor_afetado.id !== it.setor_responsavel_id) {
                              afetadosMap.set(it.setor_afetado.id, it.setor_afetado);
                            }

                            if (it.it_setores) {
                              it.it_setores.forEach((item) => {
                                if (item.setor && item.setor.id !== it.setor_responsavel_id) {
                                  afetadosMap.set(item.setor.id, item.setor);
                                }
                              });
                            }

                            return Array.from(afetadosMap.values()).map((setor) => (
                              <div key={setor.id} className="flex items-center gap-2 text-muted-foreground opacity-90">
                                <span className="text-xs font-bold w-3 text-center">+</span>
                                <div
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: setor.cor ?? '#64748B' }}
                                />
                                <span className="text-xs">{setor.nome}</span>
                              </div>
                            ));
                          })()}
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge className={STATUS_COLORS[it.status]}>
                          {STATUS_LABELS[it.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={CRITICIDADE_COLORS[it.nivel_criticidade]}>
                          {CRITICIDADE_LABELS[it.nivel_criticidade]}
                        </Badge>
                        {it.intersetorial && (
                          <Badge variant="outline" className="ml-1 text-xs">Inter</Badge>
                        )}
                      </TableCell>
                      <TableCell>v{it.versao_atual}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(it.updated_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {hasManagementRole && (
                              <>
                                <DropdownMenuItem onClick={() => navigate(`/its/${it.id}/editar`)}>
                                  Atualizar
                                </DropdownMenuItem>
                                {it.status === 'publicada' && (
                                  <DropdownMenuItem onClick={() => navigate(`/its/${it.id}`)}>
                                    Descontinuar
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                            <DropdownMenuItem onClick={() => navigate(`/its/${it.id}`)}>
                              Ver Detalhes
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}