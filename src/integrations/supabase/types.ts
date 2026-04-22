export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      anexos: {
        Row: {
          created_at: string
          criado_por: string
          id: string
          it_id: string
          nome_arquivo: string
          tamanho_bytes: number | null
          tipo_arquivo: string | null
          url: string
          versao_id: string | null
        }
        Insert: {
          created_at?: string
          criado_por: string
          id?: string
          it_id: string
          nome_arquivo: string
          tamanho_bytes?: number | null
          tipo_arquivo?: string | null
          url: string
          versao_id?: string | null
        }
        Update: {
          created_at?: string
          criado_por?: string
          id?: string
          it_id?: string
          nome_arquivo?: string
          tamanho_bytes?: number | null
          tipo_arquivo?: string | null
          url?: string
          versao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anexos_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anexos_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "it_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      aprovacoes: {
        Row: {
          aprovador_id: string | null
          comentario: string | null
          created_at: string
          id: string
          it_id: string
          nivel: Database["public"]["Enums"]["approval_level"]
          setor_id: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
          versao_id: string | null
        }
        Insert: {
          aprovador_id?: string | null
          comentario?: string | null
          created_at?: string
          id?: string
          it_id: string
          nivel: Database["public"]["Enums"]["approval_level"]
          setor_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          versao_id?: string | null
        }
        Update: {
          aprovador_id?: string | null
          comentario?: string | null
          created_at?: string
          id?: string
          it_id?: string
          nivel?: Database["public"]["Enums"]["approval_level"]
          setor_id?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          versao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aprovacoes_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacoes_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "it_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      instrucoes_trabalho: {
        Row: {
          aplicacao: string | null
          codigo: string
          consideracoes_finais: string | null
          conteudo: string | null
          created_at: string
          criado_por: string
          data_descontinuacao: string | null
          descricao: string | null
          descricao_impacto_intersetorial: string | null
          id: string
          intersetorial: boolean
          motivo_descontinuacao: string | null
          nivel_criticidade: Database["public"]["Enums"]["nivel_criticidade"]
          objetivo: string | null
          passo_a_passo: string | null
          processo_id: string | null
          responsabilidade: string | null
          setor_afetado_id: string | null
          setor_responsavel_id: string
          status: Database["public"]["Enums"]["it_status"]
          titulo: string
          updated_at: string
          versao_atual: number
        }
        Insert: {
          aplicacao?: string | null
          codigo: string
          consideracoes_finais?: string | null
          conteudo?: string | null
          created_at?: string
          criado_por: string
          data_descontinuacao?: string | null
          descricao?: string | null
          descricao_impacto_intersetorial?: string | null
          id?: string
          intersetorial?: boolean
          motivo_descontinuacao?: string | null
          nivel_criticidade?: Database["public"]["Enums"]["nivel_criticidade"]
          objetivo?: string | null
          passo_a_passo?: string | null
          processo_id?: string | null
          responsabilidade?: string | null
          setor_afetado_id?: string | null
          setor_responsavel_id: string
          status?: Database["public"]["Enums"]["it_status"]
          titulo: string
          updated_at?: string
          versao_atual?: number
        }
        Update: {
          aplicacao?: string | null
          codigo?: string
          consideracoes_finais?: string | null
          conteudo?: string | null
          created_at?: string
          criado_por?: string
          data_descontinuacao?: string | null
          descricao?: string | null
          descricao_impacto_intersetorial?: string | null
          id?: string
          intersetorial?: boolean
          motivo_descontinuacao?: string | null
          nivel_criticidade?: Database["public"]["Enums"]["nivel_criticidade"]
          objetivo?: string | null
          passo_a_passo?: string | null
          processo_id?: string | null
          responsabilidade?: string | null
          setor_afetado_id?: string | null
          setor_responsavel_id?: string
          status?: Database["public"]["Enums"]["it_status"]
          titulo?: string
          updated_at?: string
          versao_atual?: number
        }
        Relationships: [
          {
            foreignKeyName: "instrucoes_trabalho_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instrucoes_trabalho_setor_afetado_id_fkey"
            columns: ["setor_afetado_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instrucoes_trabalho_setor_responsavel_id_fkey"
            columns: ["setor_responsavel_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      it_dependencias: {
        Row: {
          id: string
          it_destino_id: string
          it_origem_id: string
          tipo_relacao: string | null
        }
        Insert: {
          id?: string
          it_destino_id: string
          it_origem_id: string
          tipo_relacao?: string | null
        }
        Update: {
          id?: string
          it_destino_id?: string
          it_origem_id?: string
          tipo_relacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "it_dependencias_it_destino_id_fkey"
            columns: ["it_destino_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_dependencias_it_origem_id_fkey"
            columns: ["it_origem_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
        ]
      }
      it_setores: {
        Row: {
          descricao_impacto: string | null
          id: string
          it_id: string
          setor_id: string
        }
        Insert: {
          descricao_impacto?: string | null
          id?: string
          it_id: string
          setor_id: string
        }
        Update: {
          descricao_impacto?: string | null
          id?: string
          it_id?: string
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "it_setores_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      it_versoes: {
        Row: {
          alteracoes: string | null
          aplicacao: string | null
          consideracoes_finais: string | null
          conteudo: string | null
          created_at: string
          criado_por: string
          descricao: string | null
          id: string
          it_id: string
          numero_versao: number
          objetivo: string | null
          passo_a_passo: string | null
          responsabilidade: string | null
          titulo: string
        }
        Insert: {
          alteracoes?: string | null
          aplicacao?: string | null
          consideracoes_finais?: string | null
          conteudo?: string | null
          created_at?: string
          criado_por: string
          descricao?: string | null
          id?: string
          it_id: string
          numero_versao: number
          objetivo?: string | null
          passo_a_passo?: string | null
          responsabilidade?: string | null
          titulo: string
        }
        Update: {
          alteracoes?: string | null
          aplicacao?: string | null
          consideracoes_finais?: string | null
          conteudo?: string | null
          created_at?: string
          criado_por?: string
          descricao?: string | null
          id?: string
          it_id?: string
          numero_versao?: number
          objetivo?: string | null
          passo_a_passo?: string | null
          responsabilidade?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "it_versoes_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes: {
        Row: {
          created_at: string
          id: string
          it_id: string | null
          lida: boolean
          mensagem: string
          tipo: string
          titulo: string
          usuario_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          it_id?: string | null
          lida?: boolean
          mensagem: string
          tipo: string
          titulo: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          id?: string
          it_id?: string | null
          lida?: boolean
          mensagem?: string
          tipo?: string
          titulo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
        ]
      }
      processos: {
        Row: {
          aprovado_por: string | null
          ativo: boolean
          comentario_aprovacao: string | null
          created_at: string
          data_aprovacao: string | null
          descricao: string | null
          descricao_responsabilidades: string | null
          envolve_financeiro: boolean
          id: string
          intersetorial: boolean
          nivel_criticidade: Database["public"]["Enums"]["nivel_criticidade"]
          nome: string
          setor_afetado_id: string | null
          setor_id: string
          status: string
          updated_at: string
        }
        Insert: {
          aprovado_por?: string | null
          ativo?: boolean
          comentario_aprovacao?: string | null
          created_at?: string
          data_aprovacao?: string | null
          descricao?: string | null
          descricao_responsabilidades?: string | null
          envolve_financeiro?: boolean
          id?: string
          intersetorial?: boolean
          nivel_criticidade?: Database["public"]["Enums"]["nivel_criticidade"]
          nome: string
          setor_afetado_id?: string | null
          setor_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          aprovado_por?: string | null
          ativo?: boolean
          comentario_aprovacao?: string | null
          created_at?: string
          data_aprovacao?: string | null
          descricao?: string | null
          descricao_responsabilidades?: string | null
          envolve_financeiro?: boolean
          id?: string
          intersetorial?: boolean
          nivel_criticidade?: Database["public"]["Enums"]["nivel_criticidade"]
          nome?: string
          setor_afetado_id?: string | null
          setor_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "processos_setor_afetado_id_fkey"
            columns: ["setor_afetado_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          cpf: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          setor_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          setor_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          setor_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      setores: {
        Row: {
          ativo: boolean
          cor: string | null
          created_at: string
          descricao: string | null
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      solicitacoes_alteracao: {
        Row: {
          created_at: string
          id: string
          it_id: string
          justificativa: string
          respondido_por: string | null
          resposta: string | null
          solicitante_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          it_id: string
          justificativa: string
          respondido_por?: string | null
          resposta?: string | null
          solicitante_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          it_id?: string
          justificativa?: string
          respondido_por?: string | null
          resposta?: string | null
          solicitante_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_alteracao_it_id_fkey"
            columns: ["it_id"]
            isOneToOne: false
            referencedRelation: "instrucoes_trabalho"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "gestor"
        | "qualidade"
        | "diretoria"
        | "colaborador"
        | "revisor"
        | "auditor"
        | "controle_qualidade"
        | "auditor_master"
      approval_level:
        | "gestor"
        | "qualidade"
        | "diretoria"
        | "revisor"
        | "auditor"
        | "controle_qualidade"
        | "auditor_master"
      approval_status:
        | "pendente"
        | "aprovado"
        | "revisao_solicitada"
        | "rejeitado"
      it_status:
        | "rascunho"
        | "em_revisao"
        | "em_auditoria"
        | "em_validacao_qualidade"
        | "em_auditoria_master"
        | "em_aprovacao"
        | "aprovada"
        | "publicada"
        | "descontinuada"
      nivel_criticidade: "baixo" | "medio" | "alto"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "gestor",
        "qualidade",
        "diretoria",
        "colaborador",
        "revisor",
        "auditor",
        "controle_qualidade",
        "auditor_master",
      ],
      approval_level: [
        "gestor",
        "qualidade",
        "diretoria",
        "revisor",
        "auditor",
        "controle_qualidade",
        "auditor_master",
      ],
      approval_status: [
        "pendente",
        "aprovado",
        "revisao_solicitada",
        "rejeitado",
      ],
      it_status: [
        "rascunho",
        "em_revisao",
        "em_auditoria",
        "em_validacao_qualidade",
        "em_auditoria_master",
        "em_aprovacao",
        "aprovada",
        "publicada",
        "descontinuada",
      ],
      nivel_criticidade: ["baixo", "medio", "alto"],
    },
  },
} as const
