-- =============================================================
-- RAG VETORIAL: Busca unificada de documentos por similaridade
-- Funciona para processos E instrucoes_trabalho ao mesmo tempo
-- =============================================================
CREATE OR REPLACE FUNCTION public.match_documentos(
  query_embedding vector(768),
  match_threshold float DEFAULT 0.70,
  match_count int DEFAULT 5,
  filtro_tipo text DEFAULT 'todos'   -- 'processos' | 'instrucoes_trabalho' | 'todos'
)
RETURNS TABLE (
  id uuid,
  documento_id uuid,
  tipo_documento text,
  titulo text,
  conteudo text,
  similarity float
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    de.id,
    de.documento_id,
    de.tipo_documento,
    de.titulo,
    de.conteudo,
    1 - (de.embedding <=> query_embedding) AS similarity
  FROM public.documentos_embeddings de
  WHERE
    (filtro_tipo = 'todos' OR de.tipo_documento = filtro_tipo)
    AND (1 - (de.embedding <=> query_embedding)) >= match_threshold
  ORDER BY de.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- =============================================================
-- RAG DE GRAFO: Busca filhos/vizinhos de um processo por N niveis
-- Retorna toda a cadeia conectada ao processo informado
-- =============================================================
CREATE OR REPLACE FUNCTION public.get_graph_context(
  root_processo_id uuid,
  max_depth int DEFAULT 3
)
RETURNS TABLE (
  id uuid,
  nome text,
  descricao text,
  setor_nome text,
  status text,
  nivel_criticidade text,
  depth int
)
LANGUAGE sql
STABLE
AS $$
  WITH RECURSIVE cadeia AS (
    -- Nó raiz
    SELECT
      p.id,
      p.nome,
      p.descricao,
      s.nome AS setor_nome,
      p.status,
      p.nivel_criticidade::text,
      0 AS depth
    FROM public.processos p
    LEFT JOIN public.setores s ON s.id = p.setor_id
    WHERE p.id = root_processo_id

    UNION ALL

    -- Vizinhos: processos que têm processo_anterior_id ou processo_proximo_id ligado
    SELECT
      p2.id,
      p2.nome,
      p2.descricao,
      s2.nome AS setor_nome,
      p2.status,
      p2.nivel_criticidade::text,
      c.depth + 1
    FROM public.processos p2
    LEFT JOIN public.setores s2 ON s2.id = p2.setor_id
    INNER JOIN cadeia c ON (
      p2.processo_anterior_id = c.id
      OR p2.processo_proximo_id = c.id
    )
    WHERE c.depth < max_depth
  )
  SELECT DISTINCT ON (id) * FROM cadeia ORDER BY id, depth;
$$;

-- =============================================================
-- RAG DE GRAFO: Detectar redundâncias globais entre processos
-- Retorna pares de processos com embeddings muito similares
-- =============================================================
CREATE OR REPLACE FUNCTION public.detectar_redundancias(
  similarity_threshold float DEFAULT 0.88,
  max_results int DEFAULT 20
)
RETURNS TABLE (
  processo_a_id uuid,
  processo_a_nome text,
  processo_b_id uuid,
  processo_b_nome text,
  similarity float
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    a.documento_id AS processo_a_id,
    a.titulo        AS processo_a_nome,
    b.documento_id  AS processo_b_id,
    b.titulo        AS processo_b_nome,
    1 - (a.embedding <=> b.embedding) AS similarity
  FROM public.documentos_embeddings a
  JOIN public.documentos_embeddings b
    ON a.tipo_documento = b.tipo_documento
    AND a.documento_id < b.documento_id   -- evita pares duplicados
  WHERE
    (1 - (a.embedding <=> b.embedding)) >= similarity_threshold
  ORDER BY similarity DESC
  LIMIT max_results;
$$;
