import React from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock, ShieldCheck, Award } from 'lucide-react';

interface ApprovalBadgeProps {
  nivel: string;
  status: string;
  aprovadorName?: string;
  setorName?: string;
}

export function ApprovalBadge({ nivel, status, aprovadorName, setorName }: ApprovalBadgeProps) {
  // Configuração harmonizada de cores e ícones por nível
  const configs: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
    revisor: { 
      color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800/50', 
      icon: <CheckCircle className="h-3.5 w-3.5" />, 
      label: 'Revisor' 
    },
    auditor: { 
      color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800/50', 
      icon: <ShieldCheck className="h-3.5 w-3.5" />, 
      label: 'Auditor' 
    },
    controle_qualidade: { 
      color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/50', 
      icon: <Award className="h-3.5 w-3.5" />, 
      label: 'Qualidade' 
    },
    auditor_master: { 
      color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50', 
      icon: <ShieldCheck className="h-3.5 w-3.5" />, 
      label: 'Master' 
    },
  };

  const config = configs[nivel] || { 
    color: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300', 
    icon: <Clock className="h-3.5 w-3.5" />, 
    label: nivel 
  };

  if (status === 'pendente') {
    return (
      <Badge variant="outline" className="flex items-center gap-1.5 font-medium whitespace-nowrap opacity-70">
        <Clock className="h-3.5 w-3.5" />
        Pendente ({config.label})
      </Badge>
    );
  }

  if (status === 'rejeitado') {
    return (
      <Badge variant="outline" className="flex items-center gap-1.5 font-medium whitespace-nowrap bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400 border-red-200 dark:border-red-800/50">
        <XCircle className="h-3.5 w-3.5" />
        Recusado ({config.label})
        {aprovadorName && <span className="opacity-75 font-normal ml-1">por {aprovadorName.split(' ')[0]}</span>}
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className={`flex items-center gap-1.5 font-medium whitespace-nowrap shadow-sm ${config.color}`}>
      {config.icon}
      <span>{config.label}</span>
      {aprovadorName && (
        <span className="opacity-80 font-normal ml-0.5">({aprovadorName.split(' ')[0]})</span>
      )}
      {setorName && (
        <>
          <span className="opacity-40">•</span>
          <span className="opacity-80 text-[10px] uppercase tracking-wider">{setorName}</span>
        </>
      )}
    </Badge>
  );
}