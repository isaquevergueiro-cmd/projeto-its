
-- Criar enum para roles de usuários (com novas roles)
CREATE TYPE public.app_role AS ENUM ('admin', 'gestor', 'qualidade', 'diretoria', 'colaborador', 'revisor', 'auditor', 'controle_qualidade', 'auditor_master');

-- Criar enum para status de ITs (com novos status)
CREATE TYPE public.it_status AS ENUM ('rascunho', 'em_revisao', 'em_auditoria', 'em_validacao_qualidade', 'em_auditoria_master', 'em_aprovacao', 'aprovada', 'publicada', 'descontinuada');

-- Criar enum para status de aprovação
CREATE TYPE public.approval_status AS ENUM ('pendente', 'aprovado', 'revisao_solicitada', 'rejeitado');

-- Criar enum para nível de aprovação (com novos níveis)
CREATE TYPE public.approval_level AS ENUM ('gestor', 'qualidade', 'diretoria', 'revisor', 'auditor', 'controle_qualidade', 'auditor_master');

-- Tabela de perfis de usuários
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de roles de usuários (separada para segurança)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

-- Tabela de setores
CREATE TABLE public.setores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  cor TEXT DEFAULT '#3B82F6',
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de processos
CREATE TABLE public.processos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  descricao TEXT,
  setor_id UUID REFERENCES public.setores(id) ON DELETE CASCADE NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela principal de Instruções de Trabalho
CREATE TABLE public.instrucoes_trabalho (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  descricao TEXT,
  conteudo TEXT,
  status it_status NOT NULL DEFAULT 'rascunho',
  versao_atual INTEGER NOT NULL DEFAULT 1,
  setor_responsavel_id UUID REFERENCES public.setores(id) NOT NULL,
  processo_id UUID REFERENCES public.processos(id),
  criado_por UUID REFERENCES auth.users(id) NOT NULL,
  motivo_descontinuacao TEXT,
  data_descontinuacao TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de versões de ITs
CREATE TABLE public.it_versoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  it_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  numero_versao INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  conteudo TEXT,
  alteracoes TEXT,
  criado_por UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de fluxo de aprovação
CREATE TABLE public.aprovacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  it_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  versao_id UUID REFERENCES public.it_versoes(id) ON DELETE CASCADE,
  nivel approval_level NOT NULL,
  status approval_status NOT NULL DEFAULT 'pendente',
  aprovador_id UUID REFERENCES auth.users(id),
  comentario TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de anexos
CREATE TABLE public.anexos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  it_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  versao_id UUID REFERENCES public.it_versoes(id) ON DELETE CASCADE,
  nome_arquivo TEXT NOT NULL,
  url TEXT NOT NULL,
  tipo_arquivo TEXT,
  tamanho_bytes BIGINT,
  criado_por UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de notificações
CREATE TABLE public.notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  tipo TEXT NOT NULL,
  lida BOOLEAN NOT NULL DEFAULT false,
  it_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela para relacionar ITs com múltiplos setores
CREATE TABLE public.it_setores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  it_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  setor_id UUID REFERENCES public.setores(id) ON DELETE CASCADE NOT NULL,
  UNIQUE (it_id, setor_id)
);

-- Tabela para dependências entre ITs
CREATE TABLE public.it_dependencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  it_origem_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  it_destino_id UUID REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE NOT NULL,
  tipo_relacao TEXT DEFAULT 'depende_de',
  UNIQUE (it_origem_id, it_destino_id)
);

-- Inserir setores iniciais
INSERT INTO public.setores (nome, descricao, cor) VALUES
  ('AIONS', 'Setor AIONS', '#6366F1'),
  ('Comercial', 'Setor Comercial', '#22C55E'),
  ('Compras', 'Setor de Compras', '#F59E0B'),
  ('Contábil/Fiscal', 'Setor Contábil e Fiscal', '#EC4899'),
  ('Contratos', 'Setor de Contratos', '#8B5CF6'),
  ('DP', 'Departamento Pessoal', '#14B8A6'),
  ('Financeiro', 'Setor Financeiro', '#EF4444'),
  ('Marketing', 'Setor de Marketing', '#06B6D4'),
  ('SESMT', 'Segurança e Saúde do Trabalho', '#84CC16');

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.setores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instrucoes_trabalho ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_versoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aprovacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anexos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_setores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_dependencias ENABLE ROW LEVEL SECURITY;

-- Função para verificar role
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Função para verificar admin
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'admin'
  )
$$;

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers para updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_setores_updated_at BEFORE UPDATE ON public.setores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_processos_updated_at BEFORE UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_instrucoes_trabalho_updated_at BEFORE UPDATE ON public.instrucoes_trabalho FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_aprovacoes_updated_at BEFORE UPDATE ON public.aprovacoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies para profiles
CREATE POLICY "Usuários podem ver todos os profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuários podem atualizar próprio profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Usuários podem inserir próprio profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- RLS Policies para user_roles
CREATE POLICY "Usuários autenticados podem ver roles" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins podem inserir roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "Admins podem deletar roles" ON public.user_roles FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- RLS Policies para setores
CREATE POLICY "Usuários autenticados podem ver setores" ON public.setores FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins podem gerenciar setores" ON public.setores FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- RLS Policies para processos
CREATE POLICY "Usuários autenticados podem ver processos" ON public.processos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins podem gerenciar processos" ON public.processos FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- RLS Policies para instrucoes_trabalho
CREATE POLICY "Usuários autenticados podem ver ITs" ON public.instrucoes_trabalho FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuários autenticados podem criar ITs" ON public.instrucoes_trabalho FOR INSERT TO authenticated WITH CHECK (auth.uid() = criado_por);
CREATE POLICY "Usuários autorizados podem atualizar ITs" ON public.instrucoes_trabalho FOR UPDATE TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR auth.uid() = criado_por
    OR public.has_role(auth.uid(), 'revisor')
    OR public.has_role(auth.uid(), 'auditor')
    OR public.has_role(auth.uid(), 'controle_qualidade')
    OR public.has_role(auth.uid(), 'auditor_master')
  );
CREATE POLICY "Admins podem deletar ITs" ON public.instrucoes_trabalho FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- RLS Policies para it_versoes
CREATE POLICY "Usuários autenticados podem ver versões" ON public.it_versoes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuários autenticados podem criar versões" ON public.it_versoes FOR INSERT TO authenticated WITH CHECK (auth.uid() = criado_por);

-- RLS Policies para aprovacoes
CREATE POLICY "Usuários autenticados podem ver aprovações" ON public.aprovacoes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuários autenticados podem criar aprovações" ON public.aprovacoes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Aprovadores podem atualizar aprovações" ON public.aprovacoes FOR UPDATE TO authenticated
  USING (
    auth.uid() = aprovador_id
    OR public.is_admin(auth.uid())
    OR public.has_role(auth.uid(), 'revisor')
    OR public.has_role(auth.uid(), 'auditor')
    OR public.has_role(auth.uid(), 'controle_qualidade')
    OR public.has_role(auth.uid(), 'auditor_master')
  );

-- RLS Policies para anexos
CREATE POLICY "Usuários autenticados podem ver anexos" ON public.anexos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuários autenticados podem criar anexos" ON public.anexos FOR INSERT TO authenticated WITH CHECK (auth.uid() = criado_por);
CREATE POLICY "Admins podem deletar anexos" ON public.anexos FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- RLS Policies para notificacoes
CREATE POLICY "Usuários podem ver próprias notificações" ON public.notificacoes FOR SELECT TO authenticated USING (auth.uid() = usuario_id);
CREATE POLICY "Sistema pode criar notificações" ON public.notificacoes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Usuários podem atualizar próprias notificações" ON public.notificacoes FOR UPDATE TO authenticated USING (auth.uid() = usuario_id);

-- RLS Policies para it_setores
CREATE POLICY "Usuários autenticados podem ver it_setores" ON public.it_setores FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins podem gerenciar it_setores" ON public.it_setores FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- RLS Policies para it_dependencias
CREATE POLICY "Usuários autenticados podem ver dependências" ON public.it_dependencias FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins podem gerenciar dependências" ON public.it_dependencias FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Criar bucket para anexos
INSERT INTO storage.buckets (id, name, public) VALUES ('anexos', 'anexos', true);

-- Políticas de storage
CREATE POLICY "Usuários autenticados podem ver anexos storage" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'anexos');
CREATE POLICY "Usuários autenticados podem fazer upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'anexos');
CREATE POLICY "Admins podem deletar anexos storage" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'anexos' AND public.is_admin(auth.uid()));
