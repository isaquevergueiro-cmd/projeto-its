import React from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings, Bell, Palette, Shield, Moon, PanelLeftClose, LayoutGrid, Activity } from 'lucide-react';
import { useTheme } from '@/components/theme-provider'; // <-- Import do motor de tema

export default function Configuracoes() {
  const { isAdmin } = useAuth();
  const { theme, setTheme } = useTheme(); // <-- Puxando o tema atual e a função de trocar

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Configurações</h1>
          <p className="text-muted-foreground">
            Personalize sua experiência no sistema
          </p>
        </div>

        {/* Notificações */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-500" />
              Notificações
            </CardTitle>
            <CardDescription>
              Configure como você deseja receber notificações
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Novas ITs para aprovar</Label>
                <p className="text-sm text-muted-foreground">
                  Receber notificação quando houver ITs pendentes de aprovação
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <Separator className="bg-slate-100 dark:bg-slate-800" />
            <div className="flex items-center justify-between">
              <div>
                <Label>ITs aprovadas/rejeitadas</Label>
                <p className="text-sm text-muted-foreground">
                  Receber notificação sobre o status das suas ITs
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <Separator className="bg-slate-100 dark:bg-slate-800" />
            <div className="flex items-center justify-between">
              <div>
                <Label>Atualizações em ITs</Label>
                <p className="text-sm text-muted-foreground">
                  Receber notificação quando uma IT for atualizada
                </p>
              </div>
              <Switch defaultChecked />
            </div>
          </CardContent>
        </Card>

        {/* Aparência (NOVO DESIGN PREMIUM CONECTADO AO THEME PROVIDER) */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-[#0732de] dark:text-blue-400" />
              Aparência
            </CardTitle>
            <CardDescription>
              Personalize a interface do sistema para o seu estilo de trabalho
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-0">
            
            {/* TEMA: Conectado ao useTheme() */}
            <div className="flex items-center justify-between py-4">
              <div className="flex gap-3 items-center">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg">
                  <Moon className="h-4 w-4" />
                </div>
                <div>
                  <Label className="font-semibold text-sm">Tema do Sistema</Label>
                  <p className="text-xs text-muted-foreground">Escolha as cores da interface</p>
                </div>
              </div>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Claro</SelectItem>
                  <SelectItem value="dark">Escuro</SelectItem>
                  <SelectItem value="system">Padrão do Sistema</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator className="bg-slate-100 dark:bg-slate-800" />

            {/* DENSIDADE */}
            <div className="flex items-center justify-between py-4">
              <div className="flex gap-3 items-center">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg">
                  <LayoutGrid className="h-4 w-4" />
                </div>
                <div>
                  <Label className="font-semibold text-sm">Densidade de Informação</Label>
                  <p className="text-xs text-muted-foreground">Ajuste o espaçamento de tabelas e listas</p>
                </div>
              </div>
              <Select defaultValue="default">
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Padrão (Confortável)</SelectItem>
                  <SelectItem value="compact">Compacto</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator className="bg-slate-100 dark:bg-slate-800" />

            {/* SIDEBAR */}
            <div className="flex items-center justify-between py-4">
              <div className="flex gap-3 items-center">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg">
                  <PanelLeftClose className="h-4 w-4" />
                </div>
                <div>
                  <Label className="font-semibold text-sm">Sidebar Compacta</Label>
                  <p className="text-xs text-muted-foreground">Iniciar com a barra lateral recolhida</p>
                </div>
              </div>
              <Switch id="compact-sidebar" />
            </div>

            <Separator className="bg-slate-100 dark:bg-slate-800" />

            {/* ANIMAÇÕES */}
            <div className="flex items-center justify-between py-4">
              <div className="flex gap-3 items-center">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <Label className="font-semibold text-sm">Reduzir Animações</Label>
                  <p className="text-xs text-muted-foreground">Desativa transições e efeitos (Melhora performance)</p>
                </div>
              </div>
              <Switch id="reduce-animations" />
            </div>

          </CardContent>
        </Card>

        {/* Admin Settings */}
        {isAdmin && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-red-500" />
                Administração
              </CardTitle>
              <CardDescription>
                Configurações avançadas do sistema
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Aprovação automática</Label>
                  <p className="text-sm text-muted-foreground">
                    ITs de admin pulam para aprovação final
                  </p>
                </div>
                <Switch />
              </div>
              <Separator className="bg-slate-100 dark:bg-slate-800" />
              <div className="flex items-center justify-between">
                <div>
                  <Label>Versionamento obrigatório</Label>
                  <p className="text-sm text-muted-foreground">
                    Exigir descrição de alterações ao editar ITs
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}