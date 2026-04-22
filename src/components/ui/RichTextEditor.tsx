import React, { useState, useRef, useCallback } from 'react';
import { useEditor, EditorContent, Editor, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  Bold, Italic, Strikethrough, List, ListOrdered, 
  Heading1, Heading2, Image as ImageIcon, Loader2 
} from 'lucide-react';
import { Button } from './button'; 

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

// 1. NOSSO COMPONENTE CUSTOMIZADO COM O BUG DE ARRASTAR CORRIGIDO
const ResizableImageNode = (props: any) => {
  const { node, updateAttributes, selected } = props;
  const imgRef = useRef<HTMLImageElement>(null);

  const handlerMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Evita que o clique de redimensionar inicie um "arrastar"
    
    const startX = e.pageX;
    const startWidth = imgRef.current?.clientWidth || 0;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const currentX = moveEvent.pageX;
      const newWidth = startWidth + (currentX - startX);
      if (newWidth > 50) {
        updateAttributes({ width: newWidth });
      }
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <NodeViewWrapper 
      className="relative inline-block max-w-full my-4 group" 
      style={{ width: node.attrs.width ? `${node.attrs.width}px` : '100%' }}
    >
      <img
        ref={imgRef}
        src={node.attrs.src}
        data-drag-handle // <-- TAG MÁGICA: Avisa o TipTap que arrastar aqui move o bloco inteiro
        draggable="true" // <-- Força a permissão de arrasto nativo no bloco
        className={`block rounded-lg shadow-sm max-w-full h-auto cursor-grab active:cursor-grabbing ${selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'border border-border'}`}
        alt="Anexo"
      />
      
      {selected && (
        <div
          onMouseDown={handlerMouseDown}
          className="absolute -bottom-2 -right-2 w-5 h-5 bg-primary border-2 border-background rounded-full cursor-se-resize shadow-md hover:scale-110 transition-transform z-10"
          title="Clique e arraste para redimensionar"
        />
      )}
    </NodeViewWrapper>
  );
};

// 2. INJETANDO NOSSO COMPONENTE NO TIPTAP COM SUPORTE A DRAG
const CustomImage = Image.extend({
  draggable: true, // <-- AVISA O TIPTAP QUE A IMAGEM PODE MUDAR DE LINHA SEM DUPLICAR
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: element => element.getAttribute('width'),
        renderHTML: attributes => {
          if (!attributes.width) return {};
          return { 
            width: attributes.width,
            style: `width: ${attributes.width}px; max-width: 100%; height: auto;`
          };
        },
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageNode);
  },
});

// 3. COMPONENTE DA BARRA DE FERRAMENTAS
const MenuBar = ({ editor, onImageUpload }: { editor: Editor | null, onImageUpload: () => void }) => {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/20 p-2 rounded-t-md">
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={editor.isActive('heading', { level: 2 }) ? 'bg-muted' : ''}>
        <Heading1 className="w-4 h-4" />
      </Button>
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={editor.isActive('heading', { level: 3 }) ? 'bg-muted' : ''}>
        <Heading2 className="w-4 h-4" />
      </Button>
      <div className="w-px h-6 bg-border mx-1" />
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={editor.isActive('bold') ? 'bg-muted' : ''}>
        <Bold className="w-4 h-4" />
      </Button>
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={editor.isActive('italic') ? 'bg-muted' : ''}>
        <Italic className="w-4 h-4" />
      </Button>
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={editor.isActive('strike') ? 'bg-muted' : ''}>
        <Strikethrough className="w-4 h-4" />
      </Button>
      <div className="w-px h-6 bg-border mx-1" />
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={editor.isActive('bulletList') ? 'bg-muted' : ''}>
        <List className="w-4 h-4" />
      </Button>
      <Button variant="ghost" size="sm" type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={editor.isActive('orderedList') ? 'bg-muted' : ''}>
        <ListOrdered className="w-4 h-4" />
      </Button>
      <div className="w-px h-6 bg-border mx-1" />
      <Button variant="ghost" size="sm" type="button" onClick={onImageUpload} title="Inserir Imagem">
        <ImageIcon className="w-4 h-4 text-primary" />
      </Button>
    </div>
  );
};

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadToSupabase = async (file: File): Promise<string | null> => {
    setIsUploading(true);
    toast({ title: 'Salvando imagem...', description: 'Enviando para a nuvem.' });
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `editor-images/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('anexos').upload(fileName, file);
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('anexos').getPublicUrl(fileName);
      return urlData.publicUrl;
    } catch (error) {
      console.error('Erro no upload:', error);
      toast({ title: 'Erro', description: 'Falha ao enviar a imagem.', variant: 'destructive' });
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      CustomImage.configure({
        inline: false, 
      }),
      Placeholder.configure({
        placeholder: placeholder || 'Comece a digitar ou cole uma imagem aqui...',
      }),
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'min-h-[300px] p-4 focus:outline-none text-foreground bg-background prose prose-sm sm:prose-base dark:prose-invert max-w-none',
      },
      handlePaste: (view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find(item => item.type.startsWith('image'));
        if (imageItem) {
          event.preventDefault();
          const file = imageItem.getAsFile();
          if (file) {
            uploadToSupabase(file).then(url => {
              if (url) {
                const { schema } = view.state;
                const node = schema.nodes.image.create({ src: url });
                const transaction = view.state.tr.replaceSelectionWith(node);
                view.dispatch(transaction);
              }
            });
          }
          return true;
        }
        return false;
      },
      handleDrop: (view, event, slice, moved) => {
        // Só faz upload se a imagem veio de FORA do editor (ex: desktop)
        if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith('image')) {
            event.preventDefault();
            uploadToSupabase(file).then(url => {
              if (url) {
                const { schema } = view.state;
                const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY });
                const node = schema.nodes.image.create({ src: url });
                if (coordinates) {
                  const transaction = view.state.tr.insert(coordinates.pos, node);
                  view.dispatch(transaction);
                }
              }
            });
            return true;
          }
        }
        return false;
      }
    },
  });

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editor) {
      const url = await uploadToSupabase(file);
      if (url) {
        editor.chain().focus().setImage({ src: url }).run();
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="relative border border-border rounded-md overflow-hidden bg-background">
      <MenuBar editor={editor} onImageUpload={() => fileInputRef.current?.click()} />
      
      <input 
        type="file" 
        accept="image/*" 
        ref={fileInputRef} 
        onChange={handleFileInput} 
        className="hidden" 
      />

      <EditorContent editor={editor} />

      {isUploading && (
        <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center z-10">
          <div className="flex items-center gap-2 bg-card p-3 rounded-lg shadow-lg border border-border">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="text-sm font-medium">Processando imagem...</span>
          </div>
        </div>
      )}
    </div>
  );
}