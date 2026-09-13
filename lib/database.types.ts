/**
 * Generated from the Supabase schema. Do not edit by hand.
 *
 *   npm run types:db
 *
 * That script runs `supabase gen types typescript` against the linked
 * project and overwrites this file. It is committed so the repo typechecks
 * without a database connection; regenerate it after every migration.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type CreatorStatus = 'applied' | 'in_review' | 'approved' | 'rejected';
export type BrandStatus = 'active' | 'inactive';
export type BriefDecision = 'pending' | 'accepted' | 'rejected';
export type DeliverableType = 'script' | 'video';
export type DeliverableStatus = 'pending_admin' | 'pending_brand' | 'approved' | 'rejected';
export type DeliverableRejectedBy = 'admin' | 'brand';
export type ShippingStatus = 'not_shipped' | 'shipped' | 'delivered';
export type PayoutMethod = 'bank' | 'upi';
export type SocialPlatform =
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'snapchat'
  | 'website';

export interface Database {
  public: {
    Tables: {
      admins: {
        Row: { user_id: string; email: string; created_at: string };
        Insert: { user_id: string; email: string; created_at?: string };
        Update: { user_id?: string; email?: string; created_at?: string };
        Relationships: [];
      };
      categories: {
        Row: { id: string; slug: string; label: string; sort_order: number; is_active: boolean };
        Insert: { id?: string; slug: string; label: string; sort_order?: number; is_active?: boolean };
        Update: { id?: string; slug?: string; label?: string; sort_order?: number; is_active?: boolean };
        Relationships: [];
      };
      content_styles: {
        Row: { id: string; slug: string; label: string; sort_order: number; is_active: boolean };
        Insert: { id?: string; slug: string; label: string; sort_order?: number; is_active?: boolean };
        Update: { id?: string; slug?: string; label?: string; sort_order?: number; is_active?: boolean };
        Relationships: [];
      };
      creators: {
        Row: {
          id: string;
          auth_user_id: string;
          full_name: string;
          city: string;
          phone: string;
          email: string;
          category_id: string | null;
          content_styles: string[];
          languages: string[];
          shoot_setup: string | null;
          equipment: string[];
          turnaround: string;
          rate_band: string | null;
          gender: string | null;
          age_group: string | null;
          referred_by: string | null;
          bio: string;
          availability: string;
          status: CreatorStatus;
          created_at: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          password_set_at: string | null;
        };
        Insert: {
          id?: string;
          auth_user_id: string;
          full_name: string;
          city: string;
          phone: string;
          email: string;
          category_id?: string | null;
          content_styles?: string[];
          languages?: string[];
          shoot_setup?: string | null;
          equipment?: string[];
          turnaround: string;
          rate_band?: string | null;
          gender?: string | null;
          age_group?: string | null;
          referred_by?: string | null;
          bio?: string;
          availability?: string;
          status?: CreatorStatus;
          created_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          password_set_at?: string | null;
        };
        Update: {
          id?: string;
          auth_user_id?: string;
          full_name?: string;
          city?: string;
          phone?: string;
          email?: string;
          category_id?: string | null;
          content_styles?: string[];
          languages?: string[];
          shoot_setup?: string | null;
          equipment?: string[];
          turnaround?: string;
          rate_band?: string | null;
          gender?: string | null;
          age_group?: string | null;
          referred_by?: string | null;
          bio?: string;
          availability?: string;
          status?: CreatorStatus;
          created_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          password_set_at?: string | null;
        };
        Relationships: [];
      };
      creator_social_profiles: {
        Row: {
          id: string;
          creator_id: string;
          platform: SocialPlatform;
          handle: string;
          is_primary: boolean;
          follower_count: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          platform: SocialPlatform;
          handle: string;
          is_primary?: boolean;
          follower_count?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          platform?: SocialPlatform;
          handle?: string;
          is_primary?: boolean;
          follower_count?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      creator_sample_links: {
        Row: { id: string; creator_id: string; url: string; created_at: string };
        Insert: { id?: string; creator_id: string; url: string; created_at?: string };
        Update: { id?: string; creator_id?: string; url?: string; created_at?: string };
        Relationships: [];
      };
      creator_payout_details: {
        Row: {
          id: string;
          creator_id: string;
          method: PayoutMethod;
          account_holder_name: string | null;
          account_number: string | null;
          ifsc: string | null;
          upi_id: string | null;
          pan_number: string;
          verified: boolean;
          verified_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          method: PayoutMethod;
          account_holder_name?: string | null;
          account_number?: string | null;
          ifsc?: string | null;
          upi_id?: string | null;
          pan_number: string;
          verified?: boolean;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          method?: PayoutMethod;
          account_holder_name?: string | null;
          account_number?: string | null;
          ifsc?: string | null;
          upi_id?: string | null;
          pan_number?: string;
          verified?: boolean;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_notes: {
        Row: { id: string; creator_id: string; author: string; note: string; created_at: string };
        Insert: { id?: string; creator_id: string; author: string; note: string; created_at?: string };
        Update: { id?: string; creator_id?: string; author?: string; note?: string; created_at?: string };
        Relationships: [];
      };
      creator_categories: {
        Row: { creator_id: string; category_id: string };
        Insert: { creator_id: string; category_id: string };
        Update: { creator_id?: string; category_id?: string };
        Relationships: [];
      };
      brands: {
        Row: {
          id: string;
          auth_user_id: string | null;
          name: string;
          contact_email: string;
          contact_phone: string | null;
          status: BrandStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          auth_user_id?: string | null;
          name: string;
          contact_email: string;
          contact_phone?: string | null;
          status?: BrandStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          auth_user_id?: string | null;
          name?: string;
          contact_email?: string;
          contact_phone?: string | null;
          status?: BrandStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      briefs: {
        Row: {
          id: string;
          brand_id: string;
          title: string;
          message: string;
          created_by: string;
          created_at: string;
          shared_at: string | null;
        };
        Insert: {
          id?: string;
          brand_id: string;
          title: string;
          message?: string;
          created_by: string;
          created_at?: string;
          shared_at?: string | null;
        };
        Update: {
          id?: string;
          brand_id?: string;
          title?: string;
          message?: string;
          created_by?: string;
          created_at?: string;
          shared_at?: string | null;
        };
        Relationships: [];
      };
      brief_creators: {
        Row: {
          brief_id: string;
          creator_id: string;
          decision: BriefDecision;
          created_at: string;
          decided_at: string | null;
          commercial_rate: string | null;
          commercial_notes: string | null;
          commercials_agreed_at: string | null;
          mou_link: string | null;
          mou_sent_at: string | null;
          mou_received_at: string | null;
          finalized_at: string | null;
          shipping_status: ShippingStatus;
          shipping_tracking: string | null;
          shipped_at: string | null;
          delivered_at: string | null;
          completed_at: string | null;
        };
        Insert: {
          brief_id: string;
          creator_id: string;
          decision?: BriefDecision;
          created_at?: string;
          decided_at?: string | null;
          commercial_rate?: string | null;
          commercial_notes?: string | null;
          commercials_agreed_at?: string | null;
          mou_link?: string | null;
          mou_sent_at?: string | null;
          mou_received_at?: string | null;
          finalized_at?: string | null;
          shipping_status?: ShippingStatus;
          shipping_tracking?: string | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          completed_at?: string | null;
        };
        Update: {
          brief_id?: string;
          creator_id?: string;
          decision?: BriefDecision;
          created_at?: string;
          decided_at?: string | null;
          commercial_rate?: string | null;
          commercial_notes?: string | null;
          commercials_agreed_at?: string | null;
          mou_link?: string | null;
          mou_sent_at?: string | null;
          mou_received_at?: string | null;
          finalized_at?: string | null;
          shipping_status?: ShippingStatus;
          shipping_tracking?: string | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      deliverables: {
        Row: {
          id: string;
          brief_id: string;
          creator_id: string;
          type: DeliverableType;
          content: string;
          revision: number;
          status: DeliverableStatus;
          rejected_by: DeliverableRejectedBy | null;
          feedback: string | null;
          submitted_at: string;
          admin_decided_at: string | null;
          brand_decided_at: string | null;
        };
        Insert: {
          id?: string;
          brief_id: string;
          creator_id: string;
          type: DeliverableType;
          content: string;
          revision?: number;
          status?: DeliverableStatus;
          rejected_by?: DeliverableRejectedBy | null;
          feedback?: string | null;
          submitted_at?: string;
          admin_decided_at?: string | null;
          brand_decided_at?: string | null;
        };
        Update: {
          id?: string;
          brief_id?: string;
          creator_id?: string;
          type?: DeliverableType;
          content?: string;
          revision?: number;
          status?: DeliverableStatus;
          rejected_by?: DeliverableRejectedBy | null;
          feedback?: string | null;
          submitted_at?: string;
          admin_decided_at?: string | null;
          brand_decided_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: {
      creator_status: CreatorStatus;
      brand_status: BrandStatus;
      brief_decision: BriefDecision;
      deliverable_type: DeliverableType;
      deliverable_status: DeliverableStatus;
      deliverable_rejected_by: DeliverableRejectedBy;
      shipping_status_type: ShippingStatus;
      payout_method: PayoutMethod;
      social_platform: SocialPlatform;
    };
    CompositeTypes: { [_ in never]: never };
  };
}
