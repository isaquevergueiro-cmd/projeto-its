import React, { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useSetores, useCreateSetor, useUpdateSetor } from '@/hooks/useSetores';
import { useProcessos } from '@/hooks/useProcessos';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Building2, Plus, Loader2, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export default function Setores() {
  const { isAdmin, roles } = useAuth(); // <-- Puxando as roles do usuário
  const { toast } = useToast();
  const { data: setores, isLoading: setoresLoading } = useSetores();
  const { data: processos } = useProcessos(); 
  const createSetor = useCreateSetor();
  const updateSetor = useUpdateSetor();

  const [setorDialogOpen, setSetorDialogOpen] = useState(false);
  const [editingSetor, setEditingSetor] = useState<string | null>(null);

  const [newSetor, setNewSetor] = useState({ nome: '', descricao: '', cor: '#3B82F6' });

  // NOVA REGRA: Libera para Admin da TI OU Auditor Master
  const canManageSetores = isAdmin || roles?.includes('auditor_master');

  const handleCreateSetor = async () => {
    if (!newSetor.nome) {
      toast({ title: 'Nome obrigatório', variant: 'destructive' });
      return;
    }

    try {
      await createSetor.mutateAsync({
        nome: newSetor.nome,
        descricao: newSetor.descricao || undefined,
        cor: newSetor.cor,
        ativo: true,
      });
      toast({ title: 'Setor criado com sucesso!' });
      setSetorDialogOpen(false);
      setNewSetor({ nome: '', descricao: '', cor: '#3B82F6' });
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const handleUpdateSetor = async () => {
    if (!editingSetor || !newSetor.nome) return;

    try {
      await updateSetor.mutateAsync({
        id: editingSetor,
        nome: newSetor.nome,
        descricao: newSetor.descricao || undefined,
        cor: newSetor.cor,
      });
      toast({ title: 'Setor atualizado!' });
      setEditingSetor(null);
      setNewSetor({ nome: '', descricao: '', cor: '#3B82F6' });
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const openEditSetor = (setor: any) => {
    setNewSetor({ nome: setor.nome, descricao: setor.descricao || '', cor: setor.cor });
    setEditingSetor(setor.id);
  };

  return (
    <MainLayout>
      <div className="space-y-6 pb-20">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Setores e Processos</h1>
            <p className="text-muted-foreground">
              Gerencie a estrutura organizacional
            </p>
          </div>
          
          {/* BOTÃO EXATAMENTE ONDE VOCÊ DESENHOU O RETÂNGULO VERMELHO */}
          {canManageSetores && (
            <Dialog open={setorDialogOpen} onOpenChange={setSetorDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-[#0732de] hover:bg-blue-700 text-white shadow-md">
                  <Plus className="mr-2 h-4 w-4" />
                  Novo Setor
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-foreground">Novo Setor</DialogTitle>
                  <DialogDescription className="text-muted-foreground">
                    Adicione um novo setor à estrutura da empresa
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-foreground">Nome</Label>
                    <Input
                      value={newSetor.nome}
                      onChange={(e) => setNewSetor({ ...newSetor, nome: e.target.value })}
                      placeholder="Ex: Recursos Humanos"
                      className="bg-background text-foreground border-border"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-foreground">Descrição</Label>
                    <Textarea
                      value={newSetor.descricao}
                      onChange={(e) => setNewSetor({ ...newSetor, descricao: e.target.value })}
                      placeholder="Responsável por gerenciar pessoas..."
                      className="bg-background text-foreground border-border resize-none"
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-foreground">Cor no Fluxograma</Label>
                    <div className="flex gap-2 items-center">
                      <Input
                        type="color"
                        value={newSetor.cor}
                        onChange={(e) => setNewSetor({ ...newSetor, cor: e.target.value })}
                        className="w-16 h-10 p-1 cursor-pointer bg-background border-border"
                      />
                      <Input
                        value={newSetor.cor}
                        onChange={(e) => setNewSetor({ ...newSetor, cor: e.target.value })}
                        placeholder="#3B82F6"
                        className="flex-1 bg-background text-foreground border-border"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={handleCreateSetor} disabled={createSetor.isPending} className="bg-[#0732de] text-white hover:bg-blue-700">
                    {createSetor.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Criar Setor
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Setores Grid */}
        {setoresLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-[#0732de]" />
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {setores?.map((setor) => {
              const setorProcessos = processos?.filter((p) => p.setor_id === setor.id) ?? [];

              return (
                <Card key={setor.id} className="bg-card border-border shadow-sm hover:shadow-md transition-all">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white font-bold shadow-sm"
                          style={{ backgroundColor: setor.cor }}
                        >
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <CardTitle className="text-lg text-foreground">{setor.nome}</CardTitle>
                          {setor.descricao && (
                            <CardDescription className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                              {setor.descricao}
                            </CardDescription>
                          )}
                        </div>
                      </div>
                      
                      {/* BOTAO EDITAR SETOR */}
                      {canManageSetores && (
                        <Dialog
                          open={editingSetor === setor.id}
                          onOpenChange={(open) => {
                            if (!open) {
                              setEditingSetor(null);
                              setNewSetor({ nome: '', descricao: '', cor: '#3B82F6' });
                            }
                          }}
                        >
                          <DialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                              onClick={() => openEditSetor(setor)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="bg-card border-border">
                            <DialogHeader>
                              <DialogTitle className="text-foreground">Editar Setor</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="space-y-2">
                                <Label className="text-foreground">Nome</Label>
                                <Input
                                  value={newSetor.nome}
                                  onChange={(e) => setNewSetor({ ...newSetor, nome: e.target.value })}
                                  className="bg-background text-foreground border-border"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label className="text-foreground">Descrição</Label>
                                <Textarea
                                  value={newSetor.descricao}
                                  onChange={(e) => setNewSetor({ ...newSetor, descricao: e.target.value })}
                                  className="bg-background text-foreground border-border resize-none"
                                  rows={3}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label className="text-foreground">Cor</Label>
                                <div className="flex gap-2 items-center">
                                  <Input
                                    type="color"
                                    value={newSetor.cor}
                                    onChange={(e) => setNewSetor({ ...newSetor, cor: e.target.value })}
                                    className="w-16 h-10 p-1 cursor-pointer bg-background border-border"
                                  />
                                  <Input
                                    value={newSetor.cor}
                                    onChange={(e) => setNewSetor({ ...newSetor, cor: e.target.value })}
                                    className="flex-1 bg-background text-foreground border-border"
                                  />
                                </div>
                              </div>
                            </div>
                            <DialogFooter>
                              <Button onClick={handleUpdateSetor} disabled={updateSetor.isPending} className="bg-[#0732de] text-white hover:bg-blue-700">
                                {updateSetor.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                Salvar
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                      Processos ({setorProcessos.length})
                    </p>
                    {setorProcessos.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {setorProcessos.map((processo) => (
                          <div
                            key={processo.id}
                            className="rounded-md border border-border bg-muted/30 px-2.5 py-1 text-xs text-foreground font-medium"
                          >
                            {processo.nome}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-muted/20 border border-border border-dashed rounded-lg p-3 text-center">
                        <p className="text-xs text-muted-foreground italic">
                          Nenhum processo cadastrado neste setor.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </MainLayout>
  );
}