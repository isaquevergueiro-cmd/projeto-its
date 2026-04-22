import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { useSetores } from '@/hooks/useSetores';
import { useProcessosAtivos } from '@/hooks/useProcessos';
import { useCreateIT, useInstrucoesTrabalho, useInstrucaoTrabalho, useUpdateIT } from '@/hooks/useInstrucoesTrabalho';
import { useUploadAnexo } from '@/hooks/useAnexos';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Loader2, X, FileUp, Sparkles, Bot, AlertTriangle, CheckCircle2, ShieldAlert, Paperclip } from 'lucide-react';
import { FileUpload } from '@/components/anexos/FileUpload';
import { RichTextEditor } from '@/components/ui/RichTextEditor';

declare global {
  interface Window {
    pdfjsLib: any;
  }
}

interface ITFormData {
  codigo: string;
  titulo: string;
  descricao: string;
  objetivo: string;
  aplicacao: string;
  responsabilidade: string;
  passo_a_passo: string;
  consideracoes_finais: string;
  conteudo: string;
  setor_responsavel_id: string;
  processo_id: string;
  nivel_criticidade: 'baixo' | 'medio' | 'alto';
  intersetorial: boolean;
  envolve_financeiro: boolean;
  setores_afetados: string[];
  setor_origem_id?: string;
  setor_destino_id?: string;
  descricao_impacto_intersetorial: string;
}

// Tipo do retorno do JSON da IA (Visão Macro e Sugestão)
interface AIFeedback {
  status: 'Aprovado' | 'Alerta' | 'Critico';
  risco_quebra_fluxo: 'Sim' | 'Não';
  conflito_it_existente: string;
  motivo_risco: string;
  tarefas_redundantes: string[];
  sugestao_melhoria: string;
  texto_sugerido: string;
}

export default function ITForm() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const { user, roles, profile, isAdmin } = useAuth();
  const { data: setores } = useSetores();
  const { data: processos } = useProcessosAtivos();
  const createIT = useCreateIT();
  const updateIT = useUpdateIT();
  const uploadAnexo = useUploadAnexo();
  const { data: todasITs } = useInstrucoesTrabalho();
  const { data: existingIT, isLoading: loadingIT } = useInstrucaoTrabalho(id || '');

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [motivoAtualizacao, setMotivoAtualizacao] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  
  // ESTADOS DA IA GATEKEEPER
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<AIFeedback | null>(null);

  const [formData, setFormData] = useState<ITFormData>({
    codigo: '',
    titulo: '',
    descricao: '',
    objetivo: '',
    aplicacao: '',
    responsabilidade: '',
    passo_a_passo: '',
    consideracoes_finais: '',
    conteudo: '',
    setor_responsavel_id: '',
    processo_id: '',
    nivel_criticidade: 'baixo',
    intersetorial: false,
    envolve_financeiro: false,
    setores_afetados: [],
    setor_origem_id: '',
    setor_destino_id: '',
    descricao_impacto_intersetorial: '',
  });

  useEffect(() => {
    if (isEditMode && existingIT) {
      setFormData({
        codigo: existingIT.codigo,
        titulo: existingIT.titulo,
        descricao: existingIT.descricao || '',
        objetivo: (existingIT as any).objetivo || '',
        aplicacao: (existingIT as any).aplicacao || '',
        responsabilidade: (existingIT as any).responsabilidade || '',
        passo_a_passo: (existingIT as any).passo_a_passo || '',
        consideracoes_finais: (existingIT as any).consideracoes_finais || '',
        conteudo: existingIT.conteudo || '',
        setor_responsavel_id: existingIT.setor_responsavel_id,
        processo_id: existingIT.processo_id || '',
        nivel_criticidade: existingIT.nivel_criticidade,
        intersetorial: existingIT.intersetorial,
        envolve_financeiro: (existingIT as any).envolve_financeiro || false,
        setores_afetados: existingIT.setor_afetado_id ? [existingIT.setor_afetado_id] : [],
        setor_origem_id: existingIT.setor_origem_id || '',
        setor_destino_id: existingIT.setor_destino_id || '',
        descricao_impacto_intersetorial: existingIT.descricao_impacto_intersetorial || '',
      });
    }
  }, [isEditMode, existingIT]);

  const updateField = useCallback((field: keyof ITFormData, value: any, isFromAI: boolean = false) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Lista de todos os campos que, se alterados, tornam a análise da IA obsoleta
    const camposCriticos = [
      'titulo',
      'objetivo',
      'aplicacao',
      'responsabilidade',
      'passo_a_passo',
      'consideracoes_finais',
      'processo_id',
      'intersetorial',
      'envolve_financeiro',
      'setores_afetados'
    ];

    // Se a digitação for manual (não vinda do botão mágico) e em um campo crítico, apaga a análise
    if (!isFromAI && aiFeedback && camposCriticos.includes(field as string)) {
      setAiFeedback(null);
    }
  }, [aiFeedback]); 

  const canChooseAnySector = isAdmin || roles?.includes('auditor_master');
  const setoresPermitidos = canChooseAnySector ? setores : setores?.filter(s => s.id === profile?.setor_id);
    
  useEffect(() => {
    if (!isEditMode && !canChooseAnySector && profile?.setor_id && !formData.setor_responsavel_id) {
      setFormData(prev => ({ ...prev, setor_responsavel_id: profile.setor_id! }));
    }
  }, [canChooseAnySector, profile, isEditMode, formData.setor_responsavel_id]);

  // ==========================================
  // IA GATEKEEPER: ANÁLISE MACRO DE ECOSSISTEMA
  // ==========================================
  const handleAnalyzeIT = async () => {
    if (!formData.passo_a_passo || !formData.titulo) {
      toast({ title: 'Dados insuficientes', description: 'Preencha o título e o passo a passo para a IA analisar.', variant: 'destructive' });
      return;
    }

    setIsAnalyzing(true);
    setAiFeedback(null);
    toast({ title: 'Analisando com IA...', description: 'O agente está auditando a IT contra o ecossistema da empresa.' });

    try {
      // Garante sessão válida antes de chamar a função
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      console.log('[analyze-drafts] session token presente:', !!accessToken);

      const invokeOptions: any = {
        body: {
          titulo: formData.titulo,
          descricao: formData.descricao,
          objetivo: formData.objetivo,
          aplicacao: formData.aplicacao,
          responsabilidade: formData.responsabilidade,
          passo_a_passo: formData.passo_a_passo,
          processo_id: formData.processo_id || null,
        }
      };
      if (accessToken) {
        invokeOptions.headers = { Authorization: `Bearer ${accessToken}` };
      }

      const { data, error } = await supabase.functions.invoke('analyze-drafts', invokeOptions);

      console.log('[analyze-drafts] data:', data, '| error:', error);
      if (error) {
        const ctx = JSON.stringify(error.context);
        console.error('[analyze-drafts] context completo:', error.context);
        throw new Error(`Erro função: ${error.message} | context: ${ctx}`);
      }
      if (!data) throw new Error('Resposta vazia do agente.');
      if (data.error) throw new Error(`Erro da função: ${data.error}`);

      const parsedData: AIFeedback = typeof data === 'string' ? JSON.parse(data) : data;
      setAiFeedback(parsedData);
      toast({ title: 'Análise Concluída', description: 'O diagnóstico ISO 9001:2015 foi gerado com sucesso.' });
    } catch (error: any) {
      console.error("Erro na análise IA:", error);
      toast({ title: 'Erro na Análise', description: error.message || 'O agente não conseguiu processar a IT agora.', variant: 'destructive' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const extractTextFromPdf = async (file: File): Promise<string> => {
    if (!window.pdfjsLib) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js';
        script.onload = () => {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
          resolve();
        };
        script.onerror = () => reject(new Error("Falha ao carregar o motor de leitura de PDF."));
        document.head.appendChild(script);
      });
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = window.pdfjsLib.getDocument({
        data: arrayBuffer,
        disableFontFace: true,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/cmaps/',
        cMapPacked: true,
      });
      
      const pdf = await loadingTask.promise;
      let fullText = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        fullText += pageText + '\n\n';
      }
      return fullText;
    } catch (error) {
      console.error("Erro interno no PDF.js:", error);
      throw new Error("Não foi possível decodificar este arquivo PDF.");
    }
  };

  const handlePdfExtract = async (file: File) => {
    setIsExtracting(true);
    try {
      let extractedText = '';
      
      if (file.name.toLowerCase().endsWith('.pdf')) {
        toast({ title: 'Lendo PDF...', description: 'Extraindo texto e estrutura das páginas...' });
        extractedText = await extractTextFromPdf(file);
        // Removemos a tentativa de extrair imagens nativas do PDF para evitar o travamento 
        // e incentivar o uso do Copiar/Colar no Editor Rich Text.
      } else {
        extractedText = await file.text();
      }

      if (!extractedText.trim()) throw new Error('Nenhum texto encontrado no documento.');

      toast({ title: 'Processando com IA...', description: 'A Inteligência Artificial está analisando e organizando a documentação.' });

      const { data, error } = await supabase.functions.invoke('extract-it-from-pdf', {
        body: { pdfText: extractedText }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const extracted = data.data;
      setFormData(prev => ({
        ...prev,
        codigo: extracted.codigo || prev.codigo,
        titulo: extracted.titulo || prev.titulo,
        descricao: extracted.descricao || prev.descricao,
        objetivo: extracted.objetivo || prev.objetivo,
        aplicacao: extracted.aplicacao || prev.aplicacao,
        responsabilidade: extracted.responsabilidade || prev.responsabilidade,
        passo_a_passo: extracted.passo_a_passo || prev.passo_a_passo,
        consideracoes_finais: extracted.consideracoes_finais || prev.consideracoes_finais,
      }));

      toast({ title: 'Extração Concluída! ✨', description: 'Os campos foram preenchidos. Cole as imagens de referência diretamente no Passo a Passo!' });
    } catch (error: any) {
      toast({ title: 'Erro na extração', description: error.message, variant: 'destructive' });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return;
    }

    if (!formData.codigo || !formData.titulo || !formData.setor_responsavel_id) {
      toast({ title: 'Campos obrigatórios', description: 'Preencha o código, título e setor responsável.', variant: 'destructive' });
      return;
    }

    if (isEditMode && !motivoAtualizacao.trim()) {
      toast({ title: 'Motivo obrigatório', description: 'Informe o motivo da atualização.', variant: 'destructive' });
      return;
    }

    // ==========================================
    // NOVA TRAVA DE GOVERNANÇA: ANÁLISE OBRIGATÓRIA
    // ==========================================
    if (!aiFeedback) {
      toast({ 
        title: 'Análise Obrigatória', 
        description: 'Você precisa rodar a "Pré-Avaliação com I.A." antes de enviar a IT para aprovação.', 
        variant: 'destructive' 
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Verifica código duplicado antes de inserir
      if (!isEditMode) {
        const { data: existing } = await supabase
          .from('instrucoes_trabalho')
          .select('id')
          .eq('codigo', formData.codigo)
          .maybeSingle();
        if (existing) {
          toast({
            title: 'Código já existe',
            description: `Já existe uma IT com o código "${formData.codigo}". Use um código diferente.`,
            variant: 'destructive',
          });
          setIsSubmitting(false);
          return;
        }
      }

      const firstSetorAfetado = formData.setores_afetados[0] || undefined;

      if (isEditMode && existingIT) {
        await updateIT.mutateAsync({
          id: existingIT.id,
          codigo: formData.codigo,
          titulo: formData.titulo,
          descricao: formData.descricao || undefined,
          conteudo: formData.conteudo || undefined,
          objetivo: formData.objetivo || undefined,
          aplicacao: formData.aplicacao || undefined,
          responsabilidade: formData.responsabilidade || undefined,
          passo_a_passo: formData.passo_a_passo || undefined,
          consideracoes_finais: formData.consideracoes_finais || undefined,
          setor_responsavel_id: formData.setor_responsavel_id,
          processo_id: formData.processo_id || undefined,
          nivel_criticidade: formData.nivel_criticidade,
          intersetorial: formData.intersetorial,
          envolve_financeiro: formData.envolve_financeiro,
          setor_afetado_id: formData.intersetorial ? firstSetorAfetado : undefined,
          setor_origem_id: formData.setor_origem_id || undefined,
          setor_destino_id: formData.setor_destino_id || undefined,
          descricao_impacto_intersetorial: formData.intersetorial ? (formData.descricao_impacto_intersetorial || undefined) : undefined,
          motivo_versao: motivoAtualizacao.trim(),
        } as any);

        if (formData.intersetorial && formData.setores_afetados.length > 0) {
          await supabase.from('it_setores').delete().eq('it_id', existingIT.id);
          const setorInserts = formData.setores_afetados.map(setor_id => ({
            it_id: existingIT.id,
            setor_id,
            descricao_impacto: formData.descricao_impacto_intersetorial || null,
          }));
          await supabase.from('it_setores').insert(setorInserts);
        }

        if (pendingFiles.length > 0) {
          for (const file of pendingFiles) {
            await uploadAnexo.mutateAsync({ file, itId: existingIT.id, userId: user.id });
          }
        }

        toast({ title: 'IT atualizada!', description: `As modificações foram salvas.` });
        navigate(`/its/${existingIT.id}`);
      } else {
        const newIT = await createIT.mutateAsync({
          codigo: formData.codigo,
          titulo: formData.titulo,
          descricao: formData.descricao || undefined,
          conteudo: formData.conteudo || undefined,
          objetivo: formData.objetivo || undefined,
          aplicacao: formData.aplicacao || undefined,
          responsabilidade: formData.responsabilidade || undefined,
          passo_a_passo: formData.passo_a_passo || undefined,
          consideracoes_finais: formData.consideracoes_finais || undefined,
          setor_responsavel_id: formData.setor_responsavel_id,
          processo_id: formData.processo_id || undefined,
          criado_por: user.id,
          nivel_criticidade: formData.nivel_criticidade,
          intersetorial: formData.intersetorial,
          envolve_financeiro: formData.envolve_financeiro,
          setor_afetado_id: formData.intersetorial ? firstSetorAfetado : undefined,
          setor_origem_id: formData.setor_origem_id || undefined,
          setor_destino_id: formData.setor_destino_id || undefined,
          descricao_impacto_intersetorial: formData.intersetorial ? (formData.descricao_impacto_intersetorial || undefined) : undefined,
        } as any);

        if (formData.intersetorial && formData.setores_afetados.length > 0) {
          const setorInserts = formData.setores_afetados.map(setor_id => ({
            it_id: newIT.id,
            setor_id,
            descricao_impacto: formData.descricao_impacto_intersetorial || null,
          }));
          await supabase.from('it_setores').insert(setorInserts);
        }

        if (pendingFiles.length > 0) {
          for (const file of pendingFiles) {
            await uploadAnexo.mutateAsync({ file, itId: newIT.id, userId: user.id });
          }
        }

        toast({ title: 'IT criada com sucesso!', description: `A instrução ${formData.codigo} foi criada.` });
        navigate('/its');
      }
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredProcessos = processos?.filter(p => p.setor_id === formData.setor_responsavel_id);
  const availableSetoresForIntersetorial = setores?.filter(s => s.id !== formData.setor_responsavel_id);

  const toggleSetorAfetado = (setorId: string) => {
    setFormData(prev => ({
      ...prev,
      setores_afetados: prev.setores_afetados.includes(setorId)
        ? prev.setores_afetados.filter(id => id !== setorId)
        : [...prev.setores_afetados, setorId],
    }));
  };

  if (isEditMode && loadingIT) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto max-w-4xl space-y-6 pb-20">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-foreground">
              {isEditMode ? 'Atualizar Instrução de Trabalho' : 'Nova Instrução de Trabalho'}
            </h1>
            <p className="text-muted-foreground">
              {isEditMode ? 'Edite os dados e informe o motivo da atualização' : 'Preencha os dados para criar uma nova IT'}
            </p>
          </div>
        </div>

        {!isEditMode && (
          <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground">Importar de PDF com IA</h3>
                <p className="text-sm text-muted-foreground">
                  Faça upload de um documento PDF e a IA extrairá magicamente os campos da IT.
                </p>
              </div>
              <div>
                <label htmlFor="pdf-upload" className="cursor-pointer">
                  <Button variant="outline" asChild disabled={isExtracting} className="border-border text-foreground hover:bg-muted">
                    <span>
                      {isExtracting ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extraindo...</>
                      ) : (
                        <><FileUp className="mr-2 h-4 w-4" /> Importar PDF</>
                      )}
                    </span>
                  </Button>
                </label>
                <input
                  id="pdf-upload"
                  type="file"
                  accept=".pdf,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handlePdfExtract(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit}>
          {isEditMode && (
            <Card className="mb-6 border-primary/30 bg-card">
              <CardHeader>
                <CardTitle className="text-lg text-foreground">Motivo da Atualização *</CardTitle>
                <CardDescription>Descreva o motivo pelo qual esta IT está sendo atualizada.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Ex: Correção do procedimento de segurança conforme nova norma..."
                  rows={3}
                  value={motivoAtualizacao}
                  onChange={(e) => setMotivoAtualizacao(e.target.value)}
                  className="bg-background border-border text-foreground"
                  required
                />
              </CardContent>
            </Card>
          )}

          <Card className="mb-6 bg-card border-border shadow-sm">
            <CardHeader className="border-b border-border bg-muted/20 pb-4">
              <CardTitle className="text-foreground">Informações Básicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="codigo" className="text-foreground">Código *</Label>
                  <Input placeholder="Ex: IT-001" id="codigo" value={formData.codigo} onChange={(e) => updateField('codigo', e.target.value.toUpperCase())} className="bg-background text-foreground" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="setor" className="text-foreground">Setor Responsável *</Label>
                  <Select 
                    disabled={!canChooseAnySector}
                    value={formData.setor_responsavel_id} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, setor_responsavel_id: value, processo_id: '' }))}
                  >
                    <SelectTrigger className={!canChooseAnySector ? "bg-muted/50 cursor-not-allowed text-muted-foreground" : "bg-background text-foreground"}>
                      <SelectValue placeholder="Selecione o setor" />
                    </SelectTrigger>
                    <SelectContent>
                      {setoresPermitidos?.map((setor) => (
                        <SelectItem key={setor.id} value={setor.id}>{setor.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="titulo" className="text-foreground">Título *</Label>
                <Input placeholder="Ex: Atualização do sistema de gestão" id="titulo" value={formData.titulo} onChange={(e) => updateField('titulo', e.target.value)} className="bg-background text-foreground" required />
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="processo" className="text-foreground">Processo</Label>
                  <Select value={formData.processo_id} onValueChange={(value) => updateField('processo_id', value)} disabled={!formData.setor_responsavel_id}>
                    <SelectTrigger className="bg-background text-foreground"><SelectValue placeholder="Selecione o processo" /></SelectTrigger>
                    <SelectContent>
                      {filteredProcessos?.map((processo) => (
                        <SelectItem key={processo.id} value={processo.id}>{processo.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="criticidade" className="text-foreground">Nível de Criticidade *</Label>
                  <Select value={formData.nivel_criticidade} onValueChange={(value) => updateField('nivel_criticidade', value)}>
                    <SelectTrigger className="bg-background text-foreground"><SelectValue placeholder="Selecione o nível" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baixo">Baixo</SelectItem>
                      <SelectItem value="medio">Médio</SelectItem>
                      <SelectItem value="alto">Alto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="setor_origem" className="text-foreground flex items-center gap-2">
                    Setor de Início (Origem)
                  </Label>
                  <Select 
                    value={formData.setor_origem_id} 
                    onValueChange={(value) => updateField('setor_origem_id', value)}
                  >
                    <SelectTrigger className="bg-background text-foreground">
                      <SelectValue placeholder="Onde o processo começa?" />
                    </SelectTrigger>
                    <SelectContent>
                      {setores?.map((setor) => (
                        <SelectItem key={setor.id} value={setor.id}>{setor.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="setor_destino" className="text-foreground flex items-center gap-2">
                    Setor de Fim (Destino)
                  </Label>
                  <Select 
                    value={formData.setor_destino_id} 
                    onValueChange={(value) => updateField('setor_destino_id', value)}
                  >
                    <SelectTrigger className="bg-background text-foreground">
                      <SelectValue placeholder="Onde o processo termina?" />
                    </SelectTrigger>
                    <SelectContent>
                      {setores?.map((setor) => (
                        <SelectItem key={setor.id} value={setor.id}>{setor.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descricao" className="text-foreground">Descrição Breve</Label>
                <Textarea placeholder="Ex: Instrução de trabalho para alinhar os processos..." id="descricao" rows={2} value={formData.descricao} onChange={(e) => updateField('descricao', e.target.value)} className="bg-background text-foreground" />
              </div>

              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox id="intersetorial" checked={formData.intersetorial} onCheckedChange={(checked) => updateField('intersetorial', checked === true)} />
                  <Label htmlFor="intersetorial" className="text-foreground cursor-pointer">IT Intersetorial</Label>
                </div>
                
                <div className={`p-4 rounded-xl border-2 transition-all ${
                  formData.envolve_financeiro 
                    ? 'bg-amber-500/5 border-amber-500/50 shadow-sm' 
                    : 'bg-muted/30 border-transparent'
                }`}>
                  <div className="flex items-start space-x-3">
                    <Checkbox 
                      id="envolve_financeiro" 
                      className="mt-1 h-5 w-5 border-amber-600 data-[state=checked]:bg-amber-600"
                      checked={formData.envolve_financeiro} 
                      onCheckedChange={(checked) => updateField('envolve_financeiro', checked === true)} 
                    />
                    <div className="grid gap-1.5 leading-none">
                      <Label 
                        htmlFor="envolve_financeiro" 
                        className={`text-sm font-bold cursor-pointer ${formData.envolve_financeiro ? 'text-amber-700 dark:text-amber-500' : 'text-foreground'}`}
                      >
                        Envolvimento Financeiro
                      </Label>
                      <p className="text-xs text-muted-foreground italic mt-1">
                        Marque esta opção se o procedimento lida com pagamentos, orçamentos, auditorias fiscais ou movimentações de valores.
                      </p>
                      
                      {formData.envolve_financeiro && (
                        <Badge variant="outline" className="mt-3 w-fit bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 animate-pulse">
                          ⚠️ Exige Aprovação da Qualidade e Master
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {formData.intersetorial && (
                  <div className="space-y-4 rounded-xl border border-border p-4 bg-muted/30">
                    <div className="space-y-2">
                      <Label className="text-foreground">Setores Afetados *</Label>
                      <div className="flex flex-wrap gap-2">
                        {availableSetoresForIntersetorial?.map((setor) => {
                          const isSelected = formData.setores_afetados.includes(setor.id);
                          return (
                            <Badge key={setor.id} variant={isSelected ? 'default' : 'outline'} className={`cursor-pointer px-3 py-1 ${isSelected ? 'bg-primary' : 'bg-background text-foreground hover:bg-muted'}`} onClick={() => toggleSetorAfetado(setor.id)}>
                              {setor.nome} {isSelected && <X className="ml-1 h-3 w-3" />}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* SESSÕES DE TEXTO COM PLACEHOLDERS */}
          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground">1. Objetivo</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <Textarea 
                placeholder="Ex: Padronizar o processo de emissão de notas fiscais, garantindo a conformidade com a legislação vigente e reduzindo o tempo de faturamento." 
                rows={4} 
                value={formData.objetivo} 
                onChange={(e) => updateField('objetivo', e.target.value)} 
                className="resize-none bg-background focus-visible:ring-primary/20 text-foreground"
              />
            </CardContent>
          </Card>

          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground">2. Aplicação</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <Textarea 
                placeholder="Ex: Esta Instrução de Trabalho aplica-se a todos os analistas do setor Financeiro e coordenadores Operacionais envolvidos no fechamento do mês." 
                rows={3} 
                value={formData.aplicacao} 
                onChange={(e) => updateField('aplicacao', e.target.value)} 
                className="resize-none bg-background focus-visible:ring-primary/20 text-foreground"
              />
            </CardContent>
          </Card>

          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground">3. Responsabilidade</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <Textarea 
                placeholder={`Ex:\n- Analista Financeiro: Inserir os dados no sistema ERP.\n- Coordenador Financeiro: Validar os valores toda sexta-feira.\n- Setor de TI: Manter o sistema operante.`} 
                rows={5} 
                value={formData.responsabilidade} 
                onChange={(e) => updateField('responsabilidade', e.target.value)} 
                className="bg-background focus-visible:ring-primary/20 text-foreground"
              />
            </CardContent>
          </Card>

          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground">4. Passo a Passo Operacional</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {/* NOSSO NOVO EDITOR DE TEXTO RICO ENTRA AQUI */}
              <RichTextEditor 
                value={formData.passo_a_passo} 
                onChange={(content) => updateField('passo_a_passo', content, false)} 
                placeholder="Escreva os passos detalhados. Você pode colar formatações, links e até inserir imagens diretamente aqui..." 
              />
            </CardContent>
          </Card>

          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground">5. Considerações Finais</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <Textarea 
                placeholder="Ex: Em caso de indisponibilidade do sistema, utilizar o formulário físico de contingência (Anexo A). Casos de exceção devem ser aprovados pela diretoria." 
                rows={3} 
                value={formData.consideracoes_finais} 
                onChange={(e) => updateField('consideracoes_finais', e.target.value)} 
                className="resize-none bg-background focus-visible:ring-primary/20 text-foreground"
              />
            </CardContent>
          </Card>

          <Card className="mb-6 border-border shadow-sm bg-card">
            <CardHeader className="bg-muted/20 pb-3 border-b border-border">
              <CardTitle className="text-base text-foreground flex items-center gap-2">
                <Paperclip size={18} className="text-primary" /> Documentos e Anexos de Apoio
              </CardTitle>
              <CardDescription>
                Anexe formulários (Word, Excel), manuais auxiliares (PDF) ou imagens (JPG, PNG) que ilustrem as telas e ferramentas citadas no passo a passo.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="bg-background rounded-lg border border-dashed border-border p-4">
                <FileUpload 
                  onFilesSelected={(newFiles) => {
                    // Adiciona os novos arquivos à lista que já existe
                    setPendingFiles(prev => [...prev, ...newFiles]);
                  }} 
                />

                {/* Lista visual dos arquivos que estão "na fila" para serem salvos */}
                {pendingFiles.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {pendingFiles.map((file, idx) => (
                      <li key={idx} className="flex items-center justify-between p-2 text-sm bg-muted rounded-md">
                        <span className="flex items-center gap-2 truncate">
                          <Paperclip className="h-4 w-4 text-primary" /> {file.name}
                        </span>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => setPendingFiles(prev => prev.filter((_, i) => i !== idx))}
                        >
                          <X className="h-4 w-4 text-destructive" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {isEditMode && existingIT?.anexos && existingIT.anexos.length > 0 && (
                <div className="mt-4 p-4 bg-muted/30 rounded-lg">
                  <p className="text-xs font-bold text-muted-foreground uppercase mb-2">Anexos já vinculados a esta IT</p>
                  <ul className="list-disc list-inside text-sm text-foreground">
                    {existingIT.anexos.map((anexo: any) => (
                      <li key={anexo.id}>{anexo.nome_original}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          {/* PAINEL DE FEEDBACK DA IA (GUARDIÃO) PREMIUM */}
          {aiFeedback && (
            <Card className={`mb-6 border-2 shadow-xl animate-in fade-in slide-in-from-bottom-4 overflow-hidden ${
              aiFeedback.status === 'Aprovado' ? 'border-green-500/50' :
              aiFeedback.status === 'Alerta' ? 'border-amber-500/50' :
              'border-destructive/50'
            }`}>
              
              {/* Header com Background Colorido Suave */}
              <div className={`px-6 py-4 border-b flex items-center justify-between ${
                aiFeedback.status === 'Aprovado' ? 'bg-green-500/10 border-green-500/20 text-green-700 dark:text-green-400' :
                aiFeedback.status === 'Alerta' ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400' :
                'bg-destructive/10 border-destructive/20 text-destructive'
              }`}>
                <div className="flex items-center gap-2 font-bold text-lg">
                  <Bot className="h-6 w-6" />
                  Diagnóstico da Arquitetura (IA)
                </div>
                <Badge className={`px-3 py-1 text-sm font-black shadow-sm border-transparent ${
                  aiFeedback.status === 'Aprovado' ? 'bg-green-500 hover:bg-green-600 text-white' :
                  aiFeedback.status === 'Alerta' ? 'bg-amber-500 hover:bg-amber-600 text-white' :
                  'bg-destructive hover:bg-destructive/90 text-white'
                }`}>
                  {aiFeedback.status === 'Aprovado' ? 'Ecossistema Seguro' : aiFeedback.status === 'Alerta' ? 'Atenção ao Fluxo' : 'Risco Estrutural Crítico'}
                </Badge>
              </div>

              <CardContent className="p-6 space-y-6 bg-card">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Risco de Quebra */}
                  <div className="flex gap-4 items-start bg-background p-5 rounded-xl border border-border shadow-sm">
                    <div className={`p-2 rounded-full shrink-0 ${aiFeedback.risco_quebra_fluxo === 'Sim' ? 'bg-destructive/10 text-destructive' : 'bg-green-500/10 text-green-500'}`}>
                      {aiFeedback.risco_quebra_fluxo === 'Sim' ? <ShieldAlert className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
                    </div>
                    <div>
                      <p className="font-bold text-base text-foreground mb-1">Risco no Fluxo Macro</p>
                      <p className="text-sm text-muted-foreground leading-relaxed">{aiFeedback.motivo_risco}</p>
                    </div>
                  </div>

                  {/* Conflito com outras ITs */}
                  <div className={`flex gap-4 items-start p-5 rounded-xl border shadow-sm transition-colors ${
                    aiFeedback.conflito_it_existente !== 'Nenhum conflito detectado' 
                    ? 'bg-amber-500/5 border-amber-500/30' 
                    : 'bg-background border-border'
                  }`}>
                    <div className={`p-2 rounded-full shrink-0 ${aiFeedback.conflito_it_existente !== 'Nenhum conflito detectado' ? 'bg-amber-500/10 text-amber-500' : 'bg-muted text-muted-foreground'}`}>
                      <AlertTriangle className="h-6 w-6" />
                    </div>
                    <div>
                      <p className={`font-bold text-base mb-1 ${aiFeedback.conflito_it_existente !== 'Nenhum conflito detectado' ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}>
                        Conflitos Existentes
                      </p>
                      <p className="text-sm text-muted-foreground leading-relaxed">{aiFeedback.conflito_it_existente}</p>
                    </div>
                  </div>
                </div>

                {/* Redundâncias */}
                {aiFeedback.tarefas_redundantes && aiFeedback.tarefas_redundantes.length > 0 && (
                  <div className="bg-amber-500/5 p-5 rounded-xl border border-amber-500/20">
                    <p className="font-bold text-base text-amber-700 dark:text-amber-400 mb-3 flex items-center gap-2">
                      <AlertTriangle size={18}/> Redundâncias ou Desperdícios Identificados
                    </p>
                    <ul className="list-disc list-inside text-sm text-amber-700/80 dark:text-amber-500/80 ml-2 space-y-1.5">
                      {aiFeedback.tarefas_redundantes.map((t, idx) => <li key={idx}>{t}</li>)}
                    </ul>
                  </div>
                )}

                {/* Sugestões */}
                <div className="bg-blue-500/5 p-5 rounded-xl border border-blue-500/20">
                  <p className="font-bold text-base text-blue-700 dark:text-blue-400 mb-2 flex items-center gap-2">
                    <Sparkles size={18} /> Parecer do Arquiteto (I.A)
                  </p>
                  <p className="text-sm text-blue-900/80 dark:text-blue-200/80 leading-relaxed">{aiFeedback.sugestao_melhoria}</p>
                </div>

                {/* REESCRITA OTIMIZADA COM BOTÃO DE APLICAR */}
                {aiFeedback.texto_sugerido && aiFeedback.texto_sugerido !== formData.passo_a_passo && (
                  <div className="bg-indigo-500/5 p-6 rounded-xl border border-indigo-500/20 relative overflow-hidden mt-2">
                    {/* Elemento de background decorativo */}
                    <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                      <Bot className="w-32 h-32 text-indigo-500" />
                    </div>
                    
                    <div className="relative z-10">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5 border-b border-indigo-500/20 pb-4">
                        <div>
                          <p className="font-black text-lg text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
                            Passo a Passo Otimizado
                          </p>
                          <p className="text-sm text-indigo-600/70 dark:text-indigo-300/70 mt-1">A I.A. reescreveu seu texto removendo os gargalos e conflitos.</p>
                        </div>
                        <Button 
                          type="button"
                          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shrink-0 transition-transform active:scale-95"
                          onClick={() => {
                            updateField('passo_a_passo', aiFeedback.texto_sugerido, true); 
                            toast({ title: 'Revisão Aplicada! ✨', description: 'O passo a passo foi substituído pela versão otimizada.' });
                          }}
                        >
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Aceitar Sugestão
                        </Button>
                      </div>
                      <div className="bg-background/80 backdrop-blur-sm rounded-lg p-5 border border-indigo-500/20 shadow-inner">
                        <div className="text-sm text-foreground whitespace-pre-wrap font-medium leading-relaxed" dangerouslySetInnerHTML={{ __html: aiFeedback.texto_sugerido }} />
                      </div>
                    </div>
                  </div>
                )}

              </CardContent>
            </Card>
          )}

          {/* BOTÕES DE AÇÃO FIXOS NO FINAL DO FORMULÁRIO */}
          <div className="mt-12 pt-6 pb-8 border-t border-border flex flex-col items-end gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => navigate(-1)} 
                className="text-foreground hover:bg-muted"
              >
                Cancelar
              </Button>
              
              <Button 
                type="button" 
                variant="secondary" 
                className="bg-[#664eba] hover:bg-[#5642a3] text-[#dcf1f0] shadow-sm flex items-center gap-2"
                onClick={handleAnalyzeIT}
                disabled={isAnalyzing || isSubmitting}
              >
                {isAnalyzing ? (
                  <><Loader2 className="h-4 w-4 animate-spin text-[#99d7d5]" /> <span className="text-[#99d7d5]">Analisando...</span></>
                ) : (
                  <><Sparkles className="h-4 w-4 text-[#99d7d5]" /> Pré-Avaliar com I.A.</>
                )}
              </Button>

              <Button 
                type="submit" 
                disabled={isSubmitting || !aiFeedback} 
                className={`shadow-sm transition-all ${!aiFeedback ? 'bg-muted text-muted-foreground opacity-50 cursor-not-allowed' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
              >
                {isSubmitting ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Salvando...</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> {isEditMode ? 'Atualizar IT' : 'Salvar IT'}</>
                )}
              </Button>
            </div>
            
            {!aiFeedback && (
              <p className="text-xs text-destructive font-bold uppercase tracking-wider animate-pulse flex items-center gap-1">
                <AlertTriangle size={12} /> A análise da I.A. é obrigatória para liberar o salvamento
              </p>
            )}
          </div>
        </form>
      </div>
    </MainLayout>
  );
}