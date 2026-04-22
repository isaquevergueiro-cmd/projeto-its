import React, { useEffect, useState, useCallback } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useTheme } from 'next-themes';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Filter, Save, AlertCircle, X, RotateCcw, Globe, Info, FileText, Layers, Activity, Clock, Check, Navigation, XCircle, Loader2, ClipboardList, Link2, Trash2, Sparkles, ShieldAlert, ShieldCheck, AlertTriangle, TrendingUp } from 'lucide-react';
import {
  ReactFlow, Background, Controls, MiniMap, Panel, useNodesState, useEdgesState, Handle, Position,
  ReactFlowProvider, MarkerType, addEdge, Connection, Edge, BaseEdge, EdgeLabelRenderer,
  getSmoothStepPath, useReactFlow, BackgroundVariant
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type ViewType = 'setorial' | 'intersetorial' | 'todos';

// ==========================================
// 1. COMPONENTE DE NÓ CUSTOMIZADO (WOW UI)
// ==========================================
const ProcessNode = ({ id, data, selected }: any) => {
  const isExternal = data.isExternal;
  const isIntersetorial = data.intersetorial;
  const setorCor = data.setores?.cor || '#64748b';

  // Aesthetic Software Architecture Node Design
  const cardClasses = `group rounded-2xl w-[300px] h-[105px] flex flex-col relative bg-white dark:bg-blue-950 shadow-[0_5px_15px_-3px_rgba(0,0,0,0.05),0_4px_6px_-2px_rgba(0,0,0,0.025)] border border-slate-200/80 dark:border-blue-900 hover:shadow-[0_15px_30px_-5px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_15px_30px_-5px_rgba(0,0,0,0.4)] transition-shadow duration-300
    ${selected ? 'ring-2 ring-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,0.15)] dark:shadow-[0_0_0_4px_rgba(59,130,246,0.25)] z-50 border-blue-500' : ''}
    ${isExternal ? 'opacity-60 hover:opacity-100 bg-slate-50 dark:bg-blue-950/50 grayscale-[30%]' : ''} 
    ${isIntersetorial && !selected ? 'ring-1 ring-purple-100 shadow-[0_0_20px_-5px_rgba(168,85,247,0.15)] border-purple-200 dark:border-purple-900' : ''}`;

  return (
    <div className={cardClasses}>
      <Handle type="target" position={Position.Left} className="w-2.5 h-6 rounded-full bg-white border-2 border-slate-300 shadow-sm -ml-1.5 transition-colors group-hover:border-blue-400 group-hover:bg-blue-50" />
      
      {/* Top Sector Color Bar */}
      <div className="absolute top-0 inset-x-0 h-1.5 rounded-t-2xl opacity-90 transition-opacity" style={{ backgroundColor: setorCor }} />
      {/* Soft Sector Glow underneath */}
      <div className="absolute top-0 inset-x-0 h-8 rounded-t-2xl opacity-10 pointer-events-none" style={{ backgroundImage: `linear-gradient(to bottom, ${setorCor}, transparent)` }} />

      <div className="p-3.5 pt-4 flex-1 flex flex-col justify-between overflow-hidden relative z-10">
        <div>
          <div className="flex items-center justify-between mb-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 truncate pr-2 group-hover:text-slate-600 transition-colors">
              {data.setores?.nome || 'Outro Setor'}
            </span>
            {isIntersetorial && (
              <div className="bg-purple-600 text-white p-1 rounded-sm shadow-sm" title="Intersetorial">
                <Globe size={10} className="shrink-0" />
              </div>
            )}
          </div>
          <h3 className="text-slate-900 dark:text-slate-100 font-extrabold text-[14px] leading-snug line-clamp-2" title={data.nome}>
            {data.nome}
          </h3>
        </div>

        <div className="flex items-center justify-between mt-2">
          {isExternal ? (
            <span className="text-[9px] font-black tracking-widest text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md uppercase">Vizinho</span>
          ) : (
            <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-600 dark:text-blue-200 bg-slate-100/80 dark:bg-blue-900/50 px-2 py-1 rounded-md border border-slate-200 dark:border-blue-800/60 group-hover:bg-blue-50 dark:group-hover:bg-blue-800 group-hover:text-blue-700 dark:group-hover:text-white group-hover:border-blue-200 dark:group-hover:border-blue-700 transition-all">
              <FileText size={12} strokeWidth={2.5} />
              {data.its?.length || 0} IT{data.its?.length !== 1 ? 's' : ''}
            </div>
          )}

          {data.nivel_criticidade && !isExternal && (
            <div className={`flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
              data.nivel_criticidade === 'alto' ? 'bg-red-50 text-red-600 border-red-100' :
              data.nivel_criticidade === 'medio' ? 'bg-orange-50 text-orange-600 border-orange-100' : 
              'bg-emerald-50 text-emerald-600 border-emerald-100'
            }`} title={`Criticidade: ${data.nivel_criticidade}`}>
              <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                data.nivel_criticidade === 'alto' ? 'bg-red-500' :
                data.nivel_criticidade === 'medio' ? 'bg-orange-500' : 'bg-emerald-500'
              }`} />
              {data.nivel_criticidade}
            </div>
          )}
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="w-2.5 h-6 rounded-full bg-white border-2 border-slate-300 shadow-sm -mr-1.5 transition-colors group-hover:border-blue-400 group-hover:bg-blue-50" />
    </div>
  );
};

// ==========================================
// 1.5 COMPONENTES DE ARESTA CUSTOMIZADOS
// ==========================================
// Aresta normal (Sólida) com botão de remover para Masters
const DeletableEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data }: any) => {
  const { setEdges } = useReactFlow();
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const [isHovered, setIsHovered] = useState(false);

  return (
    <g onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} className="cursor-pointer transition-all">
      {/* Área invísivel grande para facilitar o hover (estilo n8n) */}
      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={24} className="react-flow__edge-interaction" />
      
      {/* Linha visível que reage ao hover */}
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={{ ...style, stroke: isHovered ? '#ef4444' : style.stroke, strokeWidth: isHovered ? 2.5 : style.strokeWidth }} />
      
      {/* Botão de deletar que só aparece no hover */}
      {data?.canDelete && isHovered && (
        <EdgeLabelRenderer>
          <div style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, pointerEvents: 'all' }} className="nodrag nopan animate-in fade-in zoom-in duration-200">
            <button
              className="w-7 h-7 bg-white hover:bg-red-500 text-red-500 hover:text-white rounded-full flex items-center justify-center shadow-lg ring-1 ring-slate-200 hover:ring-red-400 transition-all cursor-pointer z-50 hover:scale-110"
              onClick={(event) => {
                event.stopPropagation();
                setIsHovered(false);
                if (data.onDeleteRequest) {
                  data.onDeleteRequest(id); // Para quem não é master, gera solicitação de delete
                } else {
                  setEdges((edges) => edges.filter((e) => e.id !== id));
                  if (data.onDelete) data.onDelete();
                }
              }} title="Remover conexão">
               <Trash2 size={14} />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
};

// Aresta Pendente (Tracejada + Tag Flutuante)
const PendingEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data }: any) => {
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const isAdd = data.tipo_acao === 'adicionar';
  const color = isAdd ? '#10b981' : '#ef4444'; // Verde para Adição, Vermelho para Remoção

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={{ ...style, stroke: color, strokeWidth: 2, strokeDasharray: '6,6' }} className="animate-flow" />
      <EdgeLabelRenderer>
        <div style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, pointerEvents: 'all' }} className="nodrag nopan">
          <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white shadow-md flex items-center gap-1 ${isAdd ? 'bg-emerald-500' : 'bg-red-500'}`}>
            <Clock size={10} className="animate-pulse" /> {isAdd ? 'Aprovação Adição' : 'Aprovação Remoção'}
          </div>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};

const nodeTypes = { processo: ProcessNode };
const edgeTypes = { deletable: DeletableEdge, pending: PendingEdge };

// ==========================================
// 2. MOTOR DE LAYOUT (DAGRE HORIZONTAL)
// ==========================================
const getLayoutedElements = (nodes: any[], edges: any[], direction = 'LR') => {
  if (nodes.length === 0) return { nodes: [], edges: [] };
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: direction, nodesep: 50, ranksep: 300 });

  nodes.forEach((node) => { dagreGraph.setNode(node.id, { width: 290, height: 96 }); });
  edges.forEach((edge) => { dagreGraph.setEdge(edge.source, edge.target); });

  dagre.layout(dagreGraph);

  return {
    nodes: nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      return {
        ...node,
        targetPosition: Position.Left,
        sourcePosition: Position.Right,
        position: { x: nodeWithPosition.x - 290 / 2, y: nodeWithPosition.y - 96 / 2 }
      };
    }),
    edges
  };
};

// ==========================================
// 3. COMPONENTE PRINCIPAL DO FLUXO
// ==========================================
const FlowContent = () => {
  const { theme, resolvedTheme } = useTheme();
  const isDark = theme === 'dark' || resolvedTheme === 'dark' || document.documentElement.classList.contains('dark');
  const navigate = useNavigate();
  const { toast } = useToast();
  const [viewType, setViewType] = useState<ViewType>('todos');
  const [sectors, setSectors] = useState<any[]>([]);
  const [selectedSectors, setSelectedSectors] = useState<string[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Novos estados para Atividades e Modal de IT
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [itModalOpen, setItModalOpen] = useState(false);
  const [eligibleIts, setEligibleIts] = useState<any[]>([]);
  const [selectedIts, setSelectedIts] = useState<string[]>([]);
  
  const [isLegendOpen, setIsLegendOpen] = useState(true);

  // IA — Análise de Fluxo
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [isAnalysingFlow, setIsAnalysingFlow] = useState(false);
  const [aiAnalise, setAiAnalise] = useState<any | null>(null);

  // Função para registrar logs no diagrama
  const registrarLog = async (tipo: string, descricao: string, dados: any = {}) => {
    try {
      await (supabase as any).from('log_diagrama').insert([
        { tipo, descricao, usuario_id: userId, dados }
      ]);
    } catch(e) { console.error('Erro ao gerar log', e); }
  };

  const handleAnalyseFlow = async (processoId?: string) => {
    setIsAnalysingFlow(true);
    setAiDrawerOpen(true);
    setAiAnalise(null);
    try {
      const { data, error } = await supabase.functions.invoke('graph-analyze', {
        body: processoId ? { processo_id: processoId } : { analise_global: true },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      setAiAnalise(data);
    } catch (e: any) {
      toast({ title: 'Erro na Análise IA', description: e.message, variant: 'destructive' });
      setAiDrawerOpen(false);
    } finally {
      setIsAnalysingFlow(false);
    }
  };

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  
  const [originalEdgesDb, setOriginalEdgesDb] = useState<any[]>([]);
  const [solicitacoesDb, setSolicitacoesDb] = useState<any[]>([]);
  
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedProcess, setSelectedProcess] = useState<any | null>(null);
  const [approvalDrawerOpen, setApprovalDrawerOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [motivos, setMotivos] = useState<Record<string, string>>({});

  // Define se o usuário tem privilégios de Master/Admin que aplicam conexões na hora
  const isMaster = ['admin', 'auditor_master', 'controle_qualidade'].includes(userRole || '');

  useEffect(() => {
    const initData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: roleData } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
        const role = roleData?.role || 'colaborador';
        setUserRole(role);

        // Carregar setores para todos os usuários (usado no filtro)
        const { data } = await supabase.from('setores').select('id, nome, cor').order('nome');
        setSectors(data || []);
      }
    };
    initData();
  }, []);

  const toggleSectorFilter = (sectorId: string) => {
    setSelectedSectors(prev =>
      prev.includes(sectorId)
        ? prev.filter(id => id !== sectorId)
        : [...prev, sectorId]
    );
  };

  const fetchDiagram = async () => {
    setLoading(true);
    setError(null);
    setHasPendingChanges(false);
    setSelectedProcess(null);
    console.log('[FlowDiagram] fetchDiagram iniciado. viewType:', viewType, 'selectedSectors:', selectedSectors, 'userRole:', userRole);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      console.log('[FlowDiagram] Session:', session ? 'OK' : 'NULL', 'token:', session?.access_token?.substring(0, 20) + '...');
      if (!session?.access_token) throw new Error('Sessão expirada. Faça login novamente.');

      console.log('[FlowDiagram] Invocando get-flow-data...');
      const { data, error: invokeError } = await supabase.functions.invoke('get-flow-data', {
        body: { viewType, selectedSectors },
      });

      console.log('[FlowDiagram] Resposta da Edge Function:', { data, invokeError });
      console.log('[FlowDiagram] Tipo do data:', typeof data);
      console.log('[FlowDiagram] data é string?', typeof data === 'string');
      
      // Se data vier como string (blob response), parsear
      let parsedData = data;
      if (typeof data === 'string') {
        try {
          parsedData = JSON.parse(data);
          console.log('[FlowDiagram] Data parseado de string:', parsedData);
        } catch(e) {
          console.error('[FlowDiagram] Falha ao parsear data string:', e);
        }
      }

      if (invokeError || parsedData?.error) {
        console.error('[FlowDiagram] Erro detectado:', invokeError, parsedData?.error);
        throw new Error(parsedData?.error || invokeError?.message || 'Falha ao processar dados.');
      }

      const arrayProcessos = Array.isArray(parsedData?.processos) ? parsedData.processos : [];
      const arrayConexoes = Array.isArray(parsedData?.conexoes) ? parsedData.conexoes : [];
      const arraySolicitacoes = Array.isArray(parsedData?.solicitacoes) ? parsedData.solicitacoes : [];

      console.log('[FlowDiagram] Processos:', arrayProcessos.length, arrayProcessos);
      console.log('[FlowDiagram] Conexões:', arrayConexoes.length, arrayConexoes);
      console.log('[FlowDiagram] Solicitações:', arraySolicitacoes.length);

      const initialNodes = arrayProcessos.map((proc: any) => ({
        id: String(proc.id),
        type: 'processo',
        data: { ...proc, its: proc.instrucoes_trabalho || [] },
        position: { x: 0, y: 0 },
      }));

      // Conexões originais ativas
      const activeEdges = arrayConexoes.map((conn: any) => ({
        id: `orig-${conn.origem_id}-${conn.destino_id}`,
        source: String(conn.origem_id),
        target: String(conn.destino_id),
        type: 'deletable',
        animated: false,
        style: { stroke: '#94a3b8', strokeWidth: 1.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
        data: {
          isDbOriginal: true,
          canDelete: true,
          onDeleteRequest: (edgeId: string) => handleDeleteRequest(String(conn.origem_id), String(conn.destino_id), edgeId),
          onDelete: () => setHasPendingChanges(true)
        }
      }));

      // Conexões pendentes (das solicitações)
      const pendingEdges = arraySolicitacoes.map((sol: any) => ({
        id: `pend-${sol.origem_id}-${sol.destino_id}-${sol.tipo_acao}`,
        source: String(sol.origem_id),
        target: String(sol.destino_id),
        type: 'pending',
        animated: true,
        data: { ...sol }
      }));

      // Para não duplicar arestas perfeitamente sobrepostas, ocultamos a original se houver solicitação de remoção
      const removals = arraySolicitacoes.filter(s => s.tipo_acao === 'remover').map(s => `${s.origem_id}-${s.destino_id}`);
      const filteredActiveEdges = activeEdges.filter((e: any) => !removals.includes(`${e.source}-${e.target}`));

      const allEdges = [...filteredActiveEdges, ...pendingEdges];

      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(initialNodes, allEdges);
      console.log('[FlowDiagram] Nodes layoutados:', layoutedNodes.length, 'Edges layoutadas:', layoutedEdges.length);
      
      let solicitacoesFinal = arraySolicitacoes;
      try {
        if (solicitacoesFinal.length > 0) {
          const uids = [...new Set(solicitacoesFinal.map((s:any) => s.solicitante_id).filter(Boolean))] as string[];
          if (uids.length > 0) {
            const { data: profs } = await supabase.from('profiles').select('user_id, full_name').in('user_id', uids);
            const dict = new Map(profs?.map((p:any) => [p.user_id, p.full_name]) || []);
            solicitacoesFinal = solicitacoesFinal.map((s:any) => ({
              ...s,
              solicitante_nome: dict.get(s.solicitante_id) || s.solicitante_nome || 'Sistema'
            }));
          }
        }
      } catch (e) {
        console.warn('Erro ao buscar nomes das solicitações:', e);
      }

      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      setOriginalEdgesDb(arrayConexoes);
      setSolicitacoesDb(solicitacoesFinal);

    } catch (err: any) {
      console.error('[FlowDiagram] CATCH Error:', err);
      setError(err.message);
      setNodes([]); setEdges([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (userRole) fetchDiagram(); }, [viewType, selectedSectors, userRole]);

  // ==========================================
  // FUNÇÕES DE ITS E LOGS
  // ==========================================
  const fetchLogs = async () => {
    try {
      const { data, error } = await (supabase as any)
        .from('log_diagrama')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      
      const logsMapped = data || [];
      const uids = [...new Set(logsMapped.map((l:any) => l.usuario_id).filter(Boolean))] as string[];
      if (uids.length > 0) {
        const { data: profs } = await supabase.from('profiles').select('user_id, full_name').in('user_id', uids);
        const dict = new Map(profs?.map((p:any) => [p.user_id, p.full_name]) || []);
        logsMapped.forEach((l:any) => { l.usuario_nome = dict.get(l.usuario_id) || 'Sistema' });
      }
      
      setLogs(logsMapped);
      setLogDrawerOpen(true);
    } catch (err: any) {
      if (err.message?.includes('log_diagrama')) {
        toast({ title: 'Tabela de logs não encontrada', description: 'Execute o script create_log_diagrama.sql no Supabase primeiro.', variant: 'destructive' });
      } else {
        toast({ title: 'Erro ao buscar Logs', description: err.message, variant: 'destructive' });
      }
    }
  };

  const openItModal = async () => {
    if (!selectedProcess) return;
    try {
      const pId = selectedProcess.id;
      const sId = selectedProcess.setor_id;
      
      // Busca ITs do mesmo setor + ITs intersetoriais com vínculo
      // Na vida real a query intersetorial requer join com it_setores_afetados, aqui simplificamos a lógica para a regra pedida
      const { data, error } = await supabase
        .from('instrucoes_trabalho')
        .select('*')
        .or(`setor_responsavel_id.eq.${sId},intersetorial.eq.true`)
        .not('status', 'eq', 'descontinuada')
        .order('titulo');
        
      if (error) throw error;
      
      // Filtro em memória pra garantir
      const filtered = data.filter(it => 
        it.setor_responsavel_id === sId || 
        it.setor_afetado_id === sId || 
        it.intersetorial // simplificação iterativa
      );
      
      setEligibleIts(filtered || []);
      setSelectedIts(selectedProcess.its?.map((it:any) => it.id) || []);
      setItModalOpen(true);
    } catch (err: any) {
      toast({ title: 'Erro ao carregar ITs', description: err.message, variant: 'destructive' });
    }
  };

  const saveSelectedIts = async () => {
    if (!selectedProcess) return;
    setIsSaving(true);
    try {
      const pId = selectedProcess.id;
      const previouslyAssociated = selectedProcess.its?.map((it:any) => it.id) || [];
      
      // ITs marcadas que não estavam vinculadas
      const toLink = selectedIts.filter(itId => !previouslyAssociated.includes(itId));
      // ITs desmarcadas que estavam vinculadas
      const toUnlink = previouslyAssociated.filter((itId: string) => !selectedIts.includes(itId));
      
      if(toLink.length > 0) {
        await supabase.from('instrucoes_trabalho').update({ processo_id: pId }).in('id', toLink);
        toLink.forEach(itId => registrarLog('it_vinculada', `IT vinculada ao processo ${selectedProcess.nome}`, { processo_id: pId, it_id: itId }));
      }
      
      if(toUnlink.length > 0) {
        await supabase.from('instrucoes_trabalho').update({ processo_id: null }).in('id', toUnlink);
        toUnlink.forEach(itId => registrarLog('it_desvinculada', `IT desvinculada do processo ${selectedProcess.nome}`, { processo_id: pId, it_id: itId }));
      }
      
      toast({ title: 'ITs atualizadas!', description: 'Os vínculos foram salvos no processo.' });
      setItModalOpen(false);
      fetchDiagram(); // refresh para mostrar nova IT associada no diagrama
    } catch (error: any) {
      toast({ title: 'Erro ao vincular ITs', description: error.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };
  
  const handleUnassignIT = async (itId: string) => {
    if (!selectedProcess) return;
    try {
      await supabase.from('instrucoes_trabalho').update({ processo_id: null }).eq('id', itId);
      registrarLog('it_desvinculada', `IT desvinculada do processo ${selectedProcess.nome}`, { processo_id: selectedProcess.id, it_id: itId });
      toast({ title: 'IT Removida' });
      fetchDiagram();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
  };

  // ==========================================
  // HANDLERS DE INTERAÇÃO NO MAPA
  // ==========================================
  
  // Ao conectar dois nós arrastando a bolinha
  const onConnect = useCallback((params: Connection) => {
    // Verificar se já existe (pra n duplicar visualmente)
    const exists = edges.find(e => e.source === params.source && e.target === params.target);
    if(exists) return;

    const newEdge: Edge = {
      ...params,
      id: `new-${params.source}-${params.target}`,
      type: 'deletable', // Na tela do usuario fica deletavel até salvar
      animated: true,
      style: { stroke: isMaster ? '#10b981' : '#f59e0b', strokeWidth: 2, strokeDasharray: '5,5' },
      markerEnd: { type: MarkerType.ArrowClosed, color: isMaster ? '#10b981' : '#f59e0b' },
      data: {
        canDelete: true,
        onDelete: () => setHasPendingChanges(true) // se master ou local, deleta normal
      }
    };
    setEdges((eds) => addEdge(newEdge, eds));
    setHasPendingChanges(true);
  }, [edges, setEdges, isMaster]);

  // Handler para Usuários COMUNS clicarem no 'X' da aresta Original
  const handleDeleteRequest = (source: string, target: string, edgeId: string) => {
    if (isMaster) {
      setEdges(eds => eds.filter(e => e.id !== edgeId));
      setHasPendingChanges(true);
      return;
    }
    
    // Substituir a aresta original por uma pendente de remoção na view
    setEdges(eds => {
      const filtered = eds.filter(e => e.id !== edgeId);
      return [...filtered, {
        id: `pend-temp-${source}-${target}-remover`,
        source, target, type: 'pending', animated: true, data: { tipo_acao: 'remover' }
      }];
    });
    setHasPendingChanges(true);
  };

  const onNodeClick = useCallback((_, node) => {
    if (node.data.isExternal) {
      toast({ title: 'Processo Vizinho Externo', description: 'Este processo pertence a outro setor que não está no filtro atual.' });
      return;
    }
    setSelectedProcess(node.data);
  }, [toast]);

  // ==========================================
  // SALVAMENTO NO BANCO
  // ==========================================
  const handleSaveFlowChanges = async () => {
    setIsSaving(true);
    try {
      // Comparar estado atual `edges` com o banco `originalEdgesDb` e `solicitacoesDb`
      const currentPairs = edges.map(e => ({ id: e.id, source: e.source, target: e.target, type: e.type, data: e.data }));
      const originalPairs = originalEdgesDb.map(e => `${e.origem_id}-${e.destino_id}`);
      
      const newAdditions = currentPairs.filter(e => e.type !== 'pending' && !originalPairs.includes(`${e.source}-${e.target}`));
      // As solicitações novas de remoção do Colaborador recebem um ID pend-temp-... pelo react-flow antes de serem salvas.
      const newRemovals = currentPairs.filter(e => e.type === 'pending' && e.data?.tipo_acao === 'remover' && String(e.id).startsWith('pend-temp-'));
      const newlyMissing = originalEdgesDb.filter(orig => !currentPairs.find(e => e.source === String(orig.origem_id) && e.target === String(orig.destino_id)));
      
      let additionsToInsert = [...newAdditions];
      let removalsToApply = isMaster ? newlyMissing : newRemovals; // se master, a aresta sumiu de vez

      const getNodeName = (id: string) => nodes.find((n:any) => String(n.id) === String(id))?.data?.nome || 'Desconhecido';

      if (isMaster) {
        // Master: Aplica direto as deleções e adições
        for (const del of removalsToApply) {
          const oName = getNodeName(del.origem_id || del.source);
          const dName = getNodeName(del.destino_id || del.target);
          await (supabase as any).from('processo_conexoes').delete().eq('origem_id', del.origem_id || del.source).eq('destino_id', del.destino_id || del.target);
          registrarLog('conexao_removida', `Excluiu a conexão de "${oName}" para "${dName}"`, { origem_id: del.origem_id || del.source, destino_id: del.destino_id || del.target });
        }
        if (additionsToInsert.length > 0) {
          const toInsert = additionsToInsert.map(e => ({ origem_id: e.source, destino_id: e.target }));
          const { error: insError } = await (supabase as any).from('processo_conexoes').upsert(toInsert, { onConflict: 'origem_id, destino_id' });
          if(insError) throw insError;
          for (const add of additionsToInsert) {
            const oName = getNodeName(add.source);
            const dName = getNodeName(add.target);
            registrarLog('conexao_criada', `Criou a conexão de "${oName}" para "${dName}"`, { origem_id: add.source, destino_id: add.target });
          }
        }
        toast({ title: 'Arquitetura Atualizada!', description: 'As conexões foram salvas com sucesso no banco de dados.' });

      } else {
        // Usuário Comum: Gera registros de solicitação_conexao
        const solicitacoesToInsert = [];
        
        // Determinar o nivel mínimo de aprovação com base na criticidade (Aqui sempre pendente_auditor para facilitar na view principal)
        const getStatus = () => 'pendente_auditor'; 
        
        for (const add of additionsToInsert) {
          solicitacoesToInsert.push({ origem_id: add.source, destino_id: add.target, tipo_acao: 'adicionar', solicitante_id: userId, status: getStatus() });
        }
        for (const rem of newRemovals) {
           solicitacoesToInsert.push({ origem_id: rem.source, destino_id: rem.target, tipo_acao: 'remover', solicitante_id: userId, status: getStatus() });
        }
        
        if (solicitacoesToInsert.length > 0) {
           const { error: solError } = await (supabase as any).from('solicitacoes_conexao').insert(solicitacoesToInsert as any);
           if (solError) throw solError;
           for (const sol of solicitacoesToInsert) {
             const oName = getNodeName(sol.origem_id);
             const dName = getNodeName(sol.destino_id);
             registrarLog(sol.tipo_acao === 'adicionar' ? 'solicitacao_adicao' : 'solicitacao_remocao', `Solicitou a ${sol.tipo_acao === 'adicionar' ? 'adição' : 'remoção'} da conexão de "${oName}" para "${dName}"`, { origem_id: sol.origem_id, destino_id: sol.destino_id });
           }
           toast({ title: 'Solicitações Enviadas!', description: 'Suas alterações foram enviadas para avaliação da Auditoria/Qualidade.' });
        } else {
           toast({ title: 'Nenhuma alteração', description: 'Não há novas modificações de fluxo para solicitar.' });
        }
      }

      setHasPendingChanges(false);
      fetchDiagram();
    } catch (error: any) {
      toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // APROVAÇÃO E RECUSA PELO MASTER
  // ==========================================
  const handleApproveAction = async (solic: any, action: 'aprovada' | 'recusada') => {
    const motivoTexto = motivos[solic.id] || '';
    if (action === 'recusada' && !motivoTexto.trim()) {
      toast({ title: 'Atenção', description: 'Por favor, insira o motivo da recusa antes de negar a solicitação.', variant: 'destructive' });
      return;
    }

    try {
      // 1. Atualizar a solicitação
      await (supabase as any).from('solicitacoes_conexao').update({ status: action, respondido_por: userId, motivo: motivoTexto }).eq('id', solic.id);

      const getNodeName = (id: string) => nodes.find((n:any) => String(n.id) === String(id))?.data?.nome || 'Desconhecido';
      const oName = getNodeName(solic.origem_id);
      const dName = getNodeName(solic.destino_id);

      // 2. Se for aprovada, aplica no banco original
      if (action === 'aprovada') {
        if (solic.tipo_acao === 'adicionar') {
          await (supabase as any).from('processo_conexoes').insert({ origem_id: solic.origem_id, destino_id: solic.destino_id });
        } else if (solic.tipo_acao === 'remover') {
          await (supabase as any).from('processo_conexoes').delete().eq('origem_id', solic.origem_id).eq('destino_id', solic.destino_id);
        }
      }
      
      const sulfixoMotivo = motivoTexto ? ` (Motivo: ${motivoTexto})` : '';
      registrarLog(action === 'aprovada' ? 'conexao_aprovada' : 'conexao_recusada', `${action === 'aprovada' ? 'Aprovou' : 'Recusou'} a ${solic.tipo_acao === 'adicionar' ? 'adição' : 'remoção'} da conexão de "${oName}" para "${dName}"${sulfixoMotivo}`, { solicitacao_id: solic.id, origem_id: solic.origem_id, destino_id: solic.destino_id, motivo: motivoTexto });
      toast({ title: `Solicitação ${action === 'aprovada' ? 'Aprovada' : 'Recusada'}!`, style: action === 'aprovada' ? { backgroundColor: '#10b981', color: 'white' } : { backgroundColor: '#ef4444', color: 'white' } });
      fetchDiagram();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
  };


  return (
    <div className="p-4 md:p-6 w-full max-w-[1700px] mx-auto flex flex-col font-sans overflow-hidden bg-slate-50 dark:bg-black dark:text-white" style={{ height: '100vh' }}>
      <style>{`
        @keyframes flowpulse { 0% { stroke-dashoffset: 12; } 100% { stroke-dashoffset: 0; } }
        .animate-flow path { animation: flowpulse 0.8s linear infinite; }
      `}</style>
      
      {/* HEADER BAR DE DESIGN PREMIUM */}
      <div className="backdrop-blur-xl p-5 rounded-2xl shadow-[0_4px_25px_-5px_rgba(0,0,0,0.05)] border mb-5 z-20 shrink-0 flex items-center justify-between bg-white/80 dark:bg-black/60 border-slate-200/60 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" className="rounded-full border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0" onClick={() => navigate('/')}>
            <ArrowLeft size={18} className="text-slate-600 dark:text-slate-300" />
          </Button>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
              Arquitetura de Processos e ITs
              {isMaster && <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">Modo Admin / Master</Badge>}
              {!isMaster && <Badge variant="outline" className="bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800">Modo Colaborador</Badge>}
            </h2>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Arraste os nós, defina dependências estruturais ou sugira interações entre as áreas.
            </p>
          </div>
        </div>

        <div className="flex gap-3 items-center">
          {/* TABS VIEW */}
          <Tabs value={viewType} onValueChange={(v) => setViewType(v as ViewType)} className="w-[320px]">
            <TabsList className="grid w-full grid-cols-3 bg-slate-100/80 dark:bg-slate-900 p-1 border dark:border-slate-800">
              <TabsTrigger value="setorial" className="text-xs font-bold font-sans data-[state=active]:bg-white dark:data-[state=active]:bg-blue-950 data-[state=active]:text-blue-600 dark:data-[state=active]:text-blue-400 data-[state=active]:shadow-sm">Setorial</TabsTrigger>
              <TabsTrigger value="intersetorial" className="text-xs font-bold font-sans data-[state=active]:bg-white dark:data-[state=active]:bg-blue-950 data-[state=active]:text-purple-600 dark:data-[state=active]:text-purple-400 data-[state=active]:shadow-sm">Intersetoriais</TabsTrigger>
              <TabsTrigger value="todos" className="text-xs font-bold font-sans data-[state=active]:bg-slate-800 dark:data-[state=active]:bg-blue-950 data-[state=active]:text-white dark:data-[state=active]:text-blue-400 data-[state=active]:shadow-sm">Completo</TabsTrigger>
            </TabsList>
          </Tabs>

          {/* FILTRO POR SETORES */}
          <div className="relative">
            <Button
              variant={selectedSectors.length > 0 ? 'default' : 'outline'}
              className={`font-bold gap-2 ${selectedSectors.length > 0 ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
              onClick={() => setFilterOpen(!filterOpen)}
            >
              <Filter size={16} />
              Setores
              {selectedSectors.length > 0 && (
                <span className="bg-white/20 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                  {selectedSectors.length}
                </span>
              )}
            </Button>

            {/* DROPDOWN DE SETORES */}
            {filterOpen && (
              <div className="absolute top-full right-0 mt-2 w-72 bg-white dark:bg-black rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 animate-in fade-in slide-in-from-top-2 overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                  <span className="text-xs font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider">Filtrar por Setor</span>
                  {selectedSectors.length > 0 && (
                    <button
                      onClick={() => setSelectedSectors([])}
                      className="text-[10px] font-bold text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-0.5 rounded-full transition-colors"
                    >
                      Limpar tudo
                    </button>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto p-2 space-y-0.5">
                  {sectors.map((setor: any) => {
                    const isSelected = selectedSectors.includes(setor.id);
                    return (
                      <button
                        key={setor.id}
                        onClick={() => toggleSectorFilter(setor.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 ring-1 ring-blue-200 dark:ring-blue-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                          isSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
                        }`}>
                          {isSelected && <Check size={10} className="text-white" />}
                        </div>
                        <div
                          className="w-3 h-3 rounded-full shrink-0 ring-1 ring-black/5"
                          style={{ backgroundColor: setor.cor || '#94a3b8' }}
                        />
                        <span className="text-sm font-semibold truncate">{setor.nome}</span>
                      </button>
                    );
                  })}
                  {sectors.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-4">Nenhum setor encontrado</p>
                  )}
                </div>
                <div className="p-2 border-t border-slate-100">
                  <Button
                    className="w-full h-8 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg"
                    onClick={() => setFilterOpen(false)}
                  >
                    Aplicar Filtro
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* BOTÃO DE HISTÓRICO */}
          <Button variant="outline" className="font-bold gap-2" onClick={fetchLogs}>
            <ClipboardList size={16} className="text-slate-500" />
            Histórico
          </Button>

          {/* BOTÃO ANALISAR COM IA */}
          <Button
            variant="outline"
            className="font-bold gap-2 border-violet-300 text-violet-700 hover:bg-violet-50 hover:border-violet-400 dark:border-violet-700 dark:text-violet-400 dark:hover:bg-violet-900/30"
            onClick={() => handleAnalyseFlow()}
            disabled={isAnalysingFlow}
          >
            {isAnalysingFlow ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Analisar com I.A.
          </Button>

          {/* BOTÃO DE APROVAÇÕES P/ MASTERS */}
          {isMaster && (
            <Button variant={solicitacoesDb.length > 0 ? 'default' : 'outline'} className={`font-bold relative ${solicitacoesDb.length > 0 ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' : ''}`} onClick={() => setApprovalDrawerOpen(true)}>
              {solicitacoesDb.length > 0 ? <Activity className="mr-2 h-4 w-4 animate-bounce" /> : <Layers className="mr-2 h-4 w-4 text-slate-500"/>}
              Painel de Aprovações
              {solicitacoesDb.length > 0 && <span className="absolute -top-2 -right-2 bg-red-500 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center font-black animate-pulse shadow-md border-2 border-white">{solicitacoesDb.length}</span>}
            </Button>
          )}
        </div>
      </div>

      {/* BADGES DOS FILTROS ATIVOS */}
      {selectedSectors.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center px-1 mb-3 shrink-0">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1 flex items-center gap-1.5">
            <Filter size={12} /> Filtros:
          </span>
          {selectedSectors.map(sId => {
            const setor = sectors.find((s: any) => s.id === sId);
            return setor ? (
              <span
                key={sId}
                className="inline-flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1 rounded-full shadow-sm hover:shadow transition-shadow"
              >
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: setor.cor || '#94a3b8' }} />
                {setor.nome}
                <button onClick={() => toggleSectorFilter(sId)} className="text-slate-400 hover:text-red-500 transition-colors ml-0.5">
                  <X size={12} />
                </button>
              </span>
            ) : null;
          })}
          <button
            onClick={() => setSelectedSectors([])}
            className="text-[10px] font-bold text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-1 rounded-full transition-colors"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {/* ÁREA DO DIAGRAMA REACT FLOW */}
      <div 
        className="flex-1 rounded-3xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.06)] ring-1 overflow-hidden relative bg-white dark:bg-black ring-slate-200/50 dark:border-slate-800 dark:ring-slate-800/50 border dark:border"
        style={{ minHeight: 0 }}
      >
        {loading && (
          <div className="absolute inset-0 z-50 flex flex-col gap-4 justify-center items-center bg-white/70 backdrop-blur-sm">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-blue-600 shadow-md"></div>
            <p className="text-slate-500 font-bold uppercase tracking-widest text-xs animate-pulse">Desenhando Arquitetura...</p>
          </div>
        )}

        {error && !loading ? (
          <div className="absolute inset-0 z-10 flex justify-center items-center p-4">
            <div className="bg-red-50 border border-red-200 p-8 rounded-2xl max-w-lg text-center shadow-2xl">
              <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4 animate-bounce" />
              <p className="text-red-900 font-black text-xl mb-2">Erro de Engine</p>
              <p className="text-red-600 text-sm">{error}</p>
              <Button onClick={fetchDiagram} className="mt-6 bg-red-600 hover:bg-red-700">Tentar Novamente</Button>
            </div>
          </div>
        ) : (
          <ReactFlow
            colorMode={isDark ? 'dark' : 'light'}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onEdgesDelete={isMaster ? () => setHasPendingChanges(true) : undefined} 
            onNodeClick={onNodeClick}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            attributionPosition="bottom-right"
            minZoom={0.1}
            maxZoom={1.5}
            className="bg-slate-50 dark:bg-black"
          >
            <Background color={isDark ? "#1e293b" : "#94a3b8"} gap={24} size={2} variant={BackgroundVariant.Dots} />
            <Controls className="bg-white/80 backdrop-blur-md shadow-xl border-slate-200 rounded-xl fill-slate-600 p-1 space-y-2 mb-4 ml-4" showInteractive={false} />

            {/* PAINEL INFORMATIVO FLUTUANTE (ONBOARDING UI) - COLLAPSIBLE */}
            <Panel position="bottom-left" className="mb-6 ml-20">
              {isLegendOpen ? (
                <div className="backdrop-blur-xl border p-5 rounded-2xl shadow-2xl w-80 relative animate-in fade-in zoom-in-95 duration-200 bg-white/95 dark:bg-black/90 border-slate-200/50 dark:border-slate-800">
                  <button onClick={() => setIsLegendOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full p-1 transition-colors">
                    <X size={14} />
                  </button>
                  <h4 className="text-sm font-black uppercase tracking-tight mb-4 flex items-center gap-2 text-slate-800 dark:text-white">
                    <Navigation size={16} className="text-blue-500" /> Legenda Visual
                  </h4>
                  <div className="space-y-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-3"><div className={`w-5 h-5 border rounded-md shadow-inner ${isDark ? 'bg-blue-950 border-purple-800' : 'bg-white border-purple-300'}`}></div> Processo Intersetorial</div>
                    <div className="flex items-center gap-3"><div className={`w-5 h-5 border opacity-60 rounded-md ${isDark ? 'bg-blue-950/50 border-slate-800' : 'bg-slate-100 border-slate-200'}`}></div> Vizinho Externo ao filtro</div>
                    <div className="flex items-center gap-3"><div className="w-6 border-t-[3px] border-slate-400"></div> Dependência Concluída</div>
                    <div className="flex items-center gap-3"><div className="w-6 border-t-[3px] border-emerald-500 border-dashed animate-pulse"></div> Adição Pendente</div>
                    <div className="flex items-center gap-3"><div className="w-6 border-t-[3px] border-red-500 border-dashed animate-pulse"></div> Remoção Pendente</div>
                  </div>
                </div>
              ) : (
                <button 
                  onClick={() => setIsLegendOpen(true)}
                  className="w-12 h-12 bg-white/95 backdrop-blur-xl border border-slate-200/50 rounded-full shadow-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all hover:scale-105 group animate-in fade-in zoom-in-95 duration-200"
                  title="Abrir Legenda Visual"
                >
                  <AlertCircle size={22} className="group-hover:animate-pulse" />
                </button>
              )}
            </Panel>
          </ReactFlow>
        )}

        {/* ALERTA DE BARRA DE EDIÇÃO FLUTUANTE (DYNAMIC) */}
        {hasPendingChanges && (
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-slate-900/95 backdrop-blur-xl text-white px-6 py-4 rounded-full shadow-[0_20px_40px_-10px_rgba(0,0,0,0.5)] flex items-center gap-6 animate-in slide-in-from-bottom-8 z-50 border border-slate-700/50 ring-4 ring-slate-900/10">
            <span className="text-sm font-black tracking-tight flex items-center gap-2">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse mr-1"></div> 
              Mapa Alterado
            </span>
            <div className="flex gap-2 border-l border-slate-700 pl-6">
              <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-slate-800 rounded-full px-5 font-bold tracking-wide" onClick={fetchDiagram} disabled={isSaving}>
                Descartar
              </Button>
              <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 border-none shadow-[0_0_15px_rgba(79,70,229,0.5)] rounded-full px-6 text-white font-black tracking-wide" onClick={handleSaveFlowChanges} disabled={isSaving}>
                {isSaving ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Save className="mr-2 h-4 w-4" />}
                {isMaster ? 'Gravar' : 'Solicitar Avaliação'}
              </Button>
            </div>
          </div>
        )}

        {/* DRAWER LATERAL DIREITO - PROPRIEDADES DO NÓ */}
        {selectedProcess && (
          <div className="absolute top-0 right-0 w-[420px] h-full bg-white/95 backdrop-blur-3xl shadow-[-20px_0_40px_rgba(0,0,0,0.05)] border-l border-slate-200/50 z-40 transform transition-transform animate-in slide-in-from-right-16 flex flex-col">
            <div className="p-6 border-b border-slate-200/50 flex justify-between items-start">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 block" style={{ color: selectedProcess.setores?.cor }}>
                  {selectedProcess.setores?.nome || 'Geral'}
                </span>
                <h3 className="text-2xl font-black text-slate-800 leading-tight tracking-tight drop-shadow-sm">{selectedProcess.nome}</h3>
              </div>
              <button onClick={() => setSelectedProcess(null)} className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-full transition-all hover:rotate-90">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-600 shadow-sm">{selectedProcess.intersetorial ? '🌍 Intersetorial' : '🏢 Setorial'}</Badge>
                <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-600 shadow-sm font-bold">Criticidade: {selectedProcess.nivel_criticidade?.toUpperCase() || 'N/A'}</Badge>
              </div>

              {/* RESUMO DO PROCESSO */}
              {selectedProcess.descricao && (
                <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/50 border border-blue-100 p-4 rounded-xl">
                  <h4 className="text-xs font-black text-blue-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <Info size={14} /> Resumo do Processo
                  </h4>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedProcess.descricao}</p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <FileText size={16} className="text-blue-500" /> ITs Alocadas ({selectedProcess.its?.length || 0})
                  </h4>
                  <Button variant="outline" size="sm" className="h-7 text-[11px] font-bold gap-1.5 border-blue-200 text-blue-600 hover:bg-blue-50" onClick={openItModal}>
                    <Link2 size={12} /> Vincular IT
                  </Button>
                </div>

                {selectedProcess.its && selectedProcess.its.length > 0 ? (
                  <div className="space-y-3">
                    {selectedProcess.its.map((it: any) => (
                      <div key={it.id} className="bg-white border border-slate-200 p-4 rounded-xl hover:border-blue-300 hover:shadow-lg transition-all group hover:-translate-y-1 flex justify-between items-start">
                        <Link to={`/its/${it.id}`} className="flex-1">
                          <div className="flex justify-between items-start mb-1">
                            <p className="text-[10px] font-bold text-slate-400 font-mono bg-slate-100 px-2 py-0.5 rounded-sm">{it.codigo || 'S/N'}</p>
                          </div>
                          <p className="text-sm font-bold text-slate-700 group-hover:text-blue-600 line-clamp-2 leading-relaxed">{it.titulo}</p>
                        </Link>
                        <button onClick={(e) => { e.stopPropagation(); handleUnassignIT(it.id); }} className="ml-2 p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all shrink-0" title="Desvincular IT">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-50/50 border border-dashed border-slate-300 p-8 rounded-2xl text-center flex flex-col items-center">
                    <FileText size={32} className="text-slate-300 mb-3" />
                    <p className="text-slate-500 text-sm font-medium">Nenhuma IT vinculada a este processo.</p>
                    <Button variant="outline" size="sm" className="mt-3 text-xs font-bold gap-1.5 border-blue-200 text-blue-600 hover:bg-blue-50" onClick={openItModal}>
                      <Link2 size={12} /> Vincular ITs
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 bg-slate-50/80 border-t border-slate-200/50 mt-auto backdrop-blur-md space-y-2">
              <Button
                variant="outline"
                className="w-full h-10 rounded-xl border-violet-300 text-violet-700 hover:bg-violet-50 font-bold gap-2"
                onClick={() => handleAnalyseFlow(selectedProcess.id)}
                disabled={isAnalysingFlow}
              >
                {isAnalysingFlow ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                Analisar este Processo com I.A.
              </Button>
              <Link to={`/processos/${selectedProcess.id}`}>
                <Button className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-bold transition-colors shadow-lg shadow-blue-500/20">
                  Ver Central do Processo
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* DRAWER LATERAL DE APROVAÇÕES (SOMENTE MASTER) */}
        {isMaster && approvalDrawerOpen && (
          <div className="absolute top-0 right-0 w-[480px] h-full bg-white/95 backdrop-blur-2xl shadow-[-30px_0_60px_rgba(0,0,0,0.1)] border-l border-slate-200/60 z-50 transform transition-transform animate-in slide-in-from-right-full flex flex-col">
            <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 border-b border-amber-200/60 flex justify-between items-start">
              <div>
                <h3 className="text-2xl font-black text-amber-900 tracking-tight flex items-center gap-2">
                  <Activity size={24} className="text-amber-500" /> Aprovação de Conexões
                </h3>
                <p className="text-sm font-medium text-amber-700/70 mt-1">Conexões sugeridas aguardando verificação</p>
              </div>
              <button onClick={() => setApprovalDrawerOpen(false)} className="bg-white/50 hover:bg-white text-slate-600 p-2 rounded-full ring-1 ring-slate-200 shadow-sm transition-all">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
              {solicitacoesDb.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 p-10 rounded-3xl text-center shadow-sm">
                  <Check size={40} className="text-emerald-500 mx-auto mb-4" />
                  <p className="text-slate-600 font-bold">Gerenciador Zerado!</p>
                  <p className="text-sm text-slate-400 mt-1">Nenhuma solicitação pendente no seu painel.</p>
                </div>
              ) : (
                solicitacoesDb.map(solic => {
                  const nodeOrigemObj = [...nodes, ...solicitacoesDb].find((n: any) => n.id === String(solic.origem_id));
                  const nodeDestinoObj = [...nodes, ...solicitacoesDb].find((n: any) => n.id === String(solic.destino_id));
                  
                  const nodeOrigem = nodeOrigemObj?.data?.nome || 'Processo (' + solic.origem_id?.substring(0,6) + ')';
                  const nodeDestino = nodeDestinoObj?.data?.nome || 'Processo (' + solic.destino_id?.substring(0,6) + ')';
                  const setorOrigemNome = nodeOrigemObj?.data?.setores?.nome || 'Setor Desconhecido';
                  
                  const isAdd = solic.tipo_acao === 'adicionar';
                  const dataSolicitacao = new Date(solic.created_at).toLocaleDateString('pt-BR');
                  const nomeColaborador = solic.solicitante_nome || 'Colaborador Indefinido';
                  
                  return (
                    <div key={solic.id} className="bg-white border ring-1 ring-slate-900/5 shadow-md rounded-2xl overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300">
                      {/* Categoria Superior da Ficha */}
                      <div className={`px-5 py-3 border-b flex justify-between items-center ${isAdd ? 'bg-emerald-50/80 border-emerald-100' : 'bg-red-50/80 border-red-100'}`}>
                        <div className="flex items-center gap-3">
                           <Badge variant="outline" className={`${isAdd ? 'bg-emerald-100/50 text-emerald-800 border-emerald-300' : 'bg-red-100/50 text-red-800 border-red-300'} font-black text-[11px] px-3 py-1`}>
                             {isAdd ? '+ CRIAÇÃO' : '- DESCONTINUAÇÃO'}
                           </Badge>
                           <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">{setorOrigemNome}</span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-400">{dataSolicitacao}</span>
                      </div>
                      
                      <div className="p-5 flex flex-col gap-4">
                        {/* Origem/Destino Diagrama Textual */}
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between gap-4 shadow-inner">
                          <div className="flex-1 w-1/2">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Processo A</p>
                            <div className="text-xs font-bold text-slate-800 leading-tight">{nodeOrigem}</div>
                          </div>
                          
                          <div className="shrink-0 flex flex-col items-center">
                            <span className="text-[9px] font-black text-slate-400 mb-1">{isAdd ? 'Para' : 'Desvincula'}</span>
                            <div className={`w-10 border-t-2 border-dashed ${isAdd ? 'border-emerald-500' : 'border-red-500'} relative`}>
                                <div className={`absolute -right-1.5 -top-1.5 w-3 h-3 rotate-45 border-t-2 border-r-2 ${isAdd ? 'border-emerald-500' : 'border-red-500'}`}></div>
                            </div>
                          </div>

                          <div className="flex-1 w-1/2 pl-2 border-l border-slate-200">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Processo B</p>
                            <div className="text-xs font-bold text-slate-800 leading-tight">{nodeDestino}</div>
                          </div>
                        </div>

                        {/* Detalhes e Justificativa */}
                        <div className="flex flex-col gap-2">
                           <p className="text-xs text-slate-500">
                             Solicitado por: <span className="font-bold text-slate-700 bg-slate-100 px-1 py-0.5 rounded">{nomeColaborador}</span>
                           </p>
                           
                           <input 
                             type="text" 
                             className="w-full text-xs font-medium bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-lg px-3 py-2 outline-none placeholder-slate-400 shadow-sm"
                             placeholder="Motivo / Parecer (Obrigatório caso seja recusado)"
                             value={motivos[solic.id] || ''}
                             onChange={e => setMotivos(prev => ({ ...prev, [solic.id]: e.target.value }))}
                           />
                        </div>

                        {/* Ações */}
                        <div className="flex gap-3 pt-3 mt-1 border-t border-slate-100">
                          <Button className="flex-1 bg-gradient-to-br from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 shadow-md shadow-emerald-500/20 shadow-inner rounded-xl text-white font-black tracking-wide h-10 border-emerald-400 border-t" onClick={() => handleApproveAction(solic, 'aprovada')}>
                            <Check size={16} className="mr-2"/> Aprovar
                          </Button>
                          <Button variant="outline" className="flex-1 border border-red-200 bg-white hover:bg-red-50 text-red-600 font-bold rounded-xl h-10 shadow-sm transition-all hover:scale-[1.02]" onClick={() => handleApproveAction(solic, 'recusada')}>
                            <XCircle size={16} className="mr-2"/> Negar / Reprovar
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* DRAWER LATERAL - LOG DE ATIVIDADES */}
        {logDrawerOpen && (
          <div className="absolute top-0 right-0 w-[480px] h-full bg-white/95 backdrop-blur-2xl shadow-[-30px_0_60px_rgba(0,0,0,0.1)] border-l border-slate-200/60 z-50 transform transition-transform animate-in slide-in-from-right-full flex flex-col">
            <div className="p-6 bg-gradient-to-br from-slate-50 to-slate-100 border-b border-slate-200/60 flex justify-between items-start">
              <div>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                  <ClipboardList size={24} className="text-blue-500" /> Histórico de Atividades
                </h3>
                <p className="text-sm font-medium text-slate-500 mt-1">Log de todas as alterações no diagrama</p>
              </div>
              <button onClick={() => setLogDrawerOpen(false)} className="bg-white/50 hover:bg-white text-slate-600 p-2 rounded-full ring-1 ring-slate-200 shadow-sm transition-all">
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {logs.length === 0 ? (
                <div className="bg-slate-50 border border-dashed border-slate-300 p-10 rounded-3xl text-center">
                  <ClipboardList size={40} className="text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500 font-bold">Nenhum registro</p>
                  <p className="text-sm text-slate-400 mt-1">As atividades no diagrama aparecerão aqui.</p>
                </div>
              ) : (
                logs.map((log: any) => {
                  const tipoBadge: Record<string, { label: string; cls: string }> = {
                    conexao_criada: { label: '+ Conexão', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                    conexao_removida: { label: '- Conexão', cls: 'bg-red-50 text-red-700 border-red-200' },
                    solicitacao_adicao: { label: '⏳ Solic. Adição', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
                    solicitacao_remocao: { label: '⏳ Solic. Remoção', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
                    conexao_aprovada: { label: '✓ Aprovada', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                    conexao_recusada: { label: '✗ Recusada', cls: 'bg-red-50 text-red-700 border-red-200' },
                    it_vinculada: { label: '🔗 IT Vinculada', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
                    it_desvinculada: { label: '🔓 IT Removida', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
                  };
                  const info = tipoBadge[log.tipo] || { label: log.tipo, cls: 'bg-slate-50 text-slate-600 border-slate-200' };
                  return (
                    <div key={log.id} className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-all">
                      <div className="flex justify-between items-start mb-2">
                        <Badge variant="outline" className={`${info.cls} font-bold text-[10px] px-2 py-0.5`}>{info.label}</Badge>
                        <span className="text-[10px] font-bold text-slate-400">{new Date(log.created_at).toLocaleString('pt-BR')}</span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{log.descricao}</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-2">Atuante: <span className="text-slate-600 bg-slate-100 px-1 py-0.5 rounded">{log.usuario_nome || 'Sistema (Automático)'}</span></p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* DRAWER LATERAL — ANÁLISE IA DO FLUXO */}
        {aiDrawerOpen && (
          <div className="absolute top-0 right-0 w-[520px] h-full bg-white/97 backdrop-blur-2xl shadow-[-30px_0_60px_rgba(109,40,217,0.1)] border-l border-violet-200/60 z-50 flex flex-col animate-in slide-in-from-right-full">
            <div className="p-6 bg-gradient-to-br from-violet-50 to-purple-50 border-b border-violet-200/60 flex justify-between items-start shrink-0">
              <div>
                <h3 className="text-xl font-black text-violet-900 tracking-tight flex items-center gap-2">
                  <Sparkles size={22} className="text-violet-500" /> Diagnóstico de Arquitetura
                </h3>
                <p className="text-sm font-medium text-violet-700/70 mt-1">Análise ISO 9001 via Claude Sonnet</p>
              </div>
              <button onClick={() => setAiDrawerOpen(false)} className="bg-white/60 hover:bg-white text-slate-600 p-2 rounded-full ring-1 ring-violet-200 shadow-sm transition-all">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {isAnalysingFlow && (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <Loader2 size={40} className="text-violet-500 animate-spin" />
                  <p className="text-sm font-bold text-slate-500 animate-pulse">Analisando arquitetura de processos...</p>
                </div>
              )}

              {!isAnalysingFlow && aiAnalise && (
                <>
                  {/* SAÚDE GERAL */}
                  <div className={`p-4 rounded-2xl border flex items-center gap-4 ${
                    aiAnalise.saude_geral === 'otima' ? 'bg-emerald-50 border-emerald-200' :
                    aiAnalise.saude_geral === 'boa' ? 'bg-blue-50 border-blue-200' :
                    aiAnalise.saude_geral === 'atencao' ? 'bg-amber-50 border-amber-200' :
                    'bg-red-50 border-red-200'
                  }`}>
                    {aiAnalise.saude_geral === 'otima' || aiAnalise.saude_geral === 'boa'
                      ? <ShieldCheck size={32} className={aiAnalise.saude_geral === 'otima' ? 'text-emerald-500' : 'text-blue-500'} />
                      : <ShieldAlert size={32} className={aiAnalise.saude_geral === 'atencao' ? 'text-amber-500' : 'text-red-500'} />
                    }
                    <div>
                      <p className="text-xs font-black uppercase tracking-widest text-slate-500 mb-0.5">Saúde Geral da Arquitetura</p>
                      <p className={`text-xl font-black capitalize ${
                        aiAnalise.saude_geral === 'otima' ? 'text-emerald-700' :
                        aiAnalise.saude_geral === 'boa' ? 'text-blue-700' :
                        aiAnalise.saude_geral === 'atencao' ? 'text-amber-700' : 'text-red-700'
                      }`}>{aiAnalise.saude_geral?.replace('otima','Ótima') || 'N/A'}</p>
                    </div>
                    {/* Metadados */}
                    {aiAnalise._metadata && (
                      <div className="ml-auto flex flex-col gap-1 text-right">
                        <span className="text-[10px] font-bold text-slate-500">{aiAnalise._metadata.total_processos} processos</span>
                        {aiAnalise._metadata.gaps_detectados > 0 && <span className="text-[10px] font-bold text-red-500">{aiAnalise._metadata.gaps_detectados} gaps</span>}
                        {aiAnalise._metadata.processos_sem_it > 0 && <span className="text-[10px] font-bold text-amber-500">{aiAnalise._metadata.processos_sem_it} sem IT</span>}
                      </div>
                    )}
                  </div>

                  {/* RESUMO EXECUTIVO */}
                  {aiAnalise.resumo_executivo && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5"><Info size={12} /> Resumo Executivo</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{aiAnalise.resumo_executivo}</p>
                    </div>
                  )}

                  {/* ALERTAS */}
                  {aiAnalise.alertas?.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5"><AlertTriangle size={12} /> Alertas ({aiAnalise.alertas.length})</p>
                      <div className="space-y-2">
                        {aiAnalise.alertas.map((alerta: any, i: number) => (
                          <div key={i} className={`p-3 rounded-xl border text-sm ${
                            alerta.nivel === 'critico' ? 'bg-red-50 border-red-200' :
                            alerta.nivel === 'alto' ? 'bg-orange-50 border-orange-200' : 'bg-amber-50 border-amber-200'
                          }`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                                alerta.nivel === 'critico' ? 'bg-red-500 text-white' :
                                alerta.nivel === 'alto' ? 'bg-orange-500 text-white' : 'bg-amber-400 text-white'
                              }`}>{alerta.nivel}</span>
                              <span className="font-bold text-slate-800 text-sm">{alerta.titulo}</span>
                            </div>
                            <p className="text-slate-600 text-xs leading-relaxed">{alerta.descricao}</p>
                            {alerta.processos_envolvidos?.length > 0 && (
                              <p className="text-[10px] text-slate-400 mt-1 font-bold">Processos: {alerta.processos_envolvidos.join(', ')}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* REDUNDÂNCIAS */}
                  {aiAnalise.redundancias?.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5"><RotateCcw size={12} /> Redundâncias ({aiAnalise.redundancias.length})</p>
                      <div className="space-y-2">
                        {aiAnalise.redundancias.map((r: any, i: number) => (
                          <div key={i} className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-sm">
                            <p className="font-bold text-slate-800">{r.processo_a} <span className="text-orange-500">↔</span> {r.processo_b}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{r.motivo}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* GAPS */}
                  {aiAnalise.gaps?.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5"><AlertCircle size={12} /> Gaps de Fluxo ({aiAnalise.gaps.length})</p>
                      <div className="space-y-2">
                        {aiAnalise.gaps.map((g: any, i: number) => (
                          <div key={i} className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm">
                            <p className="font-bold text-red-800">{g.processo}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{g.problema}</p>
                            {g.sugestao && <p className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg mt-1 font-semibold">→ {g.sugestao}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* SUGESTÕES PRIORIZADAS */}
                  {aiAnalise.sugestoes_priorizadas?.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5"><TrendingUp size={12} /> Sugestões Priorizadas</p>
                      <div className="space-y-1.5">
                        {aiAnalise.sugestoes_priorizadas.map((s: string, i: number) => (
                          <div key={i} className="flex items-start gap-2.5 bg-violet-50 border border-violet-200 rounded-xl p-3">
                            <span className="text-[10px] font-black text-violet-600 bg-violet-100 px-1.5 py-0.5 rounded-md shrink-0 mt-0.5">{i + 1}</span>
                            <p className="text-xs text-violet-900 font-medium leading-relaxed">{s}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* FOOTER */}
            {!isAnalysingFlow && aiAnalise && (
              <div className="p-4 border-t border-violet-100 bg-violet-50/50 shrink-0">
                <Button
                  variant="outline"
                  className="w-full font-bold gap-2 border-violet-300 text-violet-700 hover:bg-violet-100"
                  onClick={() => handleAnalyseFlow()}
                >
                  <Sparkles size={14} /> Reanalisar Arquitetura Global
                </Button>
              </div>
            )}
          </div>
        )}

        {/* MODAL DE ATRIBUIÇÃO DE ITS */}
        {itModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setItModalOpen(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-[560px] max-h-[80vh] flex flex-col animate-in fade-in zoom-in-95" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b border-slate-200 flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                    <Link2 size={20} className="text-blue-500" /> Vincular ITs ao Processo
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">Selecione as ITs elegíveis para <strong className="text-slate-700">{selectedProcess?.nome}</strong></p>
                  <p className="text-[10px] mt-1 text-slate-400">Mostrando ITs do setor <strong>{selectedProcess?.setores?.nome}</strong> e intersetoriais vinculadas</p>
                </div>
                <button onClick={() => setItModalOpen(false)} className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-full transition-all">
                  <X size={16} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {eligibleIts.length === 0 ? (
                  <div className="bg-slate-50 border border-dashed border-slate-300 p-8 rounded-xl text-center">
                    <FileText size={32} className="text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm font-medium">Nenhuma IT elegível encontrada para este setor.</p>
                  </div>
                ) : (
                  eligibleIts.map((it: any) => {
                    const isChecked = selectedIts.includes(it.id);
                    return (
                      <button
                        key={it.id}
                        onClick={() => setSelectedIts(prev => isChecked ? prev.filter(x => x !== it.id) : [...prev, it.id])}
                        className={`w-full flex items-center gap-3 p-3.5 rounded-xl text-left transition-all ${
                          isChecked
                            ? 'bg-blue-50 ring-1 ring-blue-200 shadow-sm'
                            : 'bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                          isChecked ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
                        }`}>
                          {isChecked && <Check size={12} className="text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded-sm">{it.codigo || 'S/N'}</span>
                            {it.intersetorial && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-purple-50 text-purple-600 border-purple-200">Intersetorial</Badge>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-700 truncate">{it.titulo}</p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="p-4 border-t border-slate-200 flex justify-between items-center bg-slate-50/80">
                <span className="text-xs font-bold text-slate-500">{selectedIts.length} IT{selectedIts.length !== 1 ? 's' : ''} selecionada{selectedIts.length !== 1 ? 's' : ''}</span>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setItModalOpen(false)} className="font-bold">Cancelar</Button>
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md" onClick={saveSelectedIts} disabled={isSaving}>
                    {isSaving ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Check className="mr-2 h-4 w-4" />}
                    Salvar Vínculos
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const FlowDiagram = () => (
  <MainLayout>
    <ReactFlowProvider>
      <FlowContent />
    </ReactFlowProvider>
  </MainLayout>
);

export default FlowDiagram;