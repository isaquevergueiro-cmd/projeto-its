import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, CheckCircle, Clock } from 'lucide-react';
import type { Aprovacao } from '@/hooks/useAprovacoes';

interface Setor {
  id: string;
  nome: string;
  cor?: string;
}

interface IntersetorialApprovalStatusProps {
  setorResponsavel: Setor;
  setorAfetado?: Setor | null;
  setoresRelacionados?: Setor[];
  aprovacoes: Aprovacao[];
  nivel: string; // the approval level to check (e.g. 'auditor')
}

export function IntersetorialApprovalStatus({
  setorResponsavel,
  setorAfetado,
  setoresRelacionados,
  aprovacoes,
  nivel,
}: IntersetorialApprovalStatusProps) {
  // Build list of all sectors that need to approve
  const setoresMap = new Map<string, Setor>();
  setoresMap.set(setorResponsavel.id, setorResponsavel);
  if (setorAfetado) {
    setoresMap.set(setorAfetado.id, setorAfetado);
  }
  setoresRelacionados?.forEach(s => setoresMap.set(s.id, s));

  const setores = Array.from(setoresMap.values());

  // Check which sectors have approved at the given level
  const approvedSetorIds = new Set(
    aprovacoes
      .filter(a => a.nivel === nivel && a.status === 'aprovado' && a.setor_id)
      .map(a => a.setor_id!)
  );

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Building2 className="h-5 w-5 text-primary" />
          Aprovação Intersetorial
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-3">
          Todos os setores envolvidos precisam aprovar esta IT.
        </p>
        <div className="space-y-2">
          {setores.map(setor => {
            const isApproved = approvedSetorIds.has(setor.id);
            return (
              <div key={setor.id} className="flex items-center gap-2">
                {isApproved ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <Clock className="h-4 w-4 text-amber-500" />
                )}
                <div
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: setor.cor || '#3B82F6' }}
                />
                <span className="text-sm font-medium">{setor.nome}</span>
                <Badge
                  variant="outline"
                  className={isApproved
                    ? 'bg-green-50 text-green-700 border-green-300 text-xs'
                    : 'bg-amber-50 text-amber-700 border-amber-300 text-xs'
                  }
                >
                  {isApproved ? 'Aprovado' : 'Pendente'}
                </Badge>
              </div>
            );
          })}
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          {approvedSetorIds.size}/{setores.length} setores aprovaram
        </div>
      </CardContent>
    </Card>
  );
}

/** Check if all involved sectors have approved */
export function allSectorsApproved(
  setorResponsavelId: string,
  setorAfetadoId: string | null | undefined,
  setoresRelacionados: { id: string }[] | undefined,
  aprovacoes: Aprovacao[],
  nivel: string,
): boolean {
  const requiredSetorIds = new Set<string>();
  requiredSetorIds.add(setorResponsavelId);
  if (setorAfetadoId) requiredSetorIds.add(setorAfetadoId);
  setoresRelacionados?.forEach(s => requiredSetorIds.add(s.id));

  const approvedSetorIds = new Set(
    aprovacoes
      .filter(a => a.nivel === nivel && a.status === 'aprovado' && a.setor_id)
      .map(a => a.setor_id!)
  );

  for (const id of requiredSetorIds) {
    if (!approvedSetorIds.has(id)) return false;
  }
  return true;
}
