import React, { useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useNotificacoes, NotificacaoDinamica } from '@/hooks/useNotificacoes';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Bell, FileText, Loader2, ArrowRight, ShieldAlert, Award, Star, Inbox } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from '@/components/ui/badge';

export default function Notificacoes() {
  const navigate = useNavigate();
  const { data: notificacoes, isLoading } = useNotificacoes();

  // Agrupando as notificações por tipo (Revisão, Auditoria, etc)
  const grupos = useMemo(() => {
    if (!notificacoes) return {};
    return notificacoes.reduce((acc, notif) => {
      if (!acc[notif.grupo]) acc[notif.grupo] = [];
      acc[notif.grupo].push(notif);
      return acc;
    }, {} as Record<string, NotificacaoDinamica[]>);
  }, [notificacoes]);

  const ICONS = {
    'Revisão': <FileText className="h-5 w-5 text-blue-500" />,
    'Auditoria': <ShieldAlert className="h-5 w-5 text-orange-500" />,
    'Qualidade': <Award className="h-5 w-5 text-purple-500" />,
    'Master': <Star className="h-5 w-5 text-yellow-500" />,
    'Minhas ITs': <Inbox className="h-5 w-5 text-rose-500" />,
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Caixa de Entrada de Ações</h1>
            <p className="text-muted-foreground">
              {notificacoes?.length || 0} instruções aguardando sua ação
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="p-4 sm:p-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : notificacoes?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="bg-muted/50 p-4 rounded-full mb-4">
                  <Bell className="h-10 w-10 text-muted-foreground/50" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Tudo limpo por aqui!</h3>
                <p className="text-muted-foreground mt-1 max-w-sm">
                  Você não tem nenhuma Instrução de Trabalho aguardando sua aprovação ou revisão no momento.
                </p>
              </div>
            ) : (
              <Accordion type="multiple" defaultValue={Object.keys(grupos)} className="w-full space-y-4">
                {Object.entries(grupos).map(([nomeGrupo, items]) => (
                  <AccordionItem value={nomeGrupo} key={nomeGrupo} className="border rounded-lg px-4 bg-card shadow-sm data-[state=open]:border-primary/50">
                    <AccordionTrigger className="hover:no-underline py-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-muted rounded-md">
                          {ICONS[nomeGrupo as keyof typeof ICONS] || <Bell className="h-5 w-5" />}
                        </div>
                        <span className="font-semibold text-lg">{nomeGrupo}</span>
                        <Badge variant="secondary" className="ml-2 bg-primary/10 text-primary hover:bg-primary/10 font-bold">
                          {items.length}
                        </Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="pt-2 pb-4">
                      <div className="flex flex-col gap-3 mt-2">
                        {items.map((notif) => (
                          <div 
                            key={notif.id} 
                            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border bg-muted/20 hover:bg-muted/50 hover:border-primary/30 transition-all"
                          >
                            <div className="space-y-1">
                              <h4 className="font-semibold text-foreground flex items-center gap-2">
                                {notif.titulo}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {notif.mensagem}
                              </p>
                              <p className="text-xs font-mono text-muted-foreground/70">
                                Última atualização: {format(new Date(notif.data), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                              </p>
                            </div>
                            <Button 
                              onClick={() => navigate(`/its/${notif.it_id}`)}
                              className="w-full sm:w-auto shrink-0 shadow-sm"
                            >
                              Avaliar Documento <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}