import React, { useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNotificacoes, useUnreadNotificacoesCount, NotificacaoDinamica } from '@/hooks/useNotificacoes';
import { ROLE_LABELS } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Bell, Search, LogOut, User, Settings, Loader2, FileText, ShieldAlert, Award, Star, Inbox, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface HeaderProps {
  onSearch?: (term: string) => void;
}

export function Header({ onSearch }: HeaderProps) {
  const { profile, signOut, roles, isAdmin } = useAuth();
  const { data: notificacoes, isLoading: loadingNotifs } = useNotificacoes();
  const { data: unreadCount } = useUnreadNotificacoesCount();
  const navigate = useNavigate();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'U';

  const primaryRole = roles.length > 0 ? ROLE_LABELS[roles[0]] : (isAdmin ? 'Administrador' : 'Usuário');

  const grupos = useMemo(() => {
    if (!notificacoes) return {};
    return notificacoes.reduce((acc, notif) => {
      if (!acc[notif.grupo]) acc[notif.grupo] = [];
      acc[notif.grupo].push(notif);
      return acc;
    }, {} as Record<string, NotificacaoDinamica[]>);
  }, [notificacoes]);

  const ICONS = {
    'Revisão': <FileText className="h-4 w-4 text-blue-500" />,
    'Auditoria': <ShieldAlert className="h-4 w-4 text-orange-500" />,
    'Qualidade': <Award className="h-4 w-4 text-purple-500" />,
    'Master': <Star className="h-4 w-4 text-yellow-500" />,
    'Minhas ITs': <Inbox className="h-4 w-4 text-rose-500" />,
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-card px-6">
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" placeholder="Buscar ITs..." className="pl-9" onChange={(e) => onSearch?.(e.target.value)} />
      </div>

      <div className="flex items-center gap-4">
        
        {/* POPOVER: O redirecionamento chato acabou aqui! */}
        <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
          <PopoverTrigger asChild>
            {/* Removemos o onClick={() => navigate()} que existia na sua versão */}
            <Button variant="ghost" size="icon" className="relative cursor-pointer">
              <Bell className="h-5 w-5" />
              {(unreadCount ?? 0) > 0 && (
                <Badge variant="destructive" className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center">
                  {unreadCount}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[380px] p-0 shadow-xl border-muted">
            <div className="flex items-center justify-between p-4 border-b bg-muted/20">
              <span className="font-semibold text-sm">Notificações</span>
              <Badge variant="secondary" className="text-xs">{unreadCount} pendentes</Badge>
            </div>
            
            <ScrollArea className="h-[400px]">
              {loadingNotifs ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : !notificacoes || notificacoes.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                  <Bell className="h-8 w-8 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium">Tudo limpo!</p>
                  <p className="text-xs text-muted-foreground mt-1">Nenhuma ação necessária no momento.</p>
                </div>
              ) : (
                <Accordion type="multiple" defaultValue={Object.keys(grupos)} className="w-full">
                  {Object.entries(grupos).map(([nomeGrupo, items]) => (
                    <AccordionItem value={nomeGrupo} key={nomeGrupo} className="border-b-0 border-t first:border-t-0 px-2">
                      <AccordionTrigger className="hover:no-underline py-3 px-2 text-sm">
                        <div className="flex items-center gap-2">
                          {ICONS[nomeGrupo as keyof typeof ICONS]}
                          <span className="font-semibold">{nomeGrupo}</span>
                          <span className="text-xs text-muted-foreground ml-1">({items.length})</span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-3 px-2">
                        <div className="flex flex-col gap-2">
                          {items.map((notif) => (
                            <div 
                              key={notif.id} 
                              className="group flex flex-col gap-2 p-3 rounded-md bg-muted/30 hover:bg-primary/5 border border-transparent hover:border-primary/20 transition-all cursor-pointer"
                              onClick={() => {
                                setIsPopoverOpen(false);
                                navigate(`/its/${notif.it_id}`);
                              }}
                            >
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-foreground leading-tight">{notif.titulo}</p>
                                <p className="text-xs text-muted-foreground line-clamp-2">{notif.mensagem}</p>
                                <p className="text-[10px] text-muted-foreground/70">
                                  {format(new Date(notif.data), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                                </p>
                              </div>
                              <div className="flex items-center text-xs text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                Acessar Documento <ArrowRight className="ml-1 h-3 w-3" />
                              </div>
                            </div>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </ScrollArea>
          </PopoverContent>
        </Popover>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={profile?.avatar_url} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials}</AvatarFallback>
              </Avatar>
              <div className="hidden text-left md:block">
                <p className="text-sm font-medium">{profile?.full_name}</p>
                <p className="text-xs text-muted-foreground">{primaryRole}</p>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Minha Conta</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/perfil')}><User className="mr-2 h-4 w-4" /> Perfil</DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/configuracoes')}><Settings className="mr-2 h-4 w-4" /> Configurações</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="text-destructive"><LogOut className="mr-2 h-4 w-4" /> Sair</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}