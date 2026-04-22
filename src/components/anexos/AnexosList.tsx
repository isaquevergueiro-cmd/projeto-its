import React from 'react';
import { FileText, Image, Download, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import type { Anexo } from '@/types';
import { formatFileSize } from '@/hooks/useAnexos';

interface AnexosListProps {
  anexos: Anexo[];
  onDelete?: (anexo: Anexo) => void;
  isDeleting?: boolean;
  canDelete?: boolean;
}

export function AnexosList({
  anexos,
  onDelete,
  isDeleting = false,
  canDelete = false,
}: AnexosListProps) {
  if (anexos.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <FileText className="mx-auto h-12 w-12 mb-2 opacity-50" />
        <p>Nenhum anexo adicionado</p>
      </div>
    );
  }

  const getFileIcon = (tipo: string | undefined) => {
    if (tipo?.startsWith('image/')) {
      return <Image className="h-8 w-8 text-blue-500" />;
    }
    return <FileText className="h-8 w-8 text-red-500" />;
  };

  const isImage = (tipo: string | undefined) => tipo?.startsWith('image/');

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {anexos.map((anexo) => (
        <div
          key={anexo.id}
          className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border"
        >
          {isImage(anexo.tipo_arquivo) ? (
            <a
              href={anexo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <img
                src={anexo.url}
                alt={anexo.nome_arquivo}
                className="h-16 w-16 object-cover rounded border"
              />
            </a>
          ) : (
            <div className="shrink-0 h-16 w-16 flex items-center justify-center bg-muted rounded border">
              {getFileIcon(anexo.tipo_arquivo)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" title={anexo.nome_arquivo}>
              {anexo.nome_arquivo}
            </p>
            <p className="text-xs text-muted-foreground">
              {anexo.tamanho_bytes ? formatFileSize(anexo.tamanho_bytes) : 'Tamanho desconhecido'}
            </p>
            <div className="flex items-center gap-1 mt-2">
              <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                <a href={anexo.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 mr-1" />
                  Abrir
                </a>
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                <a href={anexo.url} download={anexo.nome_arquivo}>
                  <Download className="h-3.5 w-3.5 mr-1" />
                  Baixar
                </a>
              </Button>
              {canDelete && onDelete && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:text-destructive"
                      disabled={isDeleting}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir anexo?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Tem certeza que deseja excluir "{anexo.nome_arquivo}"? Esta ação não pode ser desfeita.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDelete(anexo)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
