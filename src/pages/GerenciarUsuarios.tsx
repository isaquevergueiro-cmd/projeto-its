import React, { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useUsers, useAddUserRole, useRemoveUserRole } from '@/hooks/useUsers';
import { useSetores } from '@/hooks/useSetores';
import { supabase } from '@/integrations/supabase/client';
import { Navigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { ROLE_LABELS } from '@/types';
import type { AppRole } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { Users, Plus, Trash2, Loader2, ShieldCheck, UserPlus, Pencil } from 'lucide-react';

const ASSIGNABLE_ROLES: AppRole[] = [
  'colaborador', 'revisor', 'auditor', 'controle_qualidade', 'auditor_master', 'admin',
];

export default function GerenciarUsuarios() {
  const { roles, isAdmin, user: currentUser } = useAuth();
  const { data: users, isLoading, refetch } = useUsers();
  const { data: setores } = useSetores();
  const addRole = useAddUserRole();
  const removeRole = useRemoveUserRole();
  const { toast } = useToast();

  const [selectedRole, setSelectedRole] = useState<Record<string, string>>({});
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // New user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newCpf, setNewCpf] = useState('');
  const [newSetorId, setNewSetorId] = useState('');

  // Edit user form
  const [editUserId, setEditUserId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCpf, setEditCpf] = useState('');
  const [editSetorId, setEditSetorId] = useState('');

  const canAccess = isAdmin || roles.includes('auditor_master');

  if (!canAccess) {
    return <Navigate to="/" replace />;
  }

  const formatCpf = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  };

  const callManageUser = async (payload: any) => {
    // Adicionado o "s" no final para bater com o nome da sua pasta!
    const res = await supabase.functions.invoke('manage-users', {
      body: payload,
    });
    if (res.error) throw new Error(res.error.message);
    if (res.data?.error) throw new Error(res.data.error);
    return res.data;
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newName.trim() || !newEmail.trim() || !newPassword || !newCpf.trim() || !newSetorId) {
      toast({ title: 'Preencha todos os campos', variant: 'destructive' });
      return;
    }

    if (newPassword.length < 6) {
      toast({ title: 'A senha deve ter pelo menos 6 caracteres', variant: 'destructive' });
      return;
    }

    const cpfDigits = newCpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      toast({ title: 'CPF deve ter 11 dígitos', variant: 'destructive' });
      return;
    }

    setCreating(true);
    try {
      await callManageUser({
        action: 'create',
        email: newEmail.trim(),
        password: newPassword,
        full_name: newName.trim(),
        cpf: cpfDigits,
        setor_id: newSetorId,
      });

      toast({ title: 'Usuário criado com sucesso' });
      setShowCreateDialog(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewCpf('');
      setNewSetorId('');
      refetch();
    } catch (error: any) {
      let msg = error.message;
      if (msg?.includes('already registered')) msg = 'Este email já está cadastrado.';
      toast({ title: 'Erro ao criar usuário', description: msg, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editName.trim() || !editEmail.trim()) {
      toast({ title: 'Preencha nome e email', variant: 'destructive' });
      return;
    }

    setEditing(true);
    try {
      await callManageUser({
        action: 'update',
        user_id: editUserId,
        full_name: editName.trim(),
        email: editEmail.trim(),
        cpf: editCpf.replace(/\D/g, '') || null,
        setor_id: editSetorId || null,
      });

      toast({ title: 'Usuário atualizado com sucesso' });
      setShowEditDialog(false);
      refetch();
    } catch (error: any) {
      toast({ title: 'Erro ao atualizar', description: error.message, variant: 'destructive' });
    } finally {
      setEditing(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (userId === currentUser?.id) {
      toast({ title: 'Você não pode excluir sua própria conta', variant: 'destructive' });
      return;
    }

    setDeleting(userId);
    try {
      await callManageUser({ action: 'delete', user_id: userId });
      toast({ title: 'Usuário excluído com sucesso' });
      refetch();
    } catch (error: any) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
    } finally {
      setDeleting(null);
    }
  };

  const openEditDialog = (user: any) => {
    setEditUserId(user.user_id);
    setEditName(user.full_name || '');
    setEditEmail(user.email || '');
    setEditCpf(user.cpf ? formatCpf(user.cpf) : '');
    setEditSetorId(user.setor_id || '');
    setShowEditDialog(true);
  };

  const handleAddRole = async (userId: string) => {
    const role = selectedRole[userId];
    if (!role) return;
    try {
      await addRole.mutateAsync({ userId, role: role as AppRole });
      toast({ title: 'Role adicionada', description: `Role "${ROLE_LABELS[role as AppRole]}" adicionada.` });
      setSelectedRole((prev) => ({ ...prev, [userId]: '' }));
    } catch (error: any) {
      toast({
        title: 'Erro',
        description: error.message?.includes('duplicate') ? 'Usuário já possui esta role.' : error.message,
        variant: 'destructive',
      });
    }
  };

  const handleRemoveRole = async (userId: string, role: AppRole) => {
    try {
      await removeRole.mutateAsync({ userId, role });
      toast({ title: 'Role removida' });
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <ShieldCheck className="h-8 w-8 text-primary" />
              Gerenciar Usuários
            </h1>
            <p className="text-muted-foreground">Cadastre, edite, exclua usuários e gerencie permissões</p>
          </div>

          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button>
                <UserPlus className="mr-2 h-4 w-4" />
                Novo Usuário
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleCreateUser}>
                <DialogHeader>
                  <DialogTitle>Cadastrar Novo Usuário</DialogTitle>
                  <DialogDescription>Preencha os dados do novo colaborador.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-name">Nome Completo</Label>
                    <Input id="new-name" placeholder="Nome completo" value={newName} onChange={(e) => setNewName(e.target.value)} required maxLength={100} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-email">Email</Label>
                    <Input id="new-email" type="email" placeholder="email@empresa.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required maxLength={255} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-password">Senha</Label>
                    <Input id="new-password" type="password" placeholder="Mínimo 6 caracteres" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-cpf">CPF</Label>
                    <Input id="new-cpf" placeholder="000.000.000-00" value={newCpf} onChange={(e) => setNewCpf(formatCpf(e.target.value))} required maxLength={14} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-setor">Setor</Label>
                    <Select value={newSetorId} onValueChange={setNewSetorId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o setor" />
                      </SelectTrigger>
                      <SelectContent>
                        {setores?.filter(s => s.ativo).map((setor) => (
                          <SelectItem key={setor.id} value={setor.id}>{setor.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>Cancelar</Button>
                  <Button type="submit" disabled={creating}>
                    {creating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Criando...</> : 'Cadastrar'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Edit Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent>
            <form onSubmit={handleEditUser}>
              <DialogHeader>
                <DialogTitle>Editar Usuário</DialogTitle>
                <DialogDescription>Atualize os dados do usuário.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Nome Completo</Label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} required maxLength={100} />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} required maxLength={255} />
                </div>
                <div className="space-y-2">
                  <Label>CPF</Label>
                  <Input placeholder="000.000.000-00" value={editCpf} onChange={(e) => setEditCpf(formatCpf(e.target.value))} maxLength={14} />
                </div>
                <div className="space-y-2">
                  <Label>Setor</Label>
                  <Select value={editSetorId} onValueChange={setEditSetorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o setor" />
                    </SelectTrigger>
                    <SelectContent>
                      {setores?.filter(s => s.ativo).map((setor) => (
                        <SelectItem key={setor.id} value={setor.id}>{setor.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowEditDialog(false)}>Cancelar</Button>
                <Button type="submit" disabled={editing}>
                  {editing ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando...</> : 'Salvar'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Usuários Cadastrados
            </CardTitle>
            <CardDescription>Gerencie as permissões de cada usuário</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : !users || users.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Nenhum usuário cadastrado ainda.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Adicionar Role</TableHead>
                    <TableHead className="w-[100px]">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => {
                    const availableRoles = ASSIGNABLE_ROLES.filter(
                      (r) => !user.roles.includes(r)
                    );
                    const isSelf = user.user_id === currentUser?.id;
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.full_name}</TableCell>
                        <TableCell className="text-muted-foreground">{user.email}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {user.roles.length === 0 ? (
                              <span className="text-sm text-muted-foreground">Sem roles</span>
                            ) : (
                              user.roles.map((role) => (
                                <AlertDialog key={role}>
                                  <AlertDialogTrigger asChild>
                                    <Badge variant="secondary" className="cursor-pointer hover:bg-destructive/20 gap-1">
                                      {ROLE_LABELS[role]}
                                      <Trash2 className="h-3 w-3" />
                                    </Badge>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Remover role?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Deseja remover a role "{ROLE_LABELS[role]}" do usuário {user.full_name}?
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleRemoveRole(user.user_id, role)}>
                                        Remover
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              ))
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Select
                              value={selectedRole[user.user_id] || ''}
                              onValueChange={(val) =>
                                setSelectedRole((prev) => ({ ...prev, [user.user_id]: val }))
                              }
                            >
                              <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Selecionar role" />
                              </SelectTrigger>
                              <SelectContent>
                                {availableRoles.map((role) => (
                                  <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              size="sm"
                              disabled={!selectedRole[user.user_id] || addRole.isPending}
                              onClick={() => handleAddRole(user.user_id)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="ghost" onClick={() => openEditDialog(user)} title="Editar">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {!isSelf && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" title="Excluir">
                                    {deleting === user.user_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Esta ação é irreversível. O usuário "{user.full_name}" será permanentemente removido do sistema.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteUser(user.user_id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Excluir
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
