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
export type BriefApplicationStatus = 'pending' | 'shortlisted' | 'declined';
export type BriefOrigin = 'admin' | 'brand';
/** 'draft' (migration 0043): a brand's brief not sent to BCN yet; BCN never sees it. */
export type BriefReviewStatus = 'draft' | 'pending' | 'approved' | 'declined';
export type BriefApprovalStatus = 'pending' | 'approved' | 'changes_requested';
export type BrandInquiryHelpType =
  | 'UGC Content Creation'
  | 'Creator/Influencer Partnerships'
  | 'Product Seeding & Gifting'
  | 'UGC for Paid Ads (Whitelisting/Spark Ads)'
  | 'Something else';
export type BrandInquiryBusinessStatus = 'Business is currently active' | 'Business is not yet active';
export type ContentFormat = 'reel' | 'story' | 'static_post' | 'youtube_short' | 'long_form_video' | 'other';
export type SocialPlatform =
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'snapchat'
  | 'website';

/** Migration 0057. */
export type CampaignStatus = 'draft' | 'requested' | 'live' | 'paused' | 'completed' | 'cancelled';
export type OfferState = 'offered' | 'countered' | 'accepted' | 'declined' | 'withdrawn' | 'expired';
export type OfferParty = 'bcn' | 'creator';
export type OfferOutcome = 'accepted' | 'declined' | 'countered' | 'withdrawn' | 'expired' | 'superseded';
export type InvoiceStatus = 'sent' | 'returned' | 'approved' | 'paid' | 'void';
export type PaymentMethod = 'bank_transfer' | 'payout';
export type PaymentStatus = 'initiated' | 'paid' | 'failed';

export interface Database {
  public: {
    Tables: {
      admins: {
        Row: { user_id: string; email: string; created_at: string };
        Insert: { user_id: string; email: string; created_at?: string };
        Update: { user_id?: string; email?: string; created_at?: string };
        Relationships: [];
      };
      admin_session_cutoffs: {
        Row: { email: string; signed_out_at: string };
        Insert: { email: string; signed_out_at?: string };
        Update: { email?: string; signed_out_at?: string };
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
          auth_user_id: string | null;
          full_name: string;
          city: string | null;
          phone: string | null;
          email: string | null;
          category_id: string | null;
          content_styles: string[];
          languages: string[];
          shoot_setup: string | null;
          equipment: string[];
          turnaround: string | null;
          rate_band: string | null;
          gender: string | null;
          age_group: string | null;
          referred_by: string | null;
          bio: string;
          status: CreatorStatus;
          created_at: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          password_set_at: string | null;
          source: string | null;
          /** Migration 0053: when the creator closed their own account. */
          left_at?: string | null;
        };
        Insert: {
          id?: string;
          auth_user_id?: string | null;
          full_name: string;
          city?: string | null;
          phone?: string | null;
          email?: string | null;
          category_id?: string | null;
          content_styles?: string[];
          languages?: string[];
          shoot_setup?: string | null;
          equipment?: string[];
          turnaround?: string | null;
          rate_band?: string | null;
          gender?: string | null;
          age_group?: string | null;
          referred_by?: string | null;
          bio?: string;
          status?: CreatorStatus;
          created_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          password_set_at?: string | null;
          source?: string | null;
        };
        Update: {
          id?: string;
          auth_user_id?: string | null;
          full_name?: string;
          city?: string | null;
          phone?: string | null;
          email?: string | null;
          category_id?: string | null;
          content_styles?: string[];
          languages?: string[];
          shoot_setup?: string | null;
          equipment?: string[];
          turnaround?: string | null;
          rate_band?: string | null;
          gender?: string | null;
          age_group?: string | null;
          referred_by?: string | null;
          bio?: string;
          status?: CreatorStatus;
          created_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          password_set_at?: string | null;
          source?: string | null;
          left_at?: string | null;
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
          contact_email: string | null;
          contact_phone: string | null;
          status: BrandStatus;
          password_set_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          auth_user_id?: string | null;
          name: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          status?: BrandStatus;
          password_set_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          auth_user_id?: string | null;
          name?: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          status?: BrandStatus;
          password_set_at?: string | null;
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
          open_for_applications: boolean;
          origin: BriefOrigin;
          review_status: BriefReviewStatus;
          deliverables: string | null;
          estimated_pay: string | null;
          content_format: ContentFormat[] | null;
          deadline: string | null;
          required_platform: SocialPlatform[] | null;
          creators_needed: number | null;
          videos_needed: number | null;
          statics_needed: number | null;
          /** Migration 0063; missing before it. */
          script_link?: string | null;
          max_budget: number | null;
          owner_email: string | null;
          returned_at: string | null;
          return_note: string | null;
          product_needed: boolean;
          product_details: string | null;
          product_units: number | null;
          product_return: boolean;
          reference_links: string[];
          campaign_id: string;
          videos_wanted: number | null;
        };
        Insert: {
          id?: string;
          brand_id: string;
          title: string;
          message?: string;
          created_by: string;
          created_at?: string;
          shared_at?: string | null;
          open_for_applications?: boolean;
          origin?: BriefOrigin;
          review_status?: BriefReviewStatus;
          deliverables?: string | null;
          estimated_pay?: string | null;
          content_format?: ContentFormat[] | null;
          deadline?: string | null;
          required_platform?: SocialPlatform[] | null;
          creators_needed?: number | null;
          videos_needed?: number | null;
          statics_needed?: number | null;
          script_link?: string | null;
          max_budget?: number | null;
          owner_email?: string | null;
          returned_at?: string | null;
          return_note?: string | null;
          product_needed?: boolean;
          product_details?: string | null;
          product_units?: number | null;
          product_return?: boolean;
          reference_links?: string[];
          /** Filled by the database (migration 0057) when left out: a campaign of its own. */
          campaign_id?: string;
          videos_wanted?: number | null;
        };
        Update: {
          id?: string;
          brand_id?: string;
          title?: string;
          message?: string;
          created_by?: string;
          created_at?: string;
          shared_at?: string | null;
          open_for_applications?: boolean;
          origin?: BriefOrigin;
          review_status?: BriefReviewStatus;
          deliverables?: string | null;
          estimated_pay?: string | null;
          content_format?: ContentFormat[] | null;
          deadline?: string | null;
          required_platform?: SocialPlatform[] | null;
          creators_needed?: number | null;
          videos_needed?: number | null;
          statics_needed?: number | null;
          script_link?: string | null;
          max_budget?: number | null;
          owner_email?: string | null;
          returned_at?: string | null;
          return_note?: string | null;
          product_needed?: boolean;
          product_details?: string | null;
          product_units?: number | null;
          product_return?: boolean;
          reference_links?: string[];
          campaign_id?: string;
          videos_wanted?: number | null;
        };
        Relationships: [];
      };
      brief_applications: {
        Row: {
          asked_count: number;
          above_maximum: boolean;
          final_offer_total: number | null;
          id: string;
          brief_id: string;
          creator_id: string;
          message: string | null;
          status: BriefApplicationStatus;
          applied_at: string;
          decided_at: string | null;
          /** Migration 0058: a different fee the creator suggested, and why. */
          suggested_fee: number | null;
          fee_reason: string | null;
        };
        Insert: {
          asked_count?: number;
          above_maximum?: boolean;
          final_offer_total?: number | null;
          id?: string;
          brief_id: string;
          creator_id: string;
          message?: string | null;
          status?: BriefApplicationStatus;
          applied_at?: string;
          decided_at?: string | null;
          suggested_fee?: number | null;
          fee_reason?: string | null;
        };
        Update: {
          id?: string;
          brief_id?: string;
          creator_id?: string;
          message?: string | null;
          status?: BriefApplicationStatus;
          applied_at?: string;
          decided_at?: string | null;
          suggested_fee?: number | null;
          fee_reason?: string | null;
        };
        Relationships: [];
      };
      creator_instagram: {
        Row: {
          id: string;
          creator_id: string | null;
          claim_token: string | null;
          ig_user_id: string;
          ig_app_user_id: string | null;
          username: string;
          account_type: string | null;
          name: string | null;
          profile_picture_url: string | null;
          biography: string | null;
          followers_count: number | null;
          follows_count: number | null;
          media_count: number | null;
          reach_28d: number | null;
          views_28d: number | null;
          accounts_engaged_28d: number | null;
          interactions_28d: number | null;
          avg_likes: number | null;
          avg_comments: number | null;
          engagement_rate: number | null;
          demographics: Json;
          access_token_enc: string | null;
          token_expires_at: string | null;
          connected_at: string;
          refreshed_at: string;
          refresh_error: string | null;
        };
        Insert: {
          id?: string;
          creator_id?: string | null;
          claim_token?: string | null;
          ig_user_id: string;
          ig_app_user_id?: string | null;
          username: string;
          account_type?: string | null;
          name?: string | null;
          profile_picture_url?: string | null;
          biography?: string | null;
          followers_count?: number | null;
          follows_count?: number | null;
          media_count?: number | null;
          reach_28d?: number | null;
          views_28d?: number | null;
          accounts_engaged_28d?: number | null;
          interactions_28d?: number | null;
          avg_likes?: number | null;
          avg_comments?: number | null;
          engagement_rate?: number | null;
          demographics?: Json;
          access_token_enc?: string | null;
          token_expires_at?: string | null;
          connected_at?: string;
          refreshed_at?: string;
          refresh_error?: string | null;
        };
        Update: {
          id?: string;
          creator_id?: string | null;
          claim_token?: string | null;
          ig_user_id?: string;
          ig_app_user_id?: string | null;
          username?: string;
          account_type?: string | null;
          name?: string | null;
          profile_picture_url?: string | null;
          biography?: string | null;
          followers_count?: number | null;
          follows_count?: number | null;
          media_count?: number | null;
          reach_28d?: number | null;
          views_28d?: number | null;
          accounts_engaged_28d?: number | null;
          interactions_28d?: number | null;
          avg_likes?: number | null;
          avg_comments?: number | null;
          engagement_rate?: number | null;
          demographics?: Json;
          access_token_enc?: string | null;
          token_expires_at?: string | null;
          connected_at?: string;
          refreshed_at?: string;
          refresh_error?: string | null;
        };
        Relationships: [];
      };
      option_items: {
        Row: {
          id: string;
          list: 'language' | 'equipment';
          value: string;
          label: string;
          rtl: boolean;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          list: 'language' | 'equipment';
          value: string;
          label: string;
          rtl?: boolean;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: { label?: string; rtl?: boolean; sort_order?: number; is_active?: boolean };
        Relationships: [];
      };
      creator_messages: {
        Row: {
          id: string;
          brief_id: string;
          creator_id: string;
          author: 'bcn' | 'creator';
          author_email: string | null;
          body: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          brief_id: string;
          creator_id: string;
          author: 'bcn' | 'creator';
          author_email?: string | null;
          body: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: { read_at?: string | null };
        Relationships: [];
      };
      brief_messages: {
        Row: { id: string; brief_id: string; author: 'bcn' | 'brand'; author_email: string | null; body: string; created_at: string };
        Insert: { id?: string; brief_id: string; author: 'bcn' | 'brand'; author_email?: string | null; body: string; created_at?: string };
        Update: { body?: string };
        Relationships: [];
      };
      brief_creator_tracking: {
        Row: {
          ad_rights_months: number | null;
          ad_rights_fee: number;
          posting_fee: number;
          extra_fee: number;
          brief_id: string;
          creator_id: string;
          rate_per_video: number | null;
          rate_per_static: number | null;
          statics: number;
          videos: number | null;
          turnaround_days: number | null;
          products: Json;
          invoice_link: string | null;
          product_returned_at: string | null;
          invoice_received_at: string | null;
          note: string | null;
          updated_at: string;
          updated_by: string | null;
          offer_state: OfferState;
          offer_final: boolean;
          offer_sent_at: string | null;
          offer_expires_at: string | null;
          accepted_at: string | null;
        };
        Insert: {
          ad_rights_months?: number | null;
          ad_rights_fee?: number;
          posting_fee?: number;
          extra_fee?: number;
          brief_id: string;
          creator_id: string;
          rate_per_video?: number | null;
          rate_per_static?: number | null;
          statics?: number;
          videos?: number | null;
          turnaround_days?: number | null;
          products?: Json;
          invoice_link?: string | null;
          product_returned_at?: string | null;
          invoice_received_at?: string | null;
          note?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          /** Always written: nothing is an agreed deal by default (migration 0062). */
          offer_state: OfferState;
          offer_final?: boolean;
          offer_sent_at?: string | null;
          offer_expires_at?: string | null;
          accepted_at?: string | null;
        };
        Update: {
          ad_rights_months?: number | null;
          ad_rights_fee?: number;
          posting_fee?: number;
          extra_fee?: number;
          rate_per_video?: number | null;
          rate_per_static?: number | null;
          statics?: number;
          videos?: number | null;
          turnaround_days?: number | null;
          products?: Json;
          invoice_link?: string | null;
          product_returned_at?: string | null;
          invoice_received_at?: string | null;
          note?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          offer_state?: OfferState;
          offer_final?: boolean;
          offer_sent_at?: string | null;
          offer_expires_at?: string | null;
          accepted_at?: string | null;
        };
        Relationships: [];
      };
      brief_reference_files: {
        Row: { id: string; brief_id: string; path: string; name: string; size: number; content_type: string; created_at: string };
        Insert: {
          id?: string;
          brief_id: string;
          path: string;
          name: string;
          size: number;
          content_type: string;
          created_at?: string;
        };
        Update: { name?: string };
        Relationships: [];
      };
      deliverable_revisions: {
        Row: {
          id: string;
          deliverable_id: string;
          revision: number;
          content: string;
          submitted_at: string;
          status: string;
          feedback: string | null;
          decided_at: string | null;
        };
        Insert: {
          id?: string;
          deliverable_id: string;
          revision: number;
          content: string;
          submitted_at: string;
          status: string;
          feedback?: string | null;
          decided_at?: string | null;
        };
        Update: { status?: string; feedback?: string | null; decided_at?: string | null };
        Relationships: [];
      };
      brief_events: {
        Row: {
          id: string;
          brief_id: string;
          creator_id: string | null;
          kind: 'activity' | 'note';
          actor: string | null;
          summary: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          brief_id: string;
          creator_id?: string | null;
          kind: 'activity' | 'note';
          actor?: string | null;
          summary: string;
          created_at?: string;
        };
        Update: { summary?: string };
        Relationships: [];
      };
      email_log: {
        Row: {
          id: string;
          to_email: string;
          subject: string;
          delivered: boolean;
          brief_id: string | null;
          creator_id: string | null;
          brand_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          to_email: string;
          subject: string;
          delivered: boolean;
          brief_id?: string | null;
          creator_id?: string | null;
          brand_id?: string | null;
          created_at?: string;
        };
        Update: { delivered?: boolean };
        Relationships: [];
      };
      staff_accounts: {
        Row: {
          id: string;
          email: string;
          name: string;
          role: 'super_admin' | 'finance_hr' | 'executor';
          password_hash: string | null;
          active: boolean;
          invited_by: string | null;
          created_at: string;
          password_set_at: string | null;
          last_sign_in_at: string | null;
          session_valid_after: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          name: string;
          role: 'super_admin' | 'finance_hr' | 'executor';
          password_hash?: string | null;
          active?: boolean;
          invited_by?: string | null;
          created_at?: string;
          password_set_at?: string | null;
          last_sign_in_at?: string | null;
          session_valid_after?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string;
          role?: 'super_admin' | 'finance_hr' | 'executor';
          password_hash?: string | null;
          active?: boolean;
          invited_by?: string | null;
          created_at?: string;
          password_set_at?: string | null;
          last_sign_in_at?: string | null;
          session_valid_after?: string | null;
      };
        Relationships: [];
      };
      system_events: {
        Row: {
          id: string;
          level: 'error' | 'warning';
          source: string;
          message: string;
          details: Json;
          fingerprint: string;
          count: number;
          first_seen_at: string;
          last_seen_at: string;
          resolved_at: string | null;
          resolved_by: string | null;
        };
        Insert: {
          id?: string;
          level: 'error' | 'warning';
          source: string;
          message: string;
          details?: Json;
          fingerprint: string;
          count?: number;
          first_seen_at?: string;
          last_seen_at?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Update: {
          id?: string;
          level?: 'error' | 'warning';
          source?: string;
          message?: string;
          details?: Json;
          fingerprint?: string;
          count?: number;
          first_seen_at?: string;
          last_seen_at?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Relationships: [];
      };
      brief_money: {
        Row: { brief_id: string; videos: number; content_fee_per_video: number; ad_rights_months: 1 | 3 | 6 | 12 | null; ad_rights_fee: number; posting_fee: number; updated_at: string };
        Insert: { brief_id: string; videos: number; content_fee_per_video: number; ad_rights_months?: 1 | 3 | 6 | 12 | null; ad_rights_fee?: number; posting_fee?: number; updated_at?: string };
        Update: { videos?: number; content_fee_per_video?: number; ad_rights_months?: 1 | 3 | 6 | 12 | null; ad_rights_fee?: number; posting_fee?: number; updated_at?: string };
        Relationships: [];
      };
      brief_limits: {
        Row: { brief_id: string; max_per_creator: number; updated_at: string };
        Insert: { brief_id: string; max_per_creator: number; updated_at?: string };
        Update: { max_per_creator?: number; updated_at?: string };
        Relationships: [];
      };
      brief_plan: {
        Row: { brief_id: string; final_delivery_on: string; approve_creators: boolean; approve_scripts: boolean; updated_at: string };
        Insert: { brief_id: string; final_delivery_on: string; approve_creators?: boolean; approve_scripts?: boolean; updated_at?: string };
        Update: { final_delivery_on?: string; approve_creators?: boolean; approve_scripts?: boolean; updated_at?: string };
        Relationships: [];
      };
      campaign_transfers: {
        Row: { id: string; campaign_id: string; from_email: string; to_email: string; state: 'pending' | 'accepted' | 'declined' | 'cancelled'; forced: boolean; note: string | null; created_at: string; answered_at: string | null };
        Insert: { id?: string; campaign_id: string; from_email: string; to_email: string; state?: 'pending' | 'accepted' | 'declined' | 'cancelled'; forced?: boolean; note?: string | null; created_at?: string; answered_at?: string | null };
        Update: { state?: 'pending' | 'accepted' | 'declined' | 'cancelled'; answered_at?: string | null };
        Relationships: [];
      };
      leads: {
        Row: {
          id: string;
          name: string;
          brand_name: string;
          email: string;
          website: string | null;
          phone: string | null;
          services: string[];
          budget: string | null;
          message: string;
          status: 'new' | 'contacted' | 'closed';
          created_at: string;
          updated_at: string | null;
          converted_brand_id: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          brand_name: string;
          email: string;
          website?: string | null;
          phone?: string | null;
          services?: string[];
          budget?: string | null;
          message?: string;
          status?: 'new' | 'contacted' | 'closed';
          created_at?: string;
          updated_at?: string | null;
          converted_brand_id?: string | null;
        };
        Update: { status?: 'new' | 'contacted' | 'closed'; updated_at?: string | null; converted_brand_id?: string | null };
        Relationships: [];
      };
      brief_pricing: {
        Row: { brief_id: string; creator_pay: number; updated_at: string; negotiable: boolean };
        Insert: { brief_id: string; creator_pay: number; updated_at?: string; negotiable?: boolean };
        Update: { brief_id?: string; creator_pay?: number; updated_at?: string; negotiable?: boolean };
        Relationships: [];
      };
      brief_target_categories: {
        Row: { brief_id: string; category_id: string };
        Insert: { brief_id: string; category_id: string };
        Update: { brief_id?: string; category_id?: string };
        Relationships: [];
      };
      creator_payout_details: {
        Row: {
          id: string;
          creator_id: string;
          account_holder_name: string | null;
          bank_name: string | null;
          account_number: string | null;
          ifsc: string | null;
          pan_number: string | null;
          upi_id: string | null;
          created_at: string;
          updated_at: string;
          legal_name: string | null;
          gst_registered: boolean;
          gstin: string | null;
          billing_address_line1: string | null;
          billing_address_line2: string | null;
          billing_city: string | null;
          billing_state: string | null;
          billing_pincode: string | null;
          bank_changed_at: string | null;
        };
        Insert: {
          id?: string;
          creator_id: string;
          account_holder_name?: string | null;
          bank_name?: string | null;
          account_number?: string | null;
          ifsc?: string | null;
          pan_number?: string | null;
          upi_id?: string | null;
          created_at?: string;
          updated_at?: string;
          legal_name?: string | null;
          gst_registered?: boolean;
          gstin?: string | null;
          billing_address_line1?: string | null;
          billing_address_line2?: string | null;
          billing_city?: string | null;
          billing_state?: string | null;
          billing_pincode?: string | null;
          bank_changed_at?: string | null;
        };
        Update: {
          id?: string;
          creator_id?: string;
          account_holder_name?: string | null;
          bank_name?: string | null;
          account_number?: string | null;
          ifsc?: string | null;
          pan_number?: string | null;
          upi_id?: string | null;
          created_at?: string;
          updated_at?: string;
          legal_name?: string | null;
          gst_registered?: boolean;
          gstin?: string | null;
          billing_address_line1?: string | null;
          billing_address_line2?: string | null;
          billing_city?: string | null;
          billing_state?: string | null;
          billing_pincode?: string | null;
          bank_changed_at?: string | null;
        };
        Relationships: [];
      };
      brief_approvals: {
        Row: {
          id: string;
          brief_id: string;
          creator_id: string;
          stage_label: string;
          link: string | null;
          details: string | null;
          status: BriefApprovalStatus;
          brand_note: string | null;
          created_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          brief_id: string;
          creator_id: string;
          stage_label: string;
          link?: string | null;
          details?: string | null;
          status?: BriefApprovalStatus;
          brand_note?: string | null;
          created_at?: string;
          responded_at?: string | null;
        };
        Update: {
          id?: string;
          brief_id?: string;
          creator_id?: string;
          stage_label?: string;
          link?: string | null;
          details?: string | null;
          status?: BriefApprovalStatus;
          brand_note?: string | null;
          created_at?: string;
          responded_at?: string | null;
        };
        Relationships: [];
      };
      creator_shipping_addresses: {
        Row: {
          id: string;
          creator_id: string;
          recipient_name: string;
          phone: string;
          address_line1: string;
          address_line2: string | null;
          city: string;
          state: string | null;
          pincode: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          recipient_name: string;
          phone: string;
          address_line1: string;
          address_line2?: string | null;
          city: string;
          state?: string | null;
          pincode?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          recipient_name?: string;
          phone?: string;
          address_line1?: string;
          address_line2?: string | null;
          city?: string;
          state?: string | null;
          pincode?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      brief_creators: {
        Row: {
          extra_days: number;
          product_problem: 'late' | 'lost' | 'damaged' | null;
          product_problem_note: string | null;
          product_problem_at: string | null;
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
          mou_file_path: string | null;
          signed_mou_path: string | null;
          signed_mou_uploaded_at: string | null;
          signed_mou_feedback: string | null;
          finalized_at: string | null;
          shipping_status: ShippingStatus;
          shipping_tracking: string | null;
          shipped_at: string | null;
          delivered_at: string | null;
          completed_at: string | null;
          payment_completed_at: string | null;
          video_due_date: string | null;
        };
        Insert: {
          extra_days?: number;
          product_problem?: 'late' | 'lost' | 'damaged' | null;
          product_problem_note?: string | null;
          product_problem_at?: string | null;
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
          mou_file_path?: string | null;
          signed_mou_path?: string | null;
          signed_mou_uploaded_at?: string | null;
          signed_mou_feedback?: string | null;
          finalized_at?: string | null;
          shipping_status?: ShippingStatus;
          shipping_tracking?: string | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          completed_at?: string | null;
          payment_completed_at?: string | null;
          video_due_date?: string | null;
        };
        Update: {
          extra_days?: number;
          product_problem?: 'late' | 'lost' | 'damaged' | null;
          product_problem_note?: string | null;
          product_problem_at?: string | null;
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
          mou_file_path?: string | null;
          signed_mou_path?: string | null;
          signed_mou_uploaded_at?: string | null;
          signed_mou_feedback?: string | null;
          finalized_at?: string | null;
          shipping_status?: ShippingStatus;
          shipping_tracking?: string | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          completed_at?: string | null;
          payment_completed_at?: string | null;
          video_due_date?: string | null;
        };
        Relationships: [];
      };
      deliverables: {
        Row: {
          extra_round_allowed: boolean;
          paid_revisions: number;
          id: string;
          brief_id: string;
          creator_id: string;
          type: DeliverableType;
          content: string;
          revision: number;
          slot: number;
          status: DeliverableStatus;
          rejected_by: DeliverableRejectedBy | null;
          feedback: string | null;
          submitted_at: string;
          admin_review_started_at: string | null;
          admin_decided_at: string | null;
          brand_decided_at: string | null;
        };
        Insert: {
          extra_round_allowed?: boolean;
          paid_revisions?: number;
          id?: string;
          brief_id: string;
          creator_id: string;
          type: DeliverableType;
          content: string;
          revision?: number;
          slot?: number;
          status?: DeliverableStatus;
          rejected_by?: DeliverableRejectedBy | null;
          feedback?: string | null;
          submitted_at?: string;
          admin_review_started_at?: string | null;
          admin_decided_at?: string | null;
          brand_decided_at?: string | null;
        };
        Update: {
          extra_round_allowed?: boolean;
          paid_revisions?: number;
          id?: string;
          brief_id?: string;
          creator_id?: string;
          type?: DeliverableType;
          content?: string;
          revision?: number;
          slot?: number;
          status?: DeliverableStatus;
          rejected_by?: DeliverableRejectedBy | null;
          feedback?: string | null;
          submitted_at?: string;
          admin_review_started_at?: string | null;
          admin_decided_at?: string | null;
          brand_decided_at?: string | null;
        };
        Relationships: [];
      };
      brand_inquiries: {
        Row: {
          id: string;
          company_name: string;
          contact_name: string;
          email: string;
          phone: string | null;
          message: string;
          help_type: BrandInquiryHelpType;
          business_status: BrandInquiryBusinessStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_name: string;
          contact_name: string;
          email: string;
          phone?: string | null;
          message?: string;
          help_type: BrandInquiryHelpType;
          business_status: BrandInquiryBusinessStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_name?: string;
          contact_name?: string;
          email?: string;
          phone?: string | null;
          message?: string;
          help_type?: BrandInquiryHelpType;
          business_status?: BrandInquiryBusinessStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      creator_agreement_acceptances: {
        Row: {
          id: string;
          creator_id: string;
          agreement_version: number;
          accepted_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          agreement_version: number;
          accepted_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          agreement_version?: number;
          accepted_at?: string;
        };
        Relationships: [];
      };
      campaigns: {
        Row: {
          id: string;
          brand_id: string;
          name: string;
          status: CampaignStatus;
          owner_email: string | null;
          starts_on: string | null;
          due_on: string | null;
          request_note: string | null;
          requested_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          paused_at: string | null;
          pause_reason: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          brand_id: string;
          name: string;
          status?: CampaignStatus;
          owner_email?: string | null;
          starts_on?: string | null;
          due_on?: string | null;
          request_note?: string | null;
          requested_at?: string | null;
          completed_at?: string | null;
          cancelled_at?: string | null;
          paused_at?: string | null;
          pause_reason?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          brand_id?: string;
          name?: string;
          status?: CampaignStatus;
          owner_email?: string | null;
          starts_on?: string | null;
          due_on?: string | null;
          request_note?: string | null;
          requested_at?: string | null;
          completed_at?: string | null;
          cancelled_at?: string | null;
          paused_at?: string | null;
          pause_reason?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      campaign_finance: {
        Row: { campaign_id: string; creator_budget: number | null; brand_fee: number | null; updated_at: string; updated_by: string | null };
        Insert: { campaign_id: string; creator_budget?: number | null; brand_fee?: number | null; updated_at?: string; updated_by?: string | null };
        Update: { creator_budget?: number | null; brand_fee?: number | null; updated_at?: string; updated_by?: string | null };
        Relationships: [];
      };
      ad_rights_extensions: {
        Row: { id: string; brief_id: string; creator_id: string; months: number; fee: number; state: 'proposed' | 'accepted' | 'declined' | 'withdrawn'; proposed_by: string; proposed_at: string; answered_at: string | null; paid_on: string | null; reference: string | null; recorded_by: string | null };
        Insert: { id?: string; brief_id: string; creator_id: string; months: number; fee: number; proposed_by: string };
        Update: { state?: 'proposed' | 'accepted' | 'declined' | 'withdrawn'; answered_at?: string | null; paid_on?: string | null; reference?: string | null; recorded_by?: string | null };
        Relationships: [];
      };
      video_comments: {
        Row: {
          dismissed_at?: string | null;
          id: string;
          deliverable_id: string;
          brief_id: string;
          author: 'brand' | 'bcn';
          author_name: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          deliverable_id: string;
          brief_id: string;
          author: 'brand' | 'bcn';
          author_name: string;
          body: string;
          created_at?: string;
        };
        Update: { dismissed_at?: string | null };
        Relationships: [];
      };
      deal_offers: {
        Row: {
          ad_rights_months: number | null;
          ad_rights_fee: number;
          posting_fee: number;
          id: string;
          brief_id: string;
          creator_id: string;
          from_party: OfferParty;
          videos: number;
          fee_per_video: number;
          statics: number;
          fee_per_static: number;
          reason: string | null;
          is_final: boolean;
          outcome: OfferOutcome | null;
          created_by: string;
          created_at: string;
          decided_at: string | null;
        };
        Insert: {
          ad_rights_months?: number | null;
          ad_rights_fee?: number;
          posting_fee?: number;
          id?: string;
          brief_id: string;
          creator_id: string;
          from_party: OfferParty;
          videos: number;
          fee_per_video: number;
          statics?: number;
          fee_per_static?: number;
          reason?: string | null;
          is_final?: boolean;
          outcome?: OfferOutcome | null;
          created_by: string;
          created_at?: string;
          decided_at?: string | null;
        };
        Update: { outcome?: OfferOutcome | null; decided_at?: string | null };
        Relationships: [];
      };
      campaign_creators: {
        Row: {
          product_to_return?: boolean;
          product_returned_at?: string | null;
          campaign_id: string;
          creator_id: string;
          agreement_file_path: string | null;
          agreement_sent_at: string | null;
          signed_file_path: string | null;
          signed_at: string | null;
          signed_feedback: string | null;
          dropped_at: string | null;
          settlement_amount: number | null;
          /** Migration 0063; missing before it. */
          dropped_by?: string | null;
          drop_reason?: string | null;
          settlement_paid_on?: string | null;
          settlement_reference?: string | null;
          created_at: string;
        };
        Insert: {
          campaign_id: string;
          creator_id: string;
          agreement_file_path?: string | null;
          agreement_sent_at?: string | null;
          signed_file_path?: string | null;
          signed_at?: string | null;
          signed_feedback?: string | null;
          dropped_at?: string | null;
          settlement_amount?: number | null;
          created_at?: string;
        };
        Update: {
          product_to_return?: boolean;
          product_returned_at?: string | null;
          agreement_file_path?: string | null;
          agreement_sent_at?: string | null;
          signed_file_path?: string | null;
          signed_at?: string | null;
          signed_feedback?: string | null;
          dropped_at?: string | null;
          settlement_amount?: number | null;
          settlement_paid_on?: string | null;
          settlement_reference?: string | null;
        };
        Relationships: [];
      };
      invoices: {
        Row: {
          id: string;
          campaign_id: string;
          creator_id: string;
          number: string;
          issued_on: string;
          lines: Json;
          subtotal: number;
          gst_rate: number;
          gst_amount: number;
          total: number;
          seller: Json;
          status: InvoiceStatus;
          return_reason: string | null;
          legacy_file: string | null;
          pdf_path: string | null;
          sent_at: string;
          decided_at: string | null;
          decided_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          creator_id: string;
          number: string;
          issued_on?: string;
          lines?: Json;
          subtotal: number;
          gst_rate?: number;
          gst_amount?: number;
          total: number;
          seller?: Json;
          status?: InvoiceStatus;
          return_reason?: string | null;
          legacy_file?: string | null;
          pdf_path?: string | null;
          sent_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          created_at?: string;
        };
        Update: {
          status?: InvoiceStatus;
          return_reason?: string | null;
          pdf_path?: string | null;
          decided_at?: string | null;
          decided_by?: string | null;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          invoice_id: string;
          amount: number;
          method: PaymentMethod;
          reference: string | null;
          provider: string | null;
          provider_ref: string | null;
          status: PaymentStatus;
          paid_on: string;
          recorded_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          amount: number;
          method?: PaymentMethod;
          reference?: string | null;
          provider?: string | null;
          provider_ref?: string | null;
          status?: PaymentStatus;
          paid_on?: string;
          recorded_by: string;
          created_at?: string;
        };
        Update: { status?: PaymentStatus; reference?: string | null; provider_ref?: string | null };
        Relationships: [];
      };
    };
    Views: {
      campaign_stats: {
        Row: {
          campaign_id: string;
          briefs: number;
          videos_needed: number;
          videos_placed: number;
          videos_approved: number;
          creators: number;
          open_offers: number;
          committed: number;
          creators_paid: number;
          paid_amount: number;
          /** Out in open offers (migration 0063). */
          offered?: number;
        };
        Relationships: [];
      };
    };

    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      record_system_event: {
        Args: { p_level: string; p_source: string; p_message: string; p_details: Json; p_fingerprint: string };
        Returns: undefined;
      };
      system_health_checks: { Args: Record<PropertyKey, never>; Returns: Json };
      rate_limit_hit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: { allowed: boolean; retry_after_seconds: number }[];
      };
      creator_can_invoice: { Args: { p_campaign: string; p_creator: string }; Returns: boolean };
      accept_application: { Args: { p_application: string; p_videos: number; p_fee_video: number; p_statics: number; p_fee_static: number; p_actor: string; p_ad_months?: number | null; p_ad_fee?: number; p_posting?: number }; Returns: undefined };
      brief_slot_holders: { Args: { p_brief: string }; Returns: { creator_id: string; agreed: boolean }[] };
      request_campaign_transfer: { Args: { p_campaign: string; p_actor: string; p_to: string; p_note: string | null }; Returns: string };
      answer_campaign_transfer: { Args: { p_transfer: string; p_actor: string; p_answer: string }; Returns: string };
      drop_creator: { Args: { p_campaign: string; p_creator: string; p_amount: number; p_reason: string; p_actor: string }; Returns: undefined };
      accept_deal: { Args: { p_brief: string; p_creator: string; p_offer: string; p_withdraw: string | null; p_actor: string }; Returns: undefined };
      brand_answer_script: { Args: { p_deliverable: string; p_brand: string; p_approve: boolean; p_note: string | null }; Returns: undefined };
      open_paid_revision: { Args: { p_deliverable: string; p_fee: number; p_note: string; p_actor: string }; Returns: undefined };
      resume_campaign: { Args: { p_campaign: string }; Returns: number };
      cancel_campaign_with_settlement: { Args: { p_campaign: string; p_settlements: Json; p_reason: string; p_actor: string }; Returns: undefined };
      campaign_blockers: {
        Args: { p_campaign: string };
        Returns: { open_offers: number; unpaid_creators: number; unapproved_videos: number }[];
      };
    };
    Enums: {
      creator_status: CreatorStatus;
      brand_status: BrandStatus;
      brief_decision: BriefDecision;
      deliverable_type: DeliverableType;
      deliverable_status: DeliverableStatus;
      deliverable_rejected_by: DeliverableRejectedBy;
      shipping_status_type: ShippingStatus;
      social_platform: SocialPlatform;
    };
    CompositeTypes: { [_ in never]: never };
  };
}
