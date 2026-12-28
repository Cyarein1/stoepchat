
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "businesses": {
                  Row: {
                    "bot_greeting": string,"bot_tested_at": string | null,"created_at": string,"description": string | null,"email": string | null,"escalation_email": string | null,"google_review_url": string | null,"hours": string | null,"id": string,"is_live": boolean,"name": string,"owner_id": string,"phone": string | null,"setup_step": string,"slug": string,"terms_accepted_at": string | null,"terms_version": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bot_greeting"?: string,"bot_tested_at"?: string | null,"created_at"?: string,"description"?: string | null,"email"?: string | null,"escalation_email"?: string | null,"google_review_url"?: string | null,"hours"?: string | null,"id"?: string,"is_live"?: boolean,"name": string,"owner_id": string,"phone"?: string | null,"setup_step"?: string,"slug": string,"terms_accepted_at"?: string | null,"terms_version"?: string | null
                  }
                  Update: {
                    "bot_greeting"?: string,"bot_tested_at"?: string | null,"created_at"?: string,"description"?: string | null,"email"?: string | null,"escalation_email"?: string | null,"google_review_url"?: string | null,"hours"?: string | null,"id"?: string,"is_live"?: boolean,"name"?: string,"owner_id"?: string,"phone"?: string | null,"setup_step"?: string,"slug"?: string,"terms_accepted_at"?: string | null,"terms_version"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"calendar_days": {
                  Row: {
                    "business_id": string,"closes": string | null,"created_at": string,"day": string,"note": string | null,"opens": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"closes"?: string | null,"created_at"?: string,"day": string,"note"?: string | null,"opens"?: string | null,"status": string
                  }
                  Update: {
                    "business_id"?: string,"closes"?: string | null,"created_at"?: string,"day"?: string,"note"?: string | null,"opens"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_days_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"chunks": {
                  Row: {
                    "business_id": string,"content": string,"created_at": string,"document_id": string,"embedding": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"content": string,"created_at"?: string,"document_id": string,"embedding": string,"id"?: string
                  }
                  Update: {
                    "business_id"?: string,"content"?: string,"created_at"?: string,"document_id"?: string,"embedding"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chunks_business_id_document_id_fkey"
      columns: ["business_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "business_id": string,"channel": string,"consent_to_contact": boolean,"created_at": string,"id": string,"last_customer_message_at": string,"status": string,"visitor_email": string | null,"visitor_name": string | null,"visitor_token": string,"whatsapp_name": string | null,"whatsapp_phone": string | null,"whatsapp_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"channel"?: string,"consent_to_contact"?: boolean,"created_at"?: string,"id"?: string,"last_customer_message_at"?: string,"status"?: string,"visitor_email"?: string | null,"visitor_name"?: string | null,"visitor_token"?: string,"whatsapp_name"?: string | null,"whatsapp_phone"?: string | null,"whatsapp_user_id"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"channel"?: string,"consent_to_contact"?: boolean,"created_at"?: string,"id"?: string,"last_customer_message_at"?: string,"status"?: string,"visitor_email"?: string | null,"visitor_name"?: string | null,"visitor_token"?: string,"whatsapp_name"?: string | null,"whatsapp_phone"?: string | null,"whatsapp_user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "business_id": string,"consent_review_requests": boolean,"created_at": string,"email": string,"id": string,"name": string,"opted_out": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"consent_review_requests"?: boolean,"created_at"?: string,"email": string,"id"?: string,"name": string,"opted_out"?: boolean
                  }
                  Update: {
                    "business_id"?: string,"consent_review_requests"?: boolean,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"opted_out"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "approved": boolean,"business_id": string,"created_at": string,"id": string,"is_set_aside": boolean,"source_type": string,"status": string,"storage_path": string | null,"title": string,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved"?: boolean,"business_id": string,"created_at"?: string,"id"?: string,"is_set_aside"?: boolean,"source_type": string,"status"?: string,"storage_path"?: string | null,"title": string,"topic"?: string | null
                  }
                  Update: {
                    "approved"?: boolean,"business_id"?: string,"created_at"?: string,"id"?: string,"is_set_aside"?: boolean,"source_type"?: string,"status"?: string,"storage_path"?: string | null,"title"?: string,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"escalations": {
                  Row: {
                    "business_id": string,"conversation_id": string,"created_at": string,"customer_question": string,"final_reply": string | null,"id": string,"owner_notified_at": string | null,"question_english": string | null,"reason": string,"resolved_at": string | null,"status": string,"suggested_reply": string | null,"suggested_reply_english": string | null,"waiting_since": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"conversation_id": string,"created_at"?: string,"customer_question": string,"final_reply"?: string | null,"id"?: string,"owner_notified_at"?: string | null,"question_english"?: string | null,"reason": string,"resolved_at"?: string | null,"status"?: string,"suggested_reply"?: string | null,"suggested_reply_english"?: string | null,"waiting_since"?: string
                  }
                  Update: {
                    "business_id"?: string,"conversation_id"?: string,"created_at"?: string,"customer_question"?: string,"final_reply"?: string | null,"id"?: string,"owner_notified_at"?: string | null,"question_english"?: string | null,"reason"?: string,"resolved_at"?: string | null,"status"?: string,"suggested_reply"?: string | null,"suggested_reply_english"?: string | null,"waiting_since"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "escalations_business_id_conversation_id_fkey"
      columns: ["business_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"facts": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"name": string,"quote": string | null,"source_id": string | null,"source_label": string,"status": string,"topic": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"name": string,"quote"?: string | null,"source_id"?: string | null,"source_label": string,"status"?: string,"topic": string,"value": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"quote"?: string | null,"source_id"?: string | null,"source_label"?: string,"status"?: string,"topic"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "facts_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "facts_business_id_source_id_fkey"
      columns: ["business_id","source_id"]
isOneToOne: false
      referencedRelation: "setup_sources"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "created_at": string,"email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"jobs": {
                  Row: {
                    "business_id": string,"completed_at": string | null,"customer_id": string,"description": string,"id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"completed_at"?: string | null,"customer_id": string,"description": string,"id"?: string,"status"?: string
                  }
                  Update: {
                    "business_id"?: string,"completed_at"?: string | null,"customer_id"?: string,"description"?: string,"id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "business_id": string,"content": string,"conversation_id": string,"created_at": string,"id": string,"is_undelivered": boolean,"role": string,"source_chunk_ids": (string)[],"used_calendar": boolean,"whatsapp_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"is_undelivered"?: boolean,"role": string,"source_chunk_ids"?: (string)[],"used_calendar"?: boolean,"whatsapp_id"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"is_undelivered"?: boolean,"role"?: string,"source_chunk_ids"?: (string)[],"used_calendar"?: boolean,"whatsapp_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_business_id_conversation_id_fkey"
      columns: ["business_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits": number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"review_requests": {
                  Row: {
                    "business_id": string,"created_at": string,"customer_id": string,"id": string,"job_id": string,"opt_out_token": string,"reminder_sent_at": string | null,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"customer_id": string,"id"?: string,"job_id": string,"opt_out_token"?: string,"reminder_sent_at"?: string | null,"sent_at"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"job_id"?: string,"opt_out_token"?: string,"reminder_sent_at"?: string | null,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_requests_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "review_requests_business_id_job_id_fkey"
      columns: ["business_id","job_id"]
isOneToOne: true
      referencedRelation: "jobs"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"setup_questions": {
                  Row: {
                    "business_id": string,"created_at": string,"hint": string | null,"id": string,"kind": string,"options": NonNullable<Json>,"parts": NonNullable<Json>,"position": number,"question": string,"source_id": string | null,"status": string,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"hint"?: string | null,"id"?: string,"kind": string,"options"?: NonNullable<Json>,"parts"?: NonNullable<Json>,"position": number,"question": string,"source_id"?: string | null,"status"?: string,"topic"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"hint"?: string | null,"id"?: string,"kind"?: string,"options"?: NonNullable<Json>,"parts"?: NonNullable<Json>,"position"?: number,"question"?: string,"source_id"?: string | null,"status"?: string,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "setup_questions_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "setup_questions_business_id_source_id_fkey"
      columns: ["business_id","source_id"]
isOneToOne: false
      referencedRelation: "setup_sources"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"setup_sources": {
                  Row: {
                    "business_id": string,"concern": string | null,"content": string | null,"created_at": string,"document_id": string | null,"id": string,"kind": string,"problem": string | null,"status": string,"storage_path": string | null,"title": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"concern"?: string | null,"content"?: string | null,"created_at"?: string,"document_id"?: string | null,"id"?: string,"kind": string,"problem"?: string | null,"status"?: string,"storage_path"?: string | null,"title": string,"url"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"concern"?: string | null,"content"?: string | null,"created_at"?: string,"document_id"?: string | null,"id"?: string,"kind"?: string,"problem"?: string | null,"status"?: string,"storage_path"?: string | null,"title"?: string,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "setup_sources_business_id_document_id_fkey"
      columns: ["business_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "setup_sources_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"whatsapp_accounts": {
                  Row: {
                    "business_id": string,"created_at": string,"display_number": string,"phone_number_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"display_number": string,"phone_number_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"display_number"?: string,"phone_number_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "whatsapp_accounts_business_id_fkey"
      columns: ["business_id"]
isOneToOne: true
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"whatsapp_inbox": {
                  Row: {
                    "attempts": number,"body": string | null,"business_id": string,"claimed_at": string | null,"id": string,"is_text": boolean,"name": string | null,"phone": string | null,"processed_at": string | null,"received_at": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"body"?: string | null,"business_id": string,"claimed_at"?: string | null,"id": string,"is_text": boolean,"name"?: string | null,"phone"?: string | null,"processed_at"?: string | null,"received_at"?: string,"sent_at": string,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"body"?: string | null,"business_id"?: string,"claimed_at"?: string | null,"id"?: string,"is_text"?: boolean,"name"?: string | null,"phone"?: string | null,"processed_at"?: string | null,"received_at"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "whatsapp_inbox_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "claim_whatsapp_messages":
{ Args: { "target_business_id": string,"target_user_id": string }; Returns: {
              "attempts": number,
"body": string | null,
"business_id": string,
"claimed_at": string | null,
"id": string,
"is_text": boolean,
"name": string | null,
"phone": string | null,
"processed_at": string | null,
"received_at": string,
"sent_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "whatsapp_inbox"
        isOneToOne: false
        isSetofReturn: true
      } },
"erase_customer":
{ Args: { "target_id": string }; Returns: boolean
                           },
"hit_rate_limit":
{ Args: { "limit_key": string,"max_hits": number,"window_seconds": number }; Returns: boolean
                           },
"match_chunks":
{ Args: { "business_id": string,"match_count": number,"min_similarity": number,"query_embedding": string }; Returns: {
              "content": string,"document_id": string,"document_title": string,"id": string,"similarity": number
            }[]
                           },
"may_start_business":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"owns_business":
{ Args: { "target_business_id": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
