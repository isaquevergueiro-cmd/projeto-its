import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  FileText,
  GitBranch,
  Building2,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  FolderCog,
  Bot,
  Users
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation();
  
  // Garantimos que 'roles' seja um array para não quebrar caso o usuário não tenha permissão
  const { roles = [], isAdmin } = useAuth(); 

  // ==========================================
  // DEFINIÇÃO DOS PERFIS DE ACESSO
  // ==========================================
  const isAuditor = isAdmin || roles.includes('auditor') || roles.includes('auditor_master') || roles.includes('controle_qualidade');
  const isRevisor = roles.includes('revisor');
  
  // Se o usuário logado não é Auditor nem Revisor, o sistema o trata como o "Colaborador" base
  const isColaborador = !isAuditor && !isRevisor;

  // ==========================================
  // REGRAS DE VISUALIZAÇÃO (Conforme Regra de Negócio)
  // ==========================================
  
  // 1. Leitura Pública (Core do sistema: Todos precisam ver as ITs e Diagramas)
  const showLeituraPublica = true; 

  // 2. Dashboard, Processos e Usuários (Colaborador, Revisor e Auditor podem ver)
  const showGeral = true; 

  // 3. Gerência de IT (Colaborador e Auditor vêem. Revisor é bloqueado)
  const showGerenciaITs = isAuditor || isColaborador;

  // 4. Configurações sensíveis (IA, Setores, Configs gerais: Apenas Auditor "Pode ver tudo")
  const showSensivel = isAuditor;

  // ==========================================
  // LISTA ORDENADA DO MENU
  // ==========================================
  const allItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/', show: showGeral },
    { icon: GitBranch, label: 'Diagrama de Fluxo', path: '/diagrama', show: showLeituraPublica },
    { icon: FileText, label: 'Instruções de Trabalho', path: '/its', show: showLeituraPublica },
    { icon: Bot, label: 'Agente I.A', path: '/agente-ia', show: showSensivel },
    { icon: ShieldCheck, label: 'Gerência de ITs', path: '/gerencia-its', show: showGerenciaITs },
    { icon: FolderCog, label: 'Gerência de Processos', path: '/processos', show: showGeral },
    { icon: Building2, label: 'Setores', path: '/setores', show: showSensivel },
    { icon: Settings, label: 'Configurações', path: '/configuracoes', show: showSensivel },
    { icon: Users, label: 'Gerenciar Usuários', path: '/usuarios', show: showGeral },
  ].filter(item => item.show); // Filtra e remove da tela o que o usuário não tem acesso

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen border-r bg-card transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center justify-between border-b px-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <FileText className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-sm font-bold">Contato</h1>
              <p className="text-[10px] text-muted-foreground">Sistema de ITs</p>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-8 w-8', collapsed && 'mx-auto')}
          onClick={onToggle}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1 p-2">
        {allItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link key={item.path} to={item.path}>
              <Button
                variant={isActive ? 'secondary' : 'ghost'}
                className={cn(
                  'w-full justify-start',
                  collapsed && 'justify-center px-2'
                )}
              >
                <item.icon className={cn('h-4 w-4', !collapsed && 'mr-2')} />
                {!collapsed && <span>{item.label}</span>}
              </Button>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}