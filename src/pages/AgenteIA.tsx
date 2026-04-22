import React, { useState, useEffect, useRef } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import {
  Bot, User, Send, Plus, MessageSquare, Settings2, FileText, FolderCog, CheckCircle2, Loader2, Filter, Trash2, Paperclip, X, ImageIcon, FileUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import ReactMarkdown from 'react-markdown';

declare global { interface Window { pdfjsLib: any } }

type Attachment = {
  id: string;
  name: string;
  type: 'pdf' | 'image';
  mimeType: string;
  content: string; // texto extraído (pdf) ou base64 (image)
  preview?: string; // base64 para preview de imagem
};

type Message = { id: string; role: 'user' | 'ai'; content: string };
type ViewType = 'setorial' | 'intersetorial' | 'todos';

// NOVO TIPO: Sessão de Chat
type ChatSession = {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
  selectedProcessos: string[];
  selectedITs: string[];
};

export default function AgenteIA() {
  // Estados de Sessão
  const [userId, setUserId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Anexos no chat
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados de Autenticação e Regras
  const [userRole, setUserRole] = useState<string>('colaborador');
  const [userSector, setUserSector] = useState<string | null>(null);
  const [sectors, setSectors] = useState<any[]>([]);

  // Estados dos Filtros
  const [viewType, setViewType] = useState<ViewType>('todos');
  const [selectedFilterSectors, setSelectedFilterSectors] = useState<string[]>([]);
  
  // Estados dos Dados e GRAFOS (Conexões)
  const [processosAtivos, setProcessosAtivos] = useState<any[]>([]);
  const [itsAtivas, setItsAtivas] = useState<any[]>([]);
  const [itDependencias, setItDependencias] = useState<any[]>([]);
  
  // Contexto Selecionado
  const [isContextModalOpen, setIsContextModalOpen] = useState(false);
  const [selectedProcessos, setSelectedProcessos] = useState<string[]>([]);
  const [selectedITs, setSelectedITs] = useState<string[]>([]);

  const isHighLevel = ['admin', 'auditor_master', 'controle_qualidade'].includes(userRole);

  // ==========================================
  // 1. LÓGICA DE GERENCIAMENTO DE SESSÃO
  // ==========================================
  const createNewSession = (uid: string) => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'Nova Análise',
      updatedAt: Date.now(),
      messages: [{ id: Date.now().toString(), role: 'ai', content: 'Olá! Sou seu Agente de Inteligência. Posso analisar gargalos nos fluxos da empresa ou tirar dúvidas sobre as Instruções de Trabalho. Ajuste meu modo de operação e o contexto acima para começarmos!' }],
      selectedProcessos: [],
      selectedITs: []
    };
    setSessions(prev => [newSession, ...prev]);
    loadSessionData(newSession);
  };

  const loadSessionData = (session: ChatSession) => {
    setCurrentSessionId(session.id);
    setMessages(session.messages || []);
    setSelectedProcessos(session.selectedProcessos || []);
    setSelectedITs(session.selectedITs || []);
  };

  const deleteSession = (idToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== idToDelete);
      localStorage.setItem(`ai_sessions_${userId}`, JSON.stringify(filtered));
      
      if (currentSessionId === idToDelete) {
        if (filtered.length > 0) loadSessionData(filtered[0]);
        else if (userId) createNewSession(userId);
      }
      return filtered;
    });
  };

  const loadStoredSessions = (uid: string) => {
    try {
      const saved = localStorage.getItem(`ai_sessions_${uid}`);
      if (saved) {
        const parsed: ChatSession[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          loadSessionData(parsed[0]);
          return;
        }
      }
    } catch (e) {
      // dados corrompidos — limpa e cria nova sessão
      localStorage.removeItem(`ai_sessions_${uid}`);
    }
    createNewSession(uid);
  };

  useEffect(() => {
    if (!userId || !currentSessionId || messages.length === 0) return;
    
    setSessions(prev => {
      const updated = prev.map(s => {
        if (s.id === currentSessionId) {
          const firstUserMsg = messages.find(m => m.role === 'user');
          const dynamicTitle = firstUserMsg 
            ? firstUserMsg.content.substring(0, 25) + '...' 
            : 'Nova Análise';

          return {
            ...s,
            messages,
            selectedProcessos,
            selectedITs,
            updatedAt: Date.now(),
            title: dynamicTitle
          };
        }
        return s;
      });
      localStorage.setItem(`ai_sessions_${userId}`, JSON.stringify(updated));
      return updated;
    });
  }, [messages, selectedProcessos, selectedITs, currentSessionId, userId]);

  // ==========================================
  // 2. INICIALIZAÇÃO DE DADOS
  // ==========================================
  useEffect(() => {
    const initAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: roleData } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
        const { data: profile } = await supabase.from('profiles').select('setor_id').eq('user_id', user.id).maybeSingle();
        
        setUserRole(roleData?.role || 'colaborador');
        setUserSector(profile?.setor_id || null);

        const { data: s } = await supabase.from('setores').select('id, nome').order('nome');
        if (s) setSectors(s);

        loadStoredSessions(user.id);
      }
    };
    initAuth();
  }, []);

  useEffect(() => {
    const fetchDados = async () => {
      if (!userRole) return;
      setIsLoadingData(true);

      let pQuery = supabase.from('processos').select('id, nome, descricao, envolve_financeiro, intersetorial, setor_id, setor_afetado_id').eq('ativo', true);
      let iQuery = supabase.from('instrucoes_trabalho').select('id, codigo, titulo, objetivo, responsabilidade, passo_a_passo, consideracoes_finais, envolve_financeiro, intersetorial, setor_responsavel_id, setor_afetado_id, processo_id, it_setores(setor_id)');

      if (!isHighLevel && userSector) {
        pQuery = pQuery.or(`setor_id.eq.${userSector},setor_afetado_id.eq.${userSector}`);
      }

      if (viewType === 'setorial') {
        pQuery = pQuery.eq('intersetorial', false);
        iQuery = iQuery.eq('intersetorial', false);
      } else if (viewType === 'intersetorial') {
        pQuery = pQuery.eq('intersetorial', true);
        iQuery = iQuery.eq('intersetorial', true);
      }

      const { data: p } = await pQuery;
      const { data: i } = await iQuery;

      const { data: itDep } = await supabase.from('it_dependencias').select('*');

      let finalP = p || [];
      let finalI = i || [];

      if (!isHighLevel && userSector) {
        finalI = finalI.filter((it: any) => 
          it.setor_responsavel_id === userSector || 
          it.setor_afetado_id === userSector ||
          it.it_setores?.some((s: any) => s.setor_id === userSector)
        );
      }

      if (selectedFilterSectors.length > 0) {
        finalP = finalP.filter(proc => 
          selectedFilterSectors.includes(proc.setor_id) || 
          (proc.setor_afetado_id && selectedFilterSectors.includes(proc.setor_afetado_id))
        );
        finalI = finalI.filter((it: any) => 
          selectedFilterSectors.includes(it.setor_responsavel_id) || 
          (it.setor_afetado_id && selectedFilterSectors.includes(it.setor_afetado_id)) ||
          it.it_setores?.some((s: any) => selectedFilterSectors.includes(s.setor_id))
        );
      }

      setProcessosAtivos(finalP);
      setItsAtivas(finalI);
      setItDependencias(itDep || []);
      setIsLoadingData(false);
    };

    fetchDados();
  }, [userRole, userSector, viewType, selectedFilterSectors, isHighLevel]);

  // ==========================================
  // 3. PROCESSAMENTO DE ARQUIVOS
  // ==========================================
  const loadPdfJs = async () => {
    if (window.pdfjsLib) return;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve();
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsProcessingFile(true);
    try {
      const newAttachments: Attachment[] = [];
      for (const file of files) {
        const isImage = file.type.startsWith('image/');
        const isPDF = file.type === 'application/pdf';
        if (!isImage && !isPDF) continue;

        if (isPDF) {
          await loadPdfJs();
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let text = '';
          for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map((item: any) => item.str).join(' ') + '\n';
          }
          newAttachments.push({
            id: Date.now() + file.name,
            name: file.name,
            type: 'pdf',
            mimeType: 'application/pdf',
            content: text.slice(0, 15000),
          });
        } else if (isImage) {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = reader.result as string;
              resolve(result.split(',')[1]); // remove data:image/...;base64,
            };
            reader.readAsDataURL(file);
          });
          const preview = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          });
          newAttachments.push({
            id: Date.now() + file.name,
            name: file.name,
            type: 'image',
            mimeType: file.type,
            content: base64,
            preview,
          });
        }
      }
      setAttachments(prev => [...prev, ...newAttachments]);
    } catch (err: any) {
      console.error('Erro ao processar arquivo:', err);
    } finally {
      setIsProcessingFile(false);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  // ==========================================
  // 4. ENVIO DE MENSAGEM (I.A)
  // ==========================================
  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;
    
    const userText = input.trim();
    const newUserMsg: Message = { id: Date.now().toString(), role: 'user', content: userText };
    setMessages((prev) => [...prev, newUserMsg]);
    setInput('');
    setIsLoading(true);

    const currentAttachments = [...attachments];
    setAttachments([]);

    try {
      const systemPrompt = `Você é um Agente de Inteligência especialista em Gestão da Qualidade ISO 9001:2015 e análise de Instruções de Trabalho. Sua missão é analisar processos, ITs, documentos e imagens fornecidos, identificar gargalos, inconsistências e oportunidades de melhoria, e responder dúvidas operacionais com clareza técnica.

REGRAS:
- Use markdown (### títulos, ** destaque, listas).
- NÃO use emojis.
- Ao analisar documentos ou imagens anexados, comece identificando o tipo e conteúdo do arquivo.
- Baseie análises nas Cláusulas 4.4, 7.5 e 8.1 da ISO 9001:2015 quando aplicável.
- Responda sempre em português.`;

      let contextStr = "";
      let silentRAGContext = "";

      // ==========================================
      // SILENT RAG (só executa para queries >= 4 chars)
      // ==========================================
      if (userText.trim().length >= 4) {
        try {
          const { data: ragData, error: ragError } = await supabase.functions.invoke('rag-search', {
            body: {
              query: userText,
              match_threshold: 0.70,
              match_count: 4
            }
          });

          if (!ragError && ragData?.resultados?.length > 0) {
            silentRAGContext = "=== CONTEXTO ENCONTRADO AUTOMATICAMENTE (SILENT RAG) ===\n";
            ragData.resultados.forEach((r: any) => {
              silentRAGContext += `[${r.tipo_documento.toUpperCase()}]: ${r.titulo}\nCONTEÚDO: ${r.conteudo.slice(0, 500)}...\n\n`;
            });
            silentRAGContext += "========================================================\n\n";
          }
        } catch (err) {
          console.warn("Silent RAG falhou:", err);
        }
      }

      if (selectedProcessos.length > 0 || selectedITs.length > 0 || silentRAGContext) {
        const pContext = processosAtivos
          .filter(p => selectedProcessos.includes(p.id))
          .map(p => `[PROCESSO SELECIONADO]: ${p.nome}\nDESCRIÇÃO: ${p.descricao || 'N/A'}\nFINANCEIRO: ${p.envolve_financeiro ? 'Sim' : 'Não'}`)
          .join('\n\n');
          
        const itContext = itsAtivas
          .filter(it => selectedITs.includes(it.id))
          .map(it => `[IT SELECIONADA]: ${it.codigo} - ${it.titulo}\nPROCESSO PAI ID: ${it.processo_id || 'Avulsa'}\nOBJETIVO: ${it.objetivo || 'N/A'}\nRESPONSABILIDADE: ${it.responsabilidade || 'N/A'}\nPASSO A PASSO OPERACIONAL:\n${it.passo_a_passo || 'N/A'}\nCONSIDERAÇÕES FINAIS: ${it.consideracoes_finais || 'N/A'}`)
          .join('\n\n------------------\n\n');

        let graphContext = "=== PROCESSOS SELECIONADOS ===\n";

        const selectedProcObjects = processosAtivos.filter(p => selectedProcessos.includes(p.id));
        selectedProcObjects.forEach(p => {
          graphContext += `- ${p.nome}${p.envolve_financeiro ? ' [FINANCEIRO]' : ''}${p.intersetorial ? ' [INTERSETORIAL]' : ''}\n`;
        });

        const relevantItDep = itDependencias.filter(d => selectedITs.includes(d.it_origem_id) && selectedITs.includes(d.it_destino_id));
        if (relevantItDep.length > 0) {
          graphContext += "\nDependências entre ITs:\n";
          relevantItDep.forEach(d => {
            const o = itsAtivas.find(it => it.id === d.it_origem_id)?.titulo;
            const dest = itsAtivas.find(it => it.id === d.it_destino_id)?.titulo;
            graphContext += `- A IT [${o}] deve ser executada antes da IT [${dest}].\n`;
          });
        }
          
        contextStr = `\n\n${systemPrompt}\n\n${silentRAGContext}=== DADOS SELECIONADOS MANUALMENTE ===\n\n${graphContext}\n\n=== DEFINIÇÕES DE PROCESSO ===\n${pContext}\n\n=== INSTRUÇÕES DE TRABALHO ===\n${itContext}\n====================================\nPERGUNTA DO USUÁRIO:\n`;
      }

      // Inclui texto de PDFs anexados no userMessage
      const pdfContext = currentAttachments
        .filter(a => a.type === 'pdf')
        .map(a => `\n\n=== DOCUMENTO ANEXADO: ${a.name} ===\n${a.content}\n=== FIM DO DOCUMENTO ===`)
        .join('');

      const userMessage = contextStr
        ? `${contextStr}${userText}${pdfContext}`
        : `PERGUNTA DO USUÁRIO:\n${userText}${pdfContext}`;

      // Imagens para visão do Claude
      const imageAttachments = currentAttachments
        .filter(a => a.type === 'image')
        .map(a => ({ type: 'image', mimeType: a.mimeType, data: a.content }));

      const history = messages.slice(-6).map(m => ({ role: m.role, content: m.content }));

      const { data: agentData, error: agentError } = await supabase.functions.invoke('agent-chat', {
        body: { system: systemPrompt, userMessage, history, attachments: imageAttachments }
      });

      if (agentError) {
        const ctx = agentError.context ? JSON.stringify(agentError.context) : '';
        console.error('[agent-chat] erro:', agentError.message, ctx);
        throw new Error(`Agente indisponível: ${agentError.message}`);
      }
      const aiText = agentData?.text || '';
      if (!aiText) throw new Error('O agente retornou uma resposta vazia. Tente novamente.');

      setMessages((prev) => [...prev, { id: Date.now().toString(), role: 'ai', content: aiText }]);
    } catch (error: any) {
      console.error("Erro no agente:", error);
      setMessages((prev) => [...prev, { id: Date.now().toString(), role: 'ai', content: `Erro: ${error.message || 'Falha ao conectar com o agente.'}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelection = (id: string, type: 'processo' | 'it') => {
    if (type === 'processo') {
      setSelectedProcessos(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
    } else {
      setSelectedITs(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
    }
  };

  const toggleFilterSector = (id: string) => {
    setSelectedFilterSectors(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  return (
    <MainLayout>
      {/* Background principal agora usa variáveis de tema */}
      <div className="flex h-[calc(100vh-4rem)] max-w-[1600px] mx-auto overflow-hidden bg-background border-t border-border">
        
        {/* SIDEBAR: HISTÓRICO DE SESSÕES */}
        <div className="w-72 bg-card border-r border-border flex flex-col z-10">
          <div className="p-4 border-b border-border">
            <Button onClick={() => { if(userId) createNewSession(userId); }} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground gap-2 font-bold shadow-md">
              <Plus size={18} /> Nova Análise
            </Button>
          </div>
          <ScrollArea className="flex-1 p-3">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 ml-2">Histórico de Sessões</h3>
            <div className="space-y-1.5">
              {sessions.map(session => (
                <div key={session.id} className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between group transition-all cursor-pointer ${
                  currentSessionId === session.id 
                    ? 'bg-primary/10 border-primary/20' 
                    : 'bg-card border-transparent hover:bg-muted border-border'
                }`}
                onClick={() => loadSessionData(session)}>
                  <div className="flex items-center gap-3 flex-1 overflow-hidden">
                    <MessageSquare size={16} className={`shrink-0 ${currentSessionId === session.id ? "text-primary" : "text-muted-foreground"}`} />
                    <div className="flex-1 truncate">
                      <p className={`text-sm font-bold truncate ${currentSessionId === session.id ? "text-primary" : "text-foreground"}`}>
                        {session.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {format(new Date(session.updatedAt), "dd/MM 'às' HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => deleteSession(session.id, e)}
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all p-1"
                    title="Excluir sessão"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* MAIN CHAT AREA */}
        <div className="flex-1 flex flex-col relative bg-muted/30">
          
          {/* TOP CONTEXT BAR */}
          <div className="h-14 bg-card border-b border-border flex items-center justify-between px-6 shadow-sm z-10">
            <div className="flex items-center gap-3">
              <Bot size={20} className="text-blue-500 shrink-0" />
              <span className="text-sm font-black text-foreground">Agente de Inteligência</span>
              <div className="w-px h-5 bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-muted-foreground">Contexto:</span>
                {selectedProcessos.length === 0 && selectedITs.length === 0 ? (
                  <Badge variant="outline" className="text-muted-foreground bg-muted/50 border-dashed text-[10px]">Nenhum</Badge>
                ) : (
                  <div className="flex gap-1.5">
                    {selectedProcessos.length > 0 && <Badge className="bg-blue-600 text-white text-[10px] shadow-sm"><FolderCog size={10} className="mr-1"/>{selectedProcessos.length} proc.</Badge>}
                    {selectedITs.length > 0 && <Badge className="bg-orange-500 text-white text-[10px] shadow-sm"><FileText size={10} className="mr-1"/>{selectedITs.length} ITs</Badge>}
                  </div>
                )}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsContextModalOpen(true)} className="border-border text-foreground hover:bg-muted shadow-sm text-xs">
              <Settings2 size={14} className="mr-1.5" /> Injetar Dados
            </Button>
          </div>

          {/* ÁREA DE MENSAGENS */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-4 max-w-4xl mx-auto ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                
                {/* AVATAR */}
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm border-2 ${msg.role === 'ai' ? 'bg-gradient-to-br from-blue-600 to-indigo-600 border-blue-500/20 text-white' : 'bg-muted border-border text-muted-foreground'}`}>
                  {msg.role === 'ai' ? <Bot size={24} /> : <User size={24} />}
                </div>
                
                {/* BALÃO DE TEXTO */}
                <div className={`p-4 rounded-2xl max-w-[80%] text-[15px] leading-relaxed shadow-sm ${
                  msg.role === 'user' 
                  ? 'bg-primary text-primary-foreground rounded-tr-sm whitespace-pre-wrap' 
                  : 'bg-card border border-border text-card-foreground rounded-tl-sm'
                }`}>
                  {msg.role === 'ai' ? (
                    <div className="prose dark:prose-invert max-w-none prose-sm text-inherit marker:text-primary">
                      <ReactMarkdown>
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))}
            
            {/* SPINNER */}
            {isLoading && (
              <div className="flex gap-4 max-w-4xl mx-auto flex-row">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm border-2 bg-gradient-to-br from-blue-600 to-indigo-600 border-blue-500/20 text-white">
                  <Bot size={24} />
                </div>
                <div className="p-4 rounded-2xl bg-card border border-border text-muted-foreground rounded-tl-sm flex items-center gap-2 italic shadow-sm">
                  <Loader2 className="animate-spin h-4 w-4 text-blue-500" /> 
                  <span className="bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text text-transparent font-medium">A I.A está processando a requisição...</span>
                </div>
              </div>
            )}
          </div>

          {/* INPUT AREA */}
          <div className="p-4 bg-card border-t border-border">
            {/* CHIPS DE ARQUIVOS ANEXADOS */}
            {(attachments.length > 0 || isProcessingFile) && (
              <div className="max-w-4xl mx-auto flex flex-wrap gap-2 mb-2">
                {isProcessingFile && (
                  <div className="flex items-center gap-1.5 bg-muted border border-border rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground">
                    <Loader2 size={12} className="animate-spin" /> Processando arquivo...
                  </div>
                )}
                {attachments.map(att => (
                  <div key={att.id} className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300">
                    {att.type === 'image'
                      ? <><ImageIcon size={12} />{att.preview && <img src={att.preview} alt="" className="w-5 h-5 rounded object-cover" />}</>
                      : <FileUp size={12} />
                    }
                    <span className="max-w-[120px] truncate">{att.name}</span>
                    <button onClick={() => removeAttachment(att.id)} className="text-blue-400 hover:text-red-500 transition-colors ml-0.5">
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="max-w-4xl mx-auto relative flex items-end gap-2 bg-background border border-border rounded-xl p-2 shadow-inner focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
              {/* Botão de anexo */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading || isProcessingFile}
                title="Anexar PDF ou imagem"
                className="p-2 text-muted-foreground hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors shrink-0 disabled:opacity-40"
              >
                <Paperclip size={18} />
              </button>

              <Textarea
                placeholder="Pergunte, anexe uma IT em PDF, ou envie uma imagem para análise..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                disabled={isLoading}
                className="min-h-[50px] max-h-[200px] border-0 focus-visible:ring-0 bg-transparent resize-none py-3 disabled:opacity-50 text-foreground placeholder:text-muted-foreground"
              />
              <Button
                onClick={handleSendMessage}
                disabled={(!input.trim() && attachments.length === 0) || isLoading}
                className="bg-blue-600 hover:bg-blue-700 text-white h-12 w-12 rounded-lg shrink-0 mb-1 shadow-md transition-colors"
              >
                <Send size={20} className="ml-1" />
              </Button>
            </div>
            <p className="text-center text-[10px] text-muted-foreground mt-2">Suporta PDF e imagens (JPG, PNG, WEBP). Análises baseiam-se nos documentos e contexto selecionados.</p>
          </div>
        </div>
      </div>

      {/* MODAL DE SELEÇÃO DE CONTEXTO */}
      <Dialog open={isContextModalOpen} onOpenChange={setIsContextModalOpen}>
        <DialogContent className="max-w-5xl h-[85vh] flex flex-col rounded-2xl p-0 overflow-hidden bg-card border-border">
          <DialogHeader className="p-6 pb-4 border-b border-border bg-muted/30">
            <DialogTitle className="text-2xl font-black flex items-center gap-2 text-foreground">
              <Settings2 className="text-primary" /> Injetar Dados (Mapeamento de Fluxo)
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Selecione o Processo completo e as ITs relacionadas. A I.A vai ler automaticamente as dependências e ordem de execução entre eles usando GraphRAG.
            </DialogDescription>
            
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex bg-background p-1 rounded-xl shadow-sm border border-border w-fit">
                <button onClick={() => setViewType('setorial')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewType === 'setorial' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Setoriais</button>
                <button onClick={() => setViewType('intersetorial')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewType === 'intersetorial' ? 'bg-orange-500 text-white shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Intersetoriais</button>
                <button onClick={() => setViewType('todos')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewType === 'todos' ? 'bg-foreground text-background shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Visão Geral</button>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs font-black text-muted-foreground uppercase mr-2 flex items-center gap-1">
                  <Filter size={14} /> Filtrar Setores:
                </span>
                {sectors.map(sector => (
                  <button
                    key={sector.id}
                    onClick={() => toggleFilterSector(sector.id)}
                    className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-wider font-bold transition-all border-2 ${
                      selectedFilterSectors.includes(sector.id) 
                      ? 'bg-primary border-primary text-primary-foreground shadow-sm' 
                      : 'bg-background border-border text-muted-foreground hover:border-primary/50'
                    }`}
                  > {sector.nome} </button>
                ))}
                {selectedFilterSectors.length > 0 && (
                  <button onClick={() => setSelectedFilterSectors([])} className="text-xs text-red-500 font-bold hover:underline ml-2">Limpar</button>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 gap-8 bg-background relative">
            {isLoadingData && (
               <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                 <Loader2 className="animate-spin text-primary w-8 h-8" />
               </div>
            )}

            {/* COLUNA PROCESSOS */}
            <div>
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2"><FolderCog size={16} className="text-blue-500"/> Processos e Suas Conexões</h3>
              <div className="space-y-2">
                {processosAtivos.length === 0 && <p className="text-xs text-muted-foreground italic">Nenhum processo encontrado.</p>}
                {processosAtivos.map(proc => {
                  const isSelected = selectedProcessos.includes(proc.id);
                  return (
                    <div 
                      key={proc.id} 
                      onClick={() => toggleSelection(proc.id, 'processo')} 
                      className={`group p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-4 relative overflow-hidden ${
                        isSelected 
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-500/10 shadow-sm' 
                          : 'border-border hover:border-blue-500/30 bg-card hover:bg-muted/50'
                      }`}
                    >
                      {/* INDICADOR LATERAL */}
                      <div className={`absolute left-0 top-0 bottom-0 w-1 transition-all ${isSelected ? 'bg-blue-500' : 'bg-transparent'}`} />
                      
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${
                        isSelected 
                          ? 'bg-blue-500 border-blue-500 text-white' 
                          : 'bg-muted border-border text-muted-foreground group-hover:border-blue-500/30'
                      }`}>
                        {isSelected ? <CheckCircle2 size={20} /> : <div className="h-2 w-2 rounded-full bg-current opacity-20" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span className={`text-sm font-bold block truncate ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-foreground'}`}>
                          {proc.nome}
                        </span>
                        <span className="text-[10px] text-muted-foreground uppercase font-medium">Processo de Negócio</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* COLUNA ITS */}
            <div>
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2"><FileText size={16} className="text-orange-500"/> Instruções de Trabalho</h3>
              <div className="space-y-2">
                {itsAtivas.length === 0 && <p className="text-xs text-muted-foreground italic">Nenhuma IT encontrada.</p>}
                {itsAtivas.map(it => {
                  const isSelected = selectedITs.includes(it.id);
                  return (
                    <div 
                      key={it.id} 
                      onClick={() => toggleSelection(it.id, 'it')} 
                      className={`group p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-4 relative overflow-hidden ${
                        isSelected 
                          ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-500/10 shadow-sm' 
                          : 'border-border hover:border-orange-500/30 bg-card hover:bg-muted/50'
                      }`}
                    >
                      {/* INDICADOR LATERAL */}
                      <div className={`absolute left-0 top-0 bottom-0 w-1 transition-all ${isSelected ? 'bg-orange-500' : 'bg-transparent'}`} />

                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${
                        isSelected 
                          ? 'bg-orange-500 border-orange-500 text-white' 
                          : 'bg-muted border-border text-muted-foreground group-hover:border-orange-500/30'
                      }`}>
                        {isSelected ? <CheckCircle2 size={20} /> : <div className="h-2 w-2 rounded-full bg-current opacity-20" />}
                      </div>

                      <div className="flex flex-col min-w-0 flex-1">
                        <span className={`text-[10px] font-black uppercase tracking-tighter ${isSelected ? 'text-orange-600 dark:text-orange-400' : 'text-muted-foreground'}`}>
                          {it.codigo}
                        </span>
                        <span className={`text-sm font-bold truncate ${isSelected ? 'text-foreground' : 'text-foreground/80'}`}>
                          {it.titulo}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border bg-muted/30 flex items-center justify-between sm:justify-between">
            <div className="text-sm text-muted-foreground font-medium ml-2">
              Selecionados: <span className="font-bold text-blue-500">{selectedProcessos.length}</span> Processos | <span className="font-bold text-orange-500">{selectedITs.length}</span> ITs
            </div>
            <Button onClick={() => setIsContextModalOpen(false)} className="bg-foreground hover:bg-foreground/90 text-background shadow-md px-8">
              Confirmar Contexto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}