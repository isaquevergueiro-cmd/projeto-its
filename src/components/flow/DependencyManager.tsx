import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Link2, Plus, Trash2, ArrowRight, X } from 'lucide-react';
import { useCreateDependencia, useDeleteDependencia, ITDependencia } from '@/hooks/useDependencias';
import { InstrucaoTrabalho } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface DependencyManagerProps {
  it: InstrucaoTrabalho;
  allITs: InstrucaoTrabalho[];
  incoming: { id: string; it?: { id: string; codigo: string; titulo: string } }[];
  outgoing: { id: string; it?: { id: string; codigo: string; titulo: string } }[];
}

export function DependencyManager({ it, allITs, incoming, outgoing }: DependencyManagerProps) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIT, setSelectedIT] = useState<string>('');
  const [connectionType, setConnectionType] = useState<'incoming' | 'outgoing'>('outgoing');

  const createDependencia = useCreateDependencia();
  const deleteDependencia = useDeleteDependencia();

  // Filter out ITs that are already connected and the current IT
  const existingConnections = new Set([
    ...incoming.map(d => d.it?.id).filter(Boolean),
    ...outgoing.map(d => d.it?.id).filter(Boolean),
    it.id,
  ]);
  
  const availableITs = allITs.filter(item => !existingConnections.has(item.id));

  const handleAddConnection = async () => {
    if (!selectedIT) {
      toast({
        title: 'Selecione uma IT',
        description: 'Escolha uma instrução de trabalho para conectar.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const newDep = connectionType === 'outgoing'
        ? { it_origem_id: it.id, it_destino_id: selectedIT }
        : { it_origem_id: selectedIT, it_destino_id: it.id };

      await createDependencia.mutateAsync(newDep);
      
      toast({
        title: 'Conexão criada',
        description: 'A dependência foi adicionada com sucesso.',
      });
      
      setSelectedIT('');
    } catch (error: any) {
      toast({
        title: 'Erro ao criar conexão',
        description: error.message || 'Não foi possível criar a dependência.',
        variant: 'destructive',
      });
    }
  };

  const handleRemoveConnection = async (depId: string) => {
    try {
      await deleteDependencia.mutateAsync(depId);
      toast({
        title: 'Conexão removida',
        description: 'A dependência foi removida com sucesso.',
      });
    } catch (error: any) {
      toast({
        title: 'Erro ao remover',
        description: error.message || 'Não foi possível remover a dependência.',
        variant: 'destructive',
      });
    }
  };

  const hasConnections = incoming.length > 0 || outgoing.length > 0;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 px-2 text-xs",
            hasConnections && "text-primary"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <Link2 className="h-3.5 w-3.5 mr-1" />
          Conexões
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-80" 
        align="start"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sm">Gerenciar Conexões</h4>
            <span className="text-xs text-muted-foreground">{it.codigo}</span>
          </div>

          {/* Existing connections */}
          <div className="space-y-3">
            {incoming.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Recebe de:</span>
                {incoming.map((dep) => (
                  <div
                    key={dep.id}
                    className="flex items-center justify-between p-2 rounded-md bg-primary/5 border border-primary/10"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ArrowRight className="h-3 w-3 text-primary rotate-180 shrink-0" />
                      <span className="text-xs font-mono truncate">{dep.it?.codigo}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive hover:text-destructive shrink-0"
                      onClick={() => handleRemoveConnection(dep.id)}
                      disabled={deleteDependencia.isPending}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {outgoing.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Envia para:</span>
                {outgoing.map((dep) => (
                  <div
                    key={dep.id}
                    className="flex items-center justify-between p-2 rounded-md bg-accent/50 border border-accent"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ArrowRight className="h-3 w-3 text-accent-foreground shrink-0" />
                      <span className="text-xs font-mono truncate">{dep.it?.codigo}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive hover:text-destructive shrink-0"
                      onClick={() => handleRemoveConnection(dep.id)}
                      disabled={deleteDependencia.isPending}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {!hasConnections && (
              <p className="text-xs text-muted-foreground text-center py-2">
                Nenhuma conexão definida
              </p>
            )}
          </div>

          {/* Add new connection */}
          <div className="border-t pt-3 space-y-2">
            <span className="text-xs font-medium">Adicionar conexão:</span>
            
            <div className="flex gap-2">
              <Select value={connectionType} onValueChange={(v) => setConnectionType(v as 'incoming' | 'outgoing')}>
                <SelectTrigger className="w-28 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="incoming">Recebe de</SelectItem>
                  <SelectItem value="outgoing">Envia para</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedIT} onValueChange={setSelectedIT}>
                <SelectTrigger className="flex-1 h-8 text-xs">
                  <SelectValue placeholder="Selecionar IT..." />
                </SelectTrigger>
                <SelectContent>
                  {availableITs.length === 0 ? (
                    <div className="p-2 text-xs text-muted-foreground text-center">
                      Nenhuma IT disponível
                    </div>
                  ) : (
                    availableITs.map((item) => (
                      <SelectItem key={item.id} value={item.id} className="text-xs">
                        <span className="font-mono">{item.codigo}</span>
                        <span className="ml-2 text-muted-foreground truncate">{item.titulo}</span>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <Button
              size="sm"
              className="w-full h-8"
              onClick={handleAddConnection}
              disabled={!selectedIT || createDependencia.isPending}
            >
              <Plus className="h-3 w-3 mr-1" />
              Adicionar Conexão
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
