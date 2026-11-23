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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      articles: {
        Row: {
          body: string
          cover_image: string | null
          created_at: string
          excerpt: string
          id: string
          meta_description: string | null
          meta_title: string | null
          published: boolean
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      atelier_settings: {
        Row: {
          email: string | null
          id: string
          pending_sla_hours: number
          processing_sla_days: number
          review_url: string | null
          whatsapp: string | null
        }
        Insert: {
          email?: string | null
          id?: string
          pending_sla_hours?: number
          processing_sla_days?: number
          review_url?: string | null
          whatsapp?: string | null
        }
        Update: {
          email?: string | null
          id?: string
          pending_sla_hours?: number
          processing_sla_days?: number
          review_url?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      custom_invoices: {
        Row: {
          country: string
          created_at: string
          currency: string
          design: string
          expires_at: string
          id: string
          price: number
          token: string
          weight_kg: number
        }
        Insert: {
          country: string
          created_at?: string
          currency: string
          design: string
          expires_at?: string
          id?: string
          price: number
          token?: string
          weight_kg: number
        }
        Update: {
          country?: string
          created_at?: string
          currency?: string
          design?: string
          expires_at?: string
          id?: string
          price?: number
          token?: string
          weight_kg?: number
        }
        Relationships: []
      }
      leads: {
        Row: {
          created_at: string
          details: Json
          email: string | null
          id: string
          kind: string
          message: string | null
          name: string
          phone: string | null
        }
        Insert: {
          created_at?: string
          details?: Json
          email?: string | null
          id?: string
          kind?: string
          message?: string | null
          name: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          details?: Json
          email?: string | null
          id?: string
          kind?: string
          message?: string | null
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          address: string | null
          attribution: string | null
          carrier: string | null
          completed_at: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          destination_country: string | null
          id: string
          items: Json
          notes: string | null
          paid_at: string | null
          paid_ngn: number | null
          payment_reference: string | null
          shipping: number
          source: string
          status: string
          subtotal: number
          token: string
          total: number
          transit_days_max: number | null
          transit_days_min: number | null
          viewed_at: string | null
          weight_kg: number | null
        }
        Insert: {
          address?: string | null
          attribution?: string | null
          carrier?: string | null
          completed_at?: string | null
          created_at?: string
          currency: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          destination_country?: string | null
          id?: string
          items?: Json
          notes?: string | null
          paid_at?: string | null
          paid_ngn?: number | null
          payment_reference?: string | null
          shipping?: number
          source?: string
          status?: string
          subtotal?: number
          token?: string
          total?: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          viewed_at?: string | null
          weight_kg?: number | null
        }
        Update: {
          address?: string | null
          attribution?: string | null
          carrier?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          destination_country?: string | null
          id?: string
          items?: Json
          notes?: string | null
          paid_at?: string | null
          paid_ngn?: number | null
          payment_reference?: string | null
          shipping?: number
          source?: string
          status?: string
          subtotal?: number
          token?: string
          total?: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          viewed_at?: string | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      payment_attempts: {
        Row: {
          address: string
          amount_kobo: number
          authorization_url: string | null
          carrier: string
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          destination_country: string
          fx_rate: number
          id: string
          items: Json
          market: string
          notes: string | null
          order_id: string | null
          reference: string
          shipping: number
          status: string
          subtotal: number
          token: string
          total: number
          transit_days_max: number | null
          transit_days_min: number | null
          weight_kg: number
        }
        Insert: {
          address: string
          amount_kobo: number
          authorization_url?: string | null
          carrier: string
          created_at?: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          destination_country: string
          fx_rate: number
          id?: string
          items: Json
          market: string
          notes?: string | null
          order_id?: string | null
          reference: string
          shipping: number
          status?: string
          subtotal: number
          token?: string
          total: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          weight_kg: number
        }
        Update: {
          address?: string
          amount_kobo?: number
          authorization_url?: string | null
          carrier?: string
          created_at?: string
          currency?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          destination_country?: string
          fx_rate?: number
          id?: string
          items?: Json
          market?: string
          notes?: string | null
          order_id?: string | null
          reference?: string
          shipping?: number
          status?: string
          subtotal?: number
          token?: string
          total?: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color_hex: string
          color_name: string
          created_at: string
          fulfillment_model: string
          id: string
          images: string[]
          in_stock: boolean
          product_id: string
          sort: number
          stock_quantity: number
        }
        Insert: {
          color_hex?: string
          color_name: string
          created_at?: string
          fulfillment_model?: string
          id?: string
          images?: string[]
          in_stock?: boolean
          product_id: string
          sort?: number
          stock_quantity?: number
        }
        Update: {
          color_hex?: string
          color_name?: string
          created_at?: string
          fulfillment_model?: string
          id?: string
          images?: string[]
          in_stock?: boolean
          product_id?: string
          sort?: number
          stock_quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string
          created_at: string
          description: string
          dimensions: string | null
          fixed_prices: Json
          fulfillment: string
          id: string
          is_active: boolean
          is_best_seller: boolean
          name: string
          price_eur: number
          price_gbp: number
          price_ngn: number
          price_usd: number
          production_days_max: number
          production_days_min: number
          slug: string
          sort: number
          weight_kg: number
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string
          dimensions?: string | null
          fixed_prices?: Json
          fulfillment?: string
          id?: string
          is_active?: boolean
          is_best_seller?: boolean
          name: string
          price_eur?: number
          price_gbp?: number
          price_ngn?: number
          price_usd?: number
          production_days_max?: number
          production_days_min?: number
          slug: string
          sort?: number
          weight_kg?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          dimensions?: string | null
          fixed_prices?: Json
          fulfillment?: string
          id?: string
          is_active?: boolean
          is_best_seller?: boolean
          name?: string
          price_eur?: number
          price_gbp?: number
          price_ngn?: number
          price_usd?: number
          production_days_max?: number
          production_days_min?: number
          slug?: string
          sort?: number
          weight_kg?: number
        }
        Relationships: []
      }
      shipping_rates: {
        Row: {
          carrier: string
          destination_country: string | null
          fixed_prices: Json
          id: string
          max_weight_kg: number
          price_eur: number
          price_gbp: number
          price_ngn: number
          price_usd: number
          transit_days_max: number | null
          transit_days_min: number | null
          zone: string
        }
        Insert: {
          carrier: string
          destination_country?: string | null
          fixed_prices?: Json
          id?: string
          max_weight_kg: number
          price_eur?: number
          price_gbp?: number
          price_ngn?: number
          price_usd?: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          zone: string
        }
        Update: {
          carrier?: string
          destination_country?: string | null
          fixed_prices?: Json
          id?: string
          max_weight_kg?: number
          price_eur?: number
          price_gbp?: number
          price_ngn?: number
          price_usd?: number
          transit_days_max?: number | null
          transit_days_min?: number | null
          zone?: string
        }
        Relationships: []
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
      finalize_payment: {
        Args: { _amount_kobo: number; _reference: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      view_order: {
        Args: { _id: string }
        Returns: {
          address: string | null
          attribution: string | null
          carrier: string | null
          completed_at: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          destination_country: string | null
          id: string
          items: Json
          notes: string | null
          paid_at: string | null
          paid_ngn: number | null
          payment_reference: string | null
          shipping: number
          source: string
          status: string
          subtotal: number
          token: string
          total: number
          transit_days_max: number | null
          transit_days_min: number | null
          viewed_at: string | null
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
