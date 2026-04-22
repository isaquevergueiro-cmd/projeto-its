# Especificação Detalhada - AgenteIA.tsx

**Documento de Análise Completa**  
*Data: 12 de Março de 2026*  
*Arquivo: `src/pages/AgenteIA.tsx`*

---

## 📋 Sumário Executivo

O arquivo `AgenteIA.tsx` é uma página React que implementa um **assistente de IA conversacional** especializado no Sistema de Qualidade. Funciona como um chatbot que:
- Analisa Processos e Instruções de Trabalho (ITs) da empresa
- Usa a API Google Gemini para gerar respostas contextualizadas
- Controla acesso por função de usuário e setor
- Permite filtragem de documentos antes de enviar ao contexto da IA

---

## 1. PROPÓSITO E FUNCIONALIDADE

### Objetivo Principal
Centralizar acesso a um assistente de IA que fornece análises e recomendações baseadas nos dados corporativos do Sistema de Qualidade.

### Funcionalidades Principais
1. **Chat Conversacional** - Interface de mensagens user-friendly
2. **Contexto Dinâmico** - Usuário seleciona quais documentos a IA deve considerar
3. **Controle de Acesso** - Diferentes tipos de usuários veem diferentes documentos
4. **Filtros Avançados** - Filtrar por tipo (setorial/intersetorial) e por setor
5. **Histórico de Sessão** - Mantém conversas na sessão do usuário
6. **Integração Gemini** - Usa modelo `gemini-3.1-flash-lite-preview`

---

## 2. ESTRUTURA TÉCNICA

### 2.1 Imports Principais

| Origem | Componente/Hook | Uso |
|--------|-----------------|-----|
| `@/components/layout/MainLayout` | `MainLayout` | Wrapper que envolve todo o layout (Sidebar + Header) |
| `@/components/ui/button` | `Button` | Botões reutilizáveis do sistema |
| `@/components/ui/textarea` | `Textarea` | Input de texto multilinha |
| `@/components/ui/badge` | `Badge` | Indicadores/labels visuais |
| `@/components/ui/dialog` | `Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter` | Modal de seleção de contexto |
| `@/components/ui/scroll-area` | `ScrollArea` | Área rolável estilizada |
| `@/integrations/supabase/client` | `supabase` | Cliente Supabase autenticado |
| `@google/generative-ai` | `GoogleGenerativeAI` | SDK da Google Gemini |
| `lucide-react` | Icons | Ícones SVG reutilizáveis |

### 2.2 Ícones Utilizados (lucide-react)
- `Bot` - Avatar da IA
- `User` - Avatar do usuário
- `Send` - Botão enviar
- `Plus` - Nova análise
- `MessageSquare` - Histórico
- `Settings2` - Configurações de contexto
- `FileText` - Instruções de Trabalho
- `FolderCog` - Processos
- `CheckCircle2` - Indicador de seleção
- `Loader2` - Spinner de carregamento
- `Filter` - Filtro de setores

---

## 3. ESTADO COMPONENTE (STATE MANAGEMENT)

### 3.1 Estados de Mensagem
```typescript
const [messages, setMessages] = useState<Message[]>([
  { id: '1', role: 'ai', content: 'Olá! Eu sou o seu Agente de I.A...' }
]);

Type Message = {
  id: string;           // Identificador único (timestamp)
  role: 'user' | 'ai';  // Quem enviou
  content: string;      // Conteúdo da mensagem
}
```

**Propósito**: Armazena o histórico de conversas na sessão atual.

### 3.2 Estados de Autenticação
```typescript
const [userRole, setUserRole] = useState<string>('colaborador');
const [userSector, setUserSector] = useState<string | null>(null);
const [sectors, setSectors] = useState<any[]>([]);
```

**Propósito**: Determina permissões e quais dados o usuário pode acessar.

### 3.3 Estados de Filtros (UI)
```typescript
const [viewType, setViewType] = useState<ViewType>('todos');
// 'setorial' | 'intersetorial' | 'todos'

const [selectedFilterSectors, setSelectedFilterSectors] = useState<string[]>([]);
```

**Propósito**: Controla que tipo de documentos aparecem na lista de seleção.

### 3.4 Estados de Dados (Cache)
```typescript
const [processosAtivos, setProcessosAtivos] = useState<any[]>([]);
const [itsAtivas, setItsAtivas] = useState<any[]>([]);
```

**Propósito**: Armazena documentos carregados do Supabase após aplicar filtros de acesso.

### 3.5 Estados de Contexto (Para IA)
```typescript
const [selectedProcessos, setSelectedProcessos] = useState<string[]>([]);
const [selectedITs, setSelectedITs] = useState<string[]>([]);
```

**Propósito**: O que será enviado à IA (seleção do usuário no modal).

### 3.6 Estados de UI
```typescript
const [isLoading, setIsLoading] = useState(false);        // Aguardando resposta da IA
const [isLoadingData, setIsLoadingData] = useState(false); // Buscando dados Supabase
const [isContextModalOpen, setIsContextModalOpen] = useState(false); // Modal
```

**Propósito**: Controla spinners e estados visuais.

### 3.7 Variável Computada
```typescript
const isHighLevel = ['admin', 'auditor_master', 'controle_qualidade'].includes(userRole);
```

**Propósito**: Determina se o usuário tem acesso sem filtro de setor.

---

## 4. LÓGICA DE NEGÓCIO

### 4.1 Autorização por Função (Line 32)

```typescript
const isHighLevel = ['admin', 'auditor_master', 'controle_qualidade'].includes(userRole);
```

**Regra de Acesso:**
- **Usuários de alto nível** (`isHighLevel = true`): Veem TODOS os documentos sem restrição de setor
- **Usuários operacionais** (`isHighLevel = false`): Veem apenas documentos relacionados ao seu setor

---

### 4.2 Ciclo de Autenticação (Lines 42-56)

**useEffect #1** - Executa 1 vez ao montar componente:

```
Passo 1: Carrega sessão do Supabase Auth
  → await supabase.auth.getUser()
  
Passo 2: Busca user_roles
  → Determina função do usuário (admin, gestor, etc)
  
Passo 3: Busca profiles
  → Obtém setor_id do usuário
  
Passo 4: Carrega array de setores
  → Para usar nos filtros da UI
```

**Código:**
```typescript
useEffect(() => {
  const initAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('setor_id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      setUserRole(roleData?.role || 'colaborador');
      setUserSector(profile?.setor_id || null);

      const { data: s } = await supabase
        .from('setores')
        .select('id, nome')
        .order('nome');
      if (s) setSectors(s);
    }
  };
  initAuth();
}, []);
```

---

### 4.3 Filtragem de Documentos (Lines 58-103)

**useEffect #2** - Executa quando mudam: `[userRole, userSector, viewType, selectedFilterSectors, isHighLevel]`

**3 Camadas de Filtro aplicadas sequencialmente:**

#### Camada 1: Acesso por Função
```typescript
// REGRA DE ACESSO: Trava para os níveis operacionais
if (!isHighLevel && userSector) {
  pQuery = pQuery.or(
    `setor_id.eq.${userSector},setor_afetado_ids.cs.{"${userSector}"}`
  );
  iQuery = iQuery.or(
    `setor_responsavel_id.eq.${userSector},setor_afetado_id.eq.${userSector}`
  );
}
```

- Se o usuário NÃO é high-level E tem um setor definido
- Restringe a:
  - Processos onde: `setor_id = userSector` OU `setor_afetado_ids` contém `userSector`
  - ITs onde: `setor_responsavel_id = userSector` OU `setor_afetado_id = userSector`

#### Camada 2: Tipo de Visão
```typescript
// FILTRO: Tipo de Visão
if (viewType === 'setorial') {
  pQuery = pQuery.eq('intersetorial', false);
  iQuery = iQuery.eq('intersetorial', false);
} else if (viewType === 'intersetorial') {
  pQuery = pQuery.eq('intersetorial', true);
  iQuery = iQuery.eq('intersetorial', true);
}
```

- `setorial`: Apenas documentos não-intersetoriais
- `intersetorial`: Apenas documentos intersetoriais
- `todos`: Sem restrição nesta camada

#### Camada 3: Setores Selecionados (Pílulas)
```typescript
// FILTRO: Setores Selecionados nas Pílulas
if (selectedFilterSectors.length > 0) {
  finalP = finalP.filter(proc => 
    selectedFilterSectors.includes(proc.setor_id) || 
    (proc.setor_afetado_ids && proc.setor_afetado_ids.some((id: string) => 
      selectedFilterSectors.includes(id)
    ))
  );
  finalI = finalI.filter(it => 
    selectedFilterSectors.includes(it.setor_responsavel_id) || 
    (it.setor_afetado_id && selectedFilterSectors.includes(it.setor_afetado_id))
  );
}
```

- Se o usuário clicou em alguma pílula de setor
- Mantém apenas documentos que envolvem aquele setor

---

### 4.4 Integração com Google Gemini (Lines 133-167)

#### Fluxo Principal

```
handleSendMessage():
  1. Valida input (trim && !isLoading)
  2. Cria Message com role='user'
  3. Adiciona ao histórico
  4. Limpa input box
  5. Define isLoading=true
  6. Monta string de contexto
  7. Combina pergunta + contexto em prompt
  8. Envia para Gemini API
  9. Recebe resposta
  10. Adiciona Message com role='ai'
  11. Define isLoading=false
```

#### Montagem do Contexto

```typescript
let contextStr = "";
if (selectedProcessos.length > 0 || selectedITs.length > 0) {
  // PROCESSOS SELECIONADOS
  const pContext = processosAtivos
    .filter(p => selectedProcessos.includes(p.id))
    .map(p => `PROCESSO: ${p.nome}
DESCRIÇÃO: ${p.descricao || 'N/A'}
FINANCEIRO: ${p.envolve_financeiro ? 'Sim' : 'Não'}`)
    .join('\n\n');
  
  // ITS SELECIONADAS
  const itContext = itsAtivas
    .filter(it => selectedITs.includes(it.id))
    .map(it => `IT: ${it.codigo} - ${it.titulo}
OBJETIVO: ${it.objetivo || 'N/A'}
RESPONSABILIDADE: ${it.responsabilidade || 'N/A'}`)
    .join('\n\n');
  
  // COMBINAÇÃO FINAL
  contextStr = `\n\n=== CONTEXTO DA EMPRESA PARA ANÁLISE ===
${pContext}

${itContext}
====================================
Responda à pergunta do usuário utilizando OBRIGATORIAMENTE os dados do contexto acima. Se a resposta não estiver no contexto, avise o usuário.`;
}

const prompt = `${userText}${contextStr}`;
```

#### Chamada à IA

```typescript
const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
if (!apiKey) throw new Error("Chave VITE_GEMINI_API_KEY não encontrada no .env");

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-lite-preview" });

const result = await model.generateContent(prompt);
const aiResponseText = result.response.text();
```

#### Tratamento de Erros

```typescript
catch (error: any) {
  console.error("Erro no Gemini:", error);
  setMessages((prev) => [...prev, { 
    id: Date.now().toString(), 
    role: 'ai', 
    content: `🚨 Erro: ${error.message || 'Falha ao conectar com a I.A.'}` 
  }]);
} finally {
  setIsLoading(false);
}
```

---

## 5. LAYOUT DA UI

### Estrutura Visual

```
┌─────────────────────────────────────────────────────────────┐
│           HEADER (MainLayout + Header.tsx)                   │
│  - Logo + Navegação + User Profile                           │
├──────────────────┬──────────────────────────────────────────┤
│  SIDEBAR (w-72)  │       MAIN CONTENT (flex-1)              │
│                  │  ┌──────────────────────────────────────┐ │
│  - Nova Análise  │  │  CONTEXT BAR (h-14)                  │ │
│  - Histórico     │  │  "Contexto Analisado: X Processos"   │ │
│  (ScrollArea)    │  │  [Alimentar I.A button]              │ │
│                  │  ├──────────────────────────────────────┤ │
│                  │  │  CHAT AREA (flex-1 overflow-y-auto)  │ │
│                  │  │  ┌────────────────────────────────┐  │ │
│                  │  │  │ [AI Avatar] AI Message         │  │ │
│                  │  │  ├────────────────────────────────┤  │ │
│                  │  │  │    [User Avatar] User Message  │  │ │
│                  │  │  ├────────────────────────────────┤  │ │
│                  │  │  │ [Loading spinner]              │  │ │
│                  │  │  └────────────────────────────────┘  │ │
│                  │  ├──────────────────────────────────────┤ │
│                  │  │  INPUT AREA (p-4)                    │ │
│                  │  │  [Textarea] [Send Button]            │ │
│                  │  │  "A I.A cruza dados..."              │ │
│                  │  └──────────────────────────────────────┘ │
└──────────────────┴──────────────────────────────────────────┘

MODAL (Dialog) - "Alimentar I.A":
┌─────────────────────────────────────────────────────────────┐
│  DialogHeader (p-6)                                          │
│  ├─ Título: "Alimentar I.A (Contexto)"                      │
│  ├─ Descrição                                               │
│  ├─ Botões: [Setoriais] [Intersetoriais] [Visão Geral]     │
│  ├─ Pílulas de Setores (com Toggle)                        │
│  │  [Setor 1] [Setor 2] [Setor 3] [Limpar]                 │
│  ├─────────────────────────────────────────────────────────┤
│  │ DialogBody (grid grid-cols-2 gap-8)                     │
│  │                                                          │
│  │ ┌──────────────────────┬──────────────────────┐         │
│  │ │  Processos           │  Instruções Trabalho │         │
│  │ │                      │                      │         │
│  │ │ ☐ Processo 1         │ ☐ IT-001: Titulo 1   │         │
│  │ │ ☑ Processo 2         │ ☑ IT-002: Titulo 2   │         │
│  │ │ ☐ Processo 3         │ ☐ IT-003: Titulo 3   │         │
│  │ │                      │                      │         │
│  │ └──────────────────────┴──────────────────────┘         │
│  ├─────────────────────────────────────────────────────────┤
│  │ DialogFooter (p-4)                                      │
│  │ "Selecionados: 1 Processos | 2 ITs"                     │
│  │                            [Confirmar Contexto]         │
│  └─────────────────────────────────────────────────────────┘
```

### Componentes UI Utilizados

| Componente | Arquivo | Uso |
|-----------|---------|-----|
| `MainLayout` | `layout/MainLayout.tsx` | Wrapper principal |
| `Button` | `ui/button.tsx` | "Nova Análise", "Alimentar I.A", Send |
| `Textarea` | `ui/textarea.tsx` | Input de pergunta |
| `Badge` | `ui/badge.tsx` | Indicadores de contexto |
| `Dialog` | `ui/dialog.tsx` | Modal de seleção |
| `ScrollArea` | `ui/scroll-area.tsx` | Área de histórico |

---

## 6. CORRELAÇÕES COM OUTROS ARQUIVOS

### Diagrama de Dependências

```
AgenteIA.tsx (Página Principal)
│
├── Layout
│   ├── MainLayout.tsx
│   └── Sidebar.tsx (link de navegação)
│
├── Componentes UI
│   ├── button.tsx
│   ├── textarea.tsx
│   ├── badge.tsx
│   ├── dialog.tsx
│   └── scroll-area.tsx
│
├── Integrações
│   ├── supabase/client.ts (auth + queries)
│   └── supabase/types.ts (tipagem Database)
│
├── Tipos Locais
│   └── types/index.ts (AppRole, Processo, InstrucaoTrabalho, Setor)
│
├── Ícones
│   └── lucide-react (11 ícones)
│
└── Externa
    └── Google Gemini API (@google/generative-ai)
```

### Tabelas Supabase Consultadas

| Tabela | Operação | Filtros Aplicados | Campos Usados |
|--------|----------|-------------------|----------------|
| `user_roles` | SELECT | `eq('user_id', user.id)` | role |
| `profiles` | SELECT | `eq('user_id', user.id)` | setor_id |
| `setores` | SELECT | `order('nome')` | id, nome |
| `processos` | SELECT | Acesso, Tipo, Setor | id, nome, descricao, envolve_financeiro, intersetorial, setor_id, setor_afetado_ids |
| `instrucoes_trabalho` | SELECT | Acesso, Tipo, Setor | id, codigo, titulo, objetivo, responsabilidade, envolve_financeiro, intersetorial, setor_responsavel_id, setor_afetado_id |

### Arquivo Dependente

**A página AgenteIA é consumida por:**
- `App.tsx` - rota `/agente-ia`
- `Sidebar.tsx` - link de navegação

---

## 7. FLUXO DE DADOS DETALHADO

### 7.1 Fluxo de Inicialização

```
┌─────────────────────┐
│ Component Mount      │
└──────────┬──────────┘
           ↓
┌────────────────────────────────────────────────────┐
│ useEffect #1: Autenticação (Dependencies: [])      │
│                                                    │
│ Passo 1: supabase.auth.getUser()                   │
│ Passo 2: SELECT role FROM user_roles               │
│ Passo 3: SELECT setor_id FROM profiles             │
│ Passo 4: SELECT id, nome FROM setores              │
│ Resultado: setUserRole, setUserSector, setSectors  │
└──────────┬──────────────────────────────────────────┘
           ↓
        [AUTH READY]
           ↓
┌────────────────────────────────────────────────────┐
│ useEffect #2: Fetch Documentos                     │
│ Dependencies: [userRole, userSector, viewType,     │
│              selectedFilterSectors, isHighLevel]   │
│                                                    │
│ Passo 1: Query processos com filtros              │
│ Passo 2: Query instrucoes_trabalho com filtros    │
│ Passo 3: Aplicar 3 camadas de filtro              │
│ Resultado: setProcessosAtivos, setItsAtivas       │
└──────────┬──────────────────────────────────────────┘
           ↓
   [DOCUMENTOS CARREGADOS]
```

### 7.2 Fluxo de Envio de Mensagem

```
┌──────────────────────────────┐
│ User clica "Send" Button      │  OR  User pressiona Shift+Enter
└─────────────┬────────────────┘
              ↓
┌──────────────────────────────────────────────────┐
│ handleSendMessage()                              │
│                                                  │
│ 1. if (!input.trim() || isLoading) return       │
│ 2. newUserMsg = { id, role: 'user', content }   │
│ 3. setMessages(prev => [...prev, newUserMsg])   │
│ 4. setInput('')                                 │
│ 5. setIsLoading(true)                           │
└────────────┬──────────────────────────────────┘
             ↓
┌──────────────────────────────────────────────────┐
│ Montar String de Contexto                        │
│                                                  │
│ if (selectedProcessos.length > 0 ||              │
│     selectedITs.length > 0)                      │
│ {                                                │
│   pContext = processos selecionados formatados   │
│   itContext = ITs selecionadas formatadas        │
│   contextStr = template com ambos                │
│ }                                                │
└────────────┬──────────────────────────────────┘
             ↓
┌──────────────────────────────────────────────────┐
│ Google Gemini API                                │
│                                                  │
│ 1. apiKey = env VITE_GEMINI_API_KEY             │
│ 2. genAI = new GoogleGenerativeAI(apiKey)       │
│ 3. model = getGenerativeModel({                  │
│       model: "gemini-3.1-flash-lite-preview"    │
│    })                                            │
│ 4. result = await model.generateContent(prompt) │
│ 5. aiResponseText = result.response.text()      │
└────────────┬──────────────────────────────────┘
             ↓
┌──────────────────────────────────────────────────┐
│ Tratamento de Resposta                           │
│                                                  │
│ try {                                            │
│   Success: setMessages(..., { role: 'ai', ... })│
│ } catch (error) {                                │
│   Error: setMessages(..., { role: 'ai',         │
│     content: `🚨 Erro: ${error.message}`        │
│   })                                             │
│ } finally {                                      │
│   setIsLoading(false)                            │
│ }                                                │
└──────────────────────────────────────────────────┘
```

### 7.3 Fluxo de Seleção de Contexto

```
┌─────────────────────────────────┐
│ User clica "Alimentar I.A"      │
└────────────┬────────────────────┘
             ↓
┌─────────────────────────────────────────────────┐
│ setIsContextModalOpen(true)                      │
│ Modal fica visível                              │
└────────────┬────────────────────────────────────┘
             ↓
┌─────────────────────────────────────────────────┐
│ User interage com Filtros                       │
│                                                 │
│ - Clica [Setoriais/Intersetoriais/Todos]        │
│   → setViewType(...)                            │
│   → Triggers useEffect #2 (Fetch Documentos)    │
│                                                 │
│ - Clica pílula de Setor                         │
│   → toggleFilterSector(sectorId)                │
│   → Triggers useEffect #2 (Fetch Documentos)    │
└────────────┬────────────────────────────────────┘
             ↓
┌─────────────────────────────────────────────────┐
│ processosAtivos e itsAtivas são atualizados     │
│ Modal mostra documentos filtrados               │
└────────────┬────────────────────────────────────┘
             ↓
┌─────────────────────────────────────────────────┐
│ User clica em Processos/ITs                     │
│                                                 │
│ toggleSelection(id, type):                      │
│ - Se tipo = 'processo':                         │
│   setSelectedProcessos(prev =>                  │
│     prev.includes(id) ?                         │
│       prev.filter(... id) :                     │
│       [...prev, id]                             │
│   )                                             │
│ - Se tipo = 'it':                               │
│   setSelectedITs(prev => similar)               │
└────────────┬────────────────────────────────────┘
             ↓
┌─────────────────────────────────────────────────┐
│ User clica "Confirmar Contexto"                 │
│                                                 │
│ setIsContextModalOpen(false)                    │
│ selectedProcessos e selectedITs persistem       │
└────────────┬────────────────────────────────────┘
             ↓
    [CONTEXTO SALVO - Pronto para usar]
```

---

## 8. INTEGRAÇÕES EXTERNAS

### 8.1 Google Gemini

| Aspecto | Valor |
|---------|-------|
| **Modelo** | gemini-3.1-flash-lite-preview |
| **SDK** | @google/generative-ai |
| **Autenticação** | API Key (VITE_GEMINI_API_KEY) |
| **Método** | model.generateContent(prompt) |
| **Resposta** | result.response.text() |

**Vantagens deste modelo:**
- Rápido (lite/preview)
- Otimizado para tokens
- Suporta contexto estruturado

### 8.2 Supabase

| Aspecto | Valor |
|---------|-------|
| **Cliente** | @supabase/supabase-js |
| **URL** | VITE_SUPABASE_URL |
| **Key** | VITE_SUPABASE_PUBLISHABLE_KEY |
| **Auth** | JWT via localStorage |
| **Persistência** | localStorage (autoRefreshToken) |

**Tabelas utilizadas:**
- `user_roles` - Funções de usuários
- `profiles` - Dados de usuários
- `setores` - Setores da empresa
- `processos` - Dados de processos
- `instrucoes_trabalho` - ITs

### 8.3 React & Ecosystem

| Biblioteca | Versão | Uso |
|------------|--------|-----|
| React | 18.x | Framework principal |
| TypeScript | 5.x | Tipagem estática |
| Tailwind CSS | 3.x | Estilização |
| shadcn/ui | Última | Componentes base |
| lucide-react | Última | Ícones SVG |

---

## 9. SEGURANÇA & CONTROLE DE ACESSO

### 9.1 Camadas de Segurança

| Nível | Controle | Implementação | Local |
|------|----------|----------------|-------|
| **1. Autenticação** | JWT Token | Supabase Auth | `supabase.auth.getUser()` |
| **2. RBAC** | Role-based | Tabela `user_roles` | Line 48-50 |
| **3. ABAC** | Attribute-based | Filtro por `setor_id` | Lines 73-75 |
| **4. API Key** | Validação | Verifica `VITE_GEMINI_API_KEY` | Line 141 |

### 9.2 Matriz de Acesso por Função

| Função | Visão de Setores | Docs Restritos | Alto Nível |
|--------|-----------------|-----------------|-----------|
| `admin` | Todos | Não | ✅ |
| `auditor_master` | Todos | Não | ✅ |
| `controle_qualidade` | Todos | Não | ✅ |
| `gestor` | Seu setor + intersetorial | Sim | ❌ |
| `colaborador` | Seu setor | Sim | ❌ |
| `revisor` | Seu setor | Sim | ❌ |
| `qualidade` | Seu setor | Sim | ❌ |
| `diretoria` | Seu setor | Sim | ❌ |

---

## 10. REQUISITOS DE AMBIENTE

```env
# Supabase Configuration
VITE_SUPABASE_URL=https://[project-id].supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJ0eXAiOiJKV1QiLCJhbGc...

# Google Gemini Configuration
VITE_GEMINI_API_KEY=AIzaSyDxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**Como obter:**
1. **Supabase**: Painel de Projeto > Settings > API
2. **Gemini**: Google Cloud Console > APIs & Services > Credentials

---

## 11. TIPAGEM DE DADOS

### 11.1 Tipos Locais (Definidos em AgenteIA.tsx)

```typescript
// Mensagens de chat
type Message = {
  id: string;           // Timestamp em string
  role: 'user' | 'ai';  // Remetente
  content: string;      // Texto da mensagem
};

// Tipo de visualização
type ViewType = 'setorial' | 'intersetorial' | 'todos';
```

### 11.2 Tipos Importados (types/index.ts)

```typescript
// Funções de usuário
export type AppRole = 
  | 'admin'
  | 'gestor'
  | 'qualidade'
  | 'diretoria'
  | 'colaborador'
  | 'revisor'
  | 'auditor'
  | 'controle_qualidade'
  | 'auditor_master';

// Dados de Processo
export interface Processo {
  id: string;
  nome: string;
  descricao?: string;
  setor_id: string;
  nivel_criticidade: NivelCriticidade;
  intersetorial: boolean;
  setor_afetado_id?: string;
  envolve_financeiro: boolean;
  status: ProcessoStatus;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

// Dados de Instrução de Trabalho
export interface InstrucaoTrabalho {
  id: string;
  codigo: string;
  titulo: string;
  objetivo?: string;
  responsabilidade?: string;
  setor_responsavel_id: string;
  setor_afetado_id?: string;
  intersetorial: boolean;
  envolve_financeiro: boolean;
  status: ITStatus;
  versao_atual: number;
  // ... mais campos
}

// Setor
export interface Setor {
  id: string;
  nome: string;
  descricao?: string;
  cor: string;
  ativo: boolean;
}
```

---

## 12. MÉTODOS/FUNÇÕES PRINCIPAIS

### 12.1 handleSendMessage()

```typescript
const handleSendMessage = async () => {
  // Validação
  if (!input.trim() || isLoading) return;
  
  // Preparação
  const userText = input.trim();
  const newUserMsg: Message = { 
    id: Date.now().toString(), 
    role: 'user', 
    content: userText 
  };
  
  // Atualização de estado
  setMessages((prev) => [...prev, newUserMsg]);
  setInput('');
  setIsLoading(true);

  try {
    // Obtenção da API Key
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) throw new Error("Chave VITE_GEMINI_API_KEY não encontrada");
    
    // Inicialização da IA
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-3.1-flash-lite-preview" 
    });

    // Montagem de contexto
    let contextStr = "";
    if (selectedProcessos.length > 0 || selectedITs.length > 0) {
      // ... (montar contextStr)
    }

    // Envio à IA
    const prompt = `${userText}${contextStr}`;
    const result = await model.generateContent(prompt);
    const aiResponseText = result.response.text();

    // Armazenamento de resposta
    setMessages((prev) => [...prev, { 
      id: Date.now().toString(), 
      role: 'ai', 
      content: aiResponseText 
    }]);
  } catch (error: any) {
    // Tratamento de erro
    setMessages((prev) => [...prev, { 
      id: Date.now().toString(), 
      role: 'ai', 
      content: `🚨 Erro: ${error.message || 'Falha ao conectar com a I.A.'}` 
    }]);
  } finally {
    setIsLoading(false);
  }
};
```

**Parâmetros**: Nenhum (usa state)  
**Retorna**: Promise\<void\>  
**Deps**: selectedProcessos, selectedITs, processosAtivos, itsAtivas

---

### 12.2 toggleSelection()

```typescript
const toggleSelection = (id: string, type: 'processo' | 'it') => {
  if (type === 'processo') {
    setSelectedProcessos(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id]
    );
  } else {
    setSelectedITs(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id]
    );
  }
};
```

**Parâmetros**:
- `id: string` - Identificador do documento
- `type: 'processo' | 'it'` - Tipo de documento

**Retorna**: void  
**Efeito**: Adiciona ou remove de selectedProcessos/selectedITs

---

### 12.3 toggleFilterSector()

```typescript
const toggleFilterSector = (id: string) => {
  setSelectedFilterSectors(prev => 
    prev.includes(id) 
      ? prev.filter(item => item !== id) 
      : [...prev, id]
  );
};
```

**Parâmetros**:
- `id: string` - ID do setor

**Retorna**: void  
**Efeito**: Adiciona/remove setor de selectedFilterSectors (triggers useEffect #2)

---

## 13. RESUMO EXECUTIVO - CORRELAÇÕES

### Dependências da AgenteIA.tsx

```
📦 AgenteIA.tsx depende de:
├── ✅ MainLayout (layout/MainLayout.tsx) - Estrutura visual
├── ✅ 5 componentes UI (Button, Textarea, Badge, Dialog, ScrollArea)
├── ✅ Supabase (auth + 5 tabelas)
├── ✅ Google Gemini API (ProcessaIA)
├── ✅ Types (Processo, InstrucaoTrabalho, AppRole, Setor)
└── ✅ Lucide Icons (11 ícones SVG)

📊 AgenteIA.tsx é consumida por:
├── ✅ App.tsx (rota /agente-ia)
└── ✅ Sidebar.tsx (link de navegação)
```

### Importância no Sistema

Esta é uma página **crítica do sistema**, pois:

1. **Centraliza Acesso à IA**
   - Todos os usuários dependem dela para análises
   - Sem ela, a IA não é acessível

2. **Valida Permissões em Múltiplas Camadas**
   - RBAC por função
   - ABAC por setor
   - Segregação de dados sensíveis

3. **Integra Dados Corporativos com IA Externa**
   - Mapeia dados locais para contexto da IA
   - Evita enviar informações desnecessárias

4. **Requer Credenciais Críticas**
   - Google Gemini API Key
   - Supabase Auth & API Keys

5. **Oferece UX Conversacional**
   - Interface intuitiva
   - Feedback visual em tempo real
   - Tratamento de erros amigável

---

## 14. LISTA DE VERIFICAÇÃO PARA MANUTENÇÃO

- [ ] Verificar se VITE_GEMINI_API_KEY está configurada
- [ ] Verificar se Supabase está acessível
- [ ] Testar acesso com diferentes funções de usuário
- [ ] Verificar se os campos das tabelas foram atualizados
- [ ] Testar erro handling (conexão, timeouts, erros da IA)
- [ ] Monitorar tokens gastos no Gemini
- [ ] Validar que pílulas de setor filtram corretamente
- [ ] Conferir que contexto está sendo montado com campos corretos
- [ ] Testar limipar contexto (botão "Limpar")
- [ ] Verificar scroll do histórico de mensagens

---

## 15. REFERÊNCIAS E LINKS ÚTEIS

### Documentação Externa
- [Google Generative AI SDK](https://ai.google.dev/tutorials)
- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript)
- [React Hooks Documentation](https://react.dev/reference/react)
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui Components](https://ui.shadcn.com)

### Arquivos Relacionados
- `src/components/layout/MainLayout.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/integrations/supabase/client.ts`
- `src/types/index.ts`
- `src/App.tsx` (roteamento)

---

**Documento gerado em:** 12 de Março de 2026  
**Versão:** 1.0  
**Autor:** Análise Automática  
**Status:** Completo

