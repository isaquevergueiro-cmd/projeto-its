import React, { useState } from 'react';
import { useVersoes } from '@/hooks/useVersoes';
import { useInstrucaoTrabalho, useRestaurarVersao } from '@/hooks/useInstrucoesTrabalho';
import { usePermissions } from '@/hooks/usePermissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { 
  History, 
  ChevronDown, 
  ChevronUp, 
  User, 
  Calendar, 
  GitCompare, 
  RotateCcw, 
  Loader2 
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface VersionHistoryProps {
  itId: string;
  currentVersion: number;
}

export function VersionHistory({ itId, currentVersion }: VersionHistoryProps) {
  const { toast } = useToast();
  const permissions = usePermissions();
  const restaurarMutation = useRestaurarVersao();
  
  const { data: versoes, isLoading: loadingVersoes } = useVersoes(itId);
  const { data: currentIT, isLoading: loadingIT } = useInstrucaoTrabalho(itId); 
  
  const [selectedVersion, setSelectedVersion] = useState<any | null>(null);
  const [expanded, setExpanded] = useState(false);

  if (loadingVersoes || loadingIT) return null;
  
  if (!versoes || versoes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="h-5 w-5" />
            Histórico de Versões
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground italic">Nenhuma versão anterior registrada no histórico.</p>
        </CardContent>
      </Card>
    );
  }

  const displayVersions = expanded ? versoes : versoes.slice(0, 3);

  // === LÓGICA DE RESTAURAÇÃO ===
  const handleRestaurar = async (v: any) => {
    const confirmacao = window.confirm(
      `Deseja realmente restaurar o conteúdo da v${v.numero_versao}? \n\n` +
      `Isso criará uma nova versão rascunho baseada nesta. A versão atual será salva no histórico.`
    );

    if (!confirmacao) return;

    try {
      await restaurarMutation.mutateAsync({ itId, versao: v });
      toast({
        title: "Versão restaurada com sucesso!",
        description: `A IT foi revertida para o conteúdo da v${v.numero_versao} e está em modo Rascunho.`,
      });
      setSelectedVersion(null);
    } catch (error: any) {
      toast({
        title: "Erro ao restaurar",
        description: error.message || "Ocorreu um erro inesperado.",
        variant: "destructive",
      });
    }
  };

  // === LÓGICA DE COMPARAÇÃO (DIFF) ===
  const isDifferent = (oldText?: string, newText?: string) => {
    return (oldText || '').trim() !== (newText || '').trim();
  };

  const DiffSection = ({ title, oldContent, newContent, oldVersionNum }: any) => {
    if (!isDifferent(oldContent, newContent)) return null; 

    const oldStr = (oldContent || '').trim();
    const newStr = (newContent || '').trim();

    return (
      <div className="mb-8">
        <h4 className="text-base font-semibold text-foreground border-b border-muted-foreground/20 pb-2 mb-3 flex items-center">
          {title}
          <Badge variant="outline" className="ml-3 bg-yellow-50 text-yellow-700 border-yellow-200">Alterado</Badge>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-md border border-red-100 bg-red-50/30 flex flex-col overflow-hidden">
            <div className="bg-red-100/50 px-3 py-1.5 text-[10px] font-bold text-red-800 uppercase tracking-wider border-b border-red-100">
              Como era (Versão v{oldVersionNum})
            </div>
            <div className="p-4 flex-1">
              {oldStr ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-red-900/80 leading-relaxed">{oldStr}</pre>
              ) : (
                <span className="text-xs italic text-red-800/50 font-sans">Campo estava vazio ou não existia nesta versão.</span>
              )}
            </div>
          </div>

          <div className="rounded-md border border-green-100 bg-green-50/30 flex flex-col overflow-hidden">
            <div className="bg-green-100/50 px-3 py-1.5 text-[10px] font-bold text-green-800 uppercase tracking-wider border-b border-green-100">
              Como ficou (Versão Atual v{currentVersion})
            </div>
            <div className="p-4 flex-1">
              {newStr ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-green-900/80 leading-relaxed">{newStr}</pre>
              ) : (
                <span className="text-xs italic text-green-800/50 font-sans">Campo foi removido ou está vazio atualmente.</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="h-5 w-5" />
            Histórico de Versões
            <Badge variant="secondary" className="ml-2">{versoes.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {displayVersions.map((v) => {
            const isCurrent = v.numero_versao === currentVersion;
            const isRejection = v.alteracoes?.includes('[IT RECUSADA');

            return (
              <div
                key={v.id}
                className={`flex flex-col justify-center rounded-lg border p-4 cursor-pointer transition-all shadow-sm group ${
                  isRejection ? 'bg-red-50/50 border-red-200 hover:bg-red-50' : 'bg-card hover:bg-muted/30'
                }`}
                onClick={() => setSelectedVersion(v)}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Badge 
                    variant={isRejection ? 'destructive' : (isCurrent ? 'default' : 'secondary')} 
                    className={!isCurrent && !isRejection ? 'bg-muted/60' : ''}
                  >
                    v{v.numero_versao}
                  </Badge>
                  <span className={`font-semibold text-sm transition-colors ${isRejection ? 'text-red-700' : 'group-hover:text-primary'}`}>
                    {v.titulo}
                  </span>
                </div>
                
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-3">
                  <span className="flex items-center gap-1 font-medium text-foreground/80 font-sans">
                    <User className="h-3 w-3" /> {v.autor_nome || (v.autor?.full_name)}
                  </span>
                  {v.autor_setor && <span className="font-sans">• {v.autor_setor}</span>}
                  <Badge variant="outline" className={`text-[10px] h-4 py-0 font-normal ml-1 border-muted-foreground/30 font-sans ${isRejection ? 'border-red-200 text-red-700' : ''}`}>
                    {v.autor_cargo || 'Colaborador'}
                  </Badge>
                  <span className="flex items-center gap-1 ml-auto font-sans">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(v.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                  </span>
                </div>

                {v.alteracoes && (
                  <p className={`text-sm border-l-2 pl-3 font-sans leading-relaxed ${isRejection ? 'border-red-400 text-red-900 font-medium' : 'border-primary/40 text-muted-foreground'}`}>
                    <span className={`font-semibold ${isRejection ? 'text-red-700' : 'text-foreground/70'}`}>Motivo:</span> {v.alteracoes}
                  </p>
                )}
              </div>
            );
          })}
          
          {versoes.length > 3 && (
            <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => setExpanded(!expanded)}>
              {expanded ? <><ChevronUp className="mr-2 h-4 w-4" /> Recolher histórico</> : <><ChevronDown className="mr-2 h-4 w-4" /> Ver todas as {versoes.length} versões</>}
            </Button>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedVersion} onOpenChange={() => setSelectedVersion(null)}>
        <DialogContent className="max-w-5xl h-[90vh] max-h-[90vh] flex flex-col p-0 overflow-hidden gap-0 bg-background border-none shadow-2xl">
          {selectedVersion && currentIT && (
            <>
              <DialogDescription className="sr-only">
                Comparação de texto e restauração de versão.
              </DialogDescription>

              <div className="bg-background p-6 border-b border-border shrink-0 relative shadow-sm z-10">
                <div className="flex items-center justify-between mb-2 mt-2">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <GitCompare className="h-4 w-4" />
                    <span className="text-xs font-semibold uppercase tracking-wider font-sans">Comparação de Versões</span>
                  </div>

                  {/* BOTÃO DE RESTAURAÇÃO INTEGRADO */}
                  {selectedVersion.numero_versao !== currentVersion && permissions.canRestoreVersion(currentIT) && (
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="gap-2 shadow-sm"
                      onClick={() => handleRestaurar(selectedVersion)}
                      disabled={restaurarMutation.isPending}
                    >
                      {restaurarMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                      Restaurar para esta versão
                    </Button>
                  )}
                </div>
                
                <DialogTitle className="text-2xl font-bold flex items-center gap-3 mb-4 pr-12">
                  O que mudou na v{currentVersion}?
                </DialogTitle>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-muted-foreground bg-muted/20 rounded-md border p-3">
                  <div>
                    <span className="font-semibold text-foreground mr-2 block text-[10px] uppercase font-sans">Versão Anterior (v{selectedVersion.numero_versao}) gerada por:</span>
                    <span className="font-sans">{selectedVersion.autor_nome || selectedVersion.autor?.full_name} {selectedVersion.autor_setor ? `(${selectedVersion.autor_setor})` : ''}</span>
                    <span className="block text-[10px] mt-1 font-sans">{format(new Date(selectedVersion.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground mr-2 block text-[10px] uppercase font-sans">Motivo da Modificação no Passado:</span>
                    <span className="italic font-sans leading-relaxed">{selectedVersion.alteracoes || 'Não informado'}</span>
                  </div>
                </div>
              </div>

              <div className="p-6 overflow-y-auto flex-1 bg-background">
                {(() => {
                  const oldData = selectedVersion.conteudo_completo || selectedVersion;
                  const newData = currentIT || {};

                  const hasAnyChanges = 
                    isDifferent(oldData.objetivo, newData.objetivo) ||
                    isDifferent(oldData.aplicacao, newData.aplicacao) ||
                    isDifferent(oldData.responsabilidade, newData.responsabilidade) ||
                    isDifferent(oldData.passo_a_passo, newData.passo_a_passo) ||
                    isDifferent(oldData.consideracoes_finais, newData.consideracoes_finais) ||
                    isDifferent(oldData.conteudo, newData.conteudo) ||
                    isDifferent(oldData.descricao, newData.descricao);

                  if (!hasAnyChanges) {
                    return (
                      <div className="text-center py-12 bg-muted/20 rounded-lg border border-dashed border-muted-foreground/30">
                        <p className="text-muted-foreground font-medium font-sans">Nenhuma alteração de texto detectada.</p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-6">
                      <DiffSection title="1. Objetivo" oldContent={oldData.objetivo} newContent={newData.objetivo} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="2. Aplicação" oldContent={oldData.aplicacao} newContent={newData.aplicacao} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="3. Responsabilidade" oldContent={oldData.responsabilidade} newContent={newData.responsabilidade} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="4. Passo a Passo" oldContent={oldData.passo_a_passo} newContent={newData.passo_a_passo} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="5. Considerações Finais" oldContent={oldData.consideracoes_finais} newContent={newData.consideracoes_finais} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="Descrição Geral" oldContent={oldData.descricao} newContent={newData.descricao} oldVersionNum={selectedVersion.numero_versao} />
                      <DiffSection title="Conteúdo Livre" oldContent={oldData.conteudo} newContent={newData.conteudo} oldVersionNum={selectedVersion.numero_versao} />
                    </div>
                  );
                })()}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}