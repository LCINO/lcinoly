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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_analytics_summaries: {
        Row: {
          created_at: string
          date_range_days: number
          generated_at: string
          id: string
          summary: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_range_days: number
          generated_at?: string
          id?: string
          summary: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_range_days?: number
          generated_at?: string
          id?: string
          summary?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_provider_configs: {
        Row: {
          api_key: string | null
          base_url: string | null
          created_at: string
          feature_key: string
          id: string
          model: string | null
          provider: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          api_key?: string | null
          base_url?: string | null
          created_at?: string
          feature_key: string
          id?: string
          model?: string | null
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          api_key?: string | null
          base_url?: string | null
          created_at?: string
          feature_key?: string
          id?: string
          model?: string | null
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value_int: number | null
          value_text: string | null
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value_int?: number | null
          value_text?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value_int?: number | null
          value_text?: string | null
        }
        Relationships: []
      }
      bio_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      bio_links: {
        Row: {
          bio_page_id: string
          created_at: string
          display_order: number
          id: string
          link_id: string
        }
        Insert: {
          bio_page_id: string
          created_at?: string
          display_order?: number
          id?: string
          link_id: string
        }
        Update: {
          bio_page_id?: string
          created_at?: string
          display_order?: number
          id?: string
          link_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_links_bio_page_id_fkey"
            columns: ["bio_page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bio_links_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "links"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_page_blocks: {
        Row: {
          bio_page_id: string
          block_type: string
          config: Json
          created_at: string
          display_order: number
          id: string
          updated_at: string
        }
        Insert: {
          bio_page_id: string
          block_type: string
          config?: Json
          created_at?: string
          display_order?: number
          id?: string
          updated_at?: string
        }
        Update: {
          bio_page_id?: string
          block_type?: string
          config?: Json
          created_at?: string
          display_order?: number
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_page_blocks_bio_page_id_fkey"
            columns: ["bio_page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_page_subscribers: {
        Row: {
          bio_page_id: string
          email: string
          id: string
          subscribed_at: string
        }
        Insert: {
          bio_page_id: string
          email: string
          id?: string
          subscribed_at?: string
        }
        Update: {
          bio_page_id?: string
          email?: string
          id?: string
          subscribed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_page_subscribers_bio_page_id_fkey"
            columns: ["bio_page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_page_views: {
        Row: {
          bio_page_id: string
          id: string
          viewed_at: string
        }
        Insert: {
          bio_page_id: string
          id?: string
          viewed_at?: string
        }
        Update: {
          bio_page_id?: string
          id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_page_views_bio_page_id_fkey"
            columns: ["bio_page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_pages: {
        Row: {
          avatar_url: string | null
          background_color: string | null
          background_image_url: string | null
          bio_text: string | null
          brand_hover_enabled: boolean
          brand_hover_style: string
          created_at: string
          display_name: string | null
          display_template: string | null
          domain_id: string | null
          expires_at: string | null
          facebook_pixel_id: string | null
          folder_id: string | null
          font_family: string | null
          google_analytics_id: string | null
          gradient_color: string | null
          id: string
          show_adult_warning: boolean
          show_cookie_consent: boolean
          show_footer: boolean
          show_header: boolean
          show_share_button: boolean
          show_verified_icon: boolean
          text_color: string | null
          theme_preset: string | null
          updated_at: string
          use_subdomain: boolean
          user_id: string
          username: string
        }
        Insert: {
          avatar_url?: string | null
          background_color?: string | null
          background_image_url?: string | null
          bio_text?: string | null
          brand_hover_enabled?: boolean
          brand_hover_style?: string
          created_at?: string
          display_name?: string | null
          display_template?: string | null
          domain_id?: string | null
          expires_at?: string | null
          facebook_pixel_id?: string | null
          folder_id?: string | null
          font_family?: string | null
          google_analytics_id?: string | null
          gradient_color?: string | null
          id?: string
          show_adult_warning?: boolean
          show_cookie_consent?: boolean
          show_footer?: boolean
          show_header?: boolean
          show_share_button?: boolean
          show_verified_icon?: boolean
          text_color?: string | null
          theme_preset?: string | null
          updated_at?: string
          use_subdomain?: boolean
          user_id: string
          username: string
        }
        Update: {
          avatar_url?: string | null
          background_color?: string | null
          background_image_url?: string | null
          bio_text?: string | null
          brand_hover_enabled?: boolean
          brand_hover_style?: string
          created_at?: string
          display_name?: string | null
          display_template?: string | null
          domain_id?: string | null
          expires_at?: string | null
          facebook_pixel_id?: string | null
          folder_id?: string | null
          font_family?: string | null
          google_analytics_id?: string | null
          gradient_color?: string | null
          id?: string
          show_adult_warning?: boolean
          show_cookie_consent?: boolean
          show_footer?: boolean
          show_header?: boolean
          show_share_button?: boolean
          show_verified_icon?: boolean
          text_color?: string | null
          theme_preset?: string | null
          updated_at?: string
          use_subdomain?: boolean
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_pages_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "custom_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bio_pages_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "bio_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      clicks: {
        Row: {
          browser: string | null
          city: string | null
          clicked_at: string
          client_click_id: string | null
          country: string | null
          device_type: string | null
          id: string
          ip_hash: string | null
          language: string | null
          link_id: string
          os: string | null
          referrer: string | null
          user_agent: string | null
        }
        Insert: {
          browser?: string | null
          city?: string | null
          clicked_at?: string
          client_click_id?: string | null
          country?: string | null
          device_type?: string | null
          id?: string
          ip_hash?: string | null
          language?: string | null
          link_id: string
          os?: string | null
          referrer?: string | null
          user_agent?: string | null
        }
        Update: {
          browser?: string | null
          city?: string | null
          clicked_at?: string
          client_click_id?: string | null
          country?: string | null
          device_type?: string | null
          id?: string
          ip_hash?: string | null
          language?: string | null
          link_id?: string
          os?: string | null
          referrer?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "links"
            referencedColumns: ["id"]
          },
        ]
      }
      conversion_events: {
        Row: {
          client_click_id: string | null
          converted_at: string
          id: string
          link_id: string
          value: number | null
        }
        Insert: {
          client_click_id?: string | null
          converted_at?: string
          id?: string
          link_id: string
          value?: number | null
        }
        Update: {
          client_click_id?: string | null
          converted_at?: string
          id?: string
          link_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "conversion_events_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "links"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_domains: {
        Row: {
          created_at: string
          custom_404_url: string | null
          domain: string
          favicon_url: string | null
          id: string
          is_primary: boolean
          user_id: string
          verification_status: string
        }
        Insert: {
          created_at?: string
          custom_404_url?: string | null
          domain: string
          favicon_url?: string | null
          id?: string
          is_primary?: boolean
          user_id: string
          verification_status?: string
        }
        Update: {
          created_at?: string
          custom_404_url?: string | null
          domain?: string
          favicon_url?: string | null
          id?: string
          is_primary?: boolean
          user_id?: string
          verification_status?: string
        }
        Relationships: []
      }
      dashboard_layouts: {
        Row: {
          created_at: string
          date_range_days: number
          id: string
          layout: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_range_days?: number
          id?: string
          layout?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_range_days?: number
          id?: string
          layout?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      domain_brand_colors: {
        Row: {
          color_hex: string
          domain: string
          extracted_at: string
        }
        Insert: {
          color_hex: string
          domain: string
          extracted_at?: string
        }
        Update: {
          color_hex?: string
          domain?: string
          extracted_at?: string
        }
        Relationships: []
      }
      link_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      link_redirect_rules: {
        Row: {
          created_at: string
          id: string
          link_id: string
          redirect_url: string
          target_browser: string | null
          target_country: string | null
          target_os: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          link_id: string
          redirect_url: string
          target_browser?: string | null
          target_country?: string | null
          target_os?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          link_id?: string
          redirect_url?: string
          target_browser?: string | null
          target_country?: string | null
          target_os?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "link_redirect_rules_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "links"
            referencedColumns: ["id"]
          },
        ]
      }
      links: {
        Row: {
          anon_session_id: string | null
          backup_url_1: string | null
          backup_url_2: string | null
          click_count: number
          cloaking_enabled: boolean
          created_at: string
          cta_banner_bg_color: string | null
          cta_banner_enabled: boolean
          cta_banner_logo_url: string | null
          cta_banner_position: string | null
          cta_banner_redirect_url: string | null
          cta_banner_text: string | null
          cta_banner_text_color: string | null
          custom_alias: boolean
          domain_id: string | null
          expires_at: string | null
          favicon_url: string | null
          fb_pixel_id: string | null
          folder_id: string | null
          ga_measurement_id: string | null
          google_ads_id: string | null
          has_redirect_rules: boolean
          id: string
          is_active: boolean
          is_safe: boolean
          og_description: string | null
          og_image_url: string | null
          og_platform_overrides: Json | null
          og_title: string | null
          original_url: string
          password_hash: string | null
          redirect_type: string
          short_code: string
          starts_at: string | null
          tags: string[]
          title: string | null
          track_conversions: boolean
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          anon_session_id?: string | null
          backup_url_1?: string | null
          backup_url_2?: string | null
          click_count?: number
          cloaking_enabled?: boolean
          created_at?: string
          cta_banner_bg_color?: string | null
          cta_banner_enabled?: boolean
          cta_banner_logo_url?: string | null
          cta_banner_position?: string | null
          cta_banner_redirect_url?: string | null
          cta_banner_text?: string | null
          cta_banner_text_color?: string | null
          custom_alias?: boolean
          domain_id?: string | null
          expires_at?: string | null
          favicon_url?: string | null
          fb_pixel_id?: string | null
          folder_id?: string | null
          ga_measurement_id?: string | null
          google_ads_id?: string | null
          has_redirect_rules?: boolean
          id?: string
          is_active?: boolean
          is_safe?: boolean
          og_description?: string | null
          og_image_url?: string | null
          og_platform_overrides?: Json | null
          og_title?: string | null
          original_url: string
          password_hash?: string | null
          redirect_type?: string
          short_code: string
          starts_at?: string | null
          tags?: string[]
          title?: string | null
          track_conversions?: boolean
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          anon_session_id?: string | null
          backup_url_1?: string | null
          backup_url_2?: string | null
          click_count?: number
          cloaking_enabled?: boolean
          created_at?: string
          cta_banner_bg_color?: string | null
          cta_banner_enabled?: boolean
          cta_banner_logo_url?: string | null
          cta_banner_position?: string | null
          cta_banner_redirect_url?: string | null
          cta_banner_text?: string | null
          cta_banner_text_color?: string | null
          custom_alias?: boolean
          domain_id?: string | null
          expires_at?: string | null
          favicon_url?: string | null
          fb_pixel_id?: string | null
          folder_id?: string | null
          ga_measurement_id?: string | null
          google_ads_id?: string | null
          has_redirect_rules?: boolean
          id?: string
          is_active?: boolean
          is_safe?: boolean
          og_description?: string | null
          og_image_url?: string | null
          og_platform_overrides?: Json | null
          og_title?: string | null
          original_url?: string
          password_hash?: string | null
          redirect_type?: string
          short_code?: string
          starts_at?: string | null
          tags?: string[]
          title?: string | null
          track_conversions?: boolean
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "links_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "custom_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "links_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "link_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      media_files: {
        Row: {
          created_at: string
          height: number | null
          id: string
          mime_type: string
          name: string
          path: string
          signed_url: string | null
          signed_url_expires_at: string | null
          size_bytes: number
          updated_at: string
          user_id: string
          width: number | null
        }
        Insert: {
          created_at?: string
          height?: number | null
          id?: string
          mime_type: string
          name: string
          path: string
          signed_url?: string | null
          signed_url_expires_at?: string | null
          size_bytes: number
          updated_at?: string
          user_id: string
          width?: number | null
        }
        Update: {
          created_at?: string
          height?: number | null
          id?: string
          mime_type?: string
          name?: string
          path?: string
          signed_url?: string | null
          signed_url_expires_at?: string | null
          size_bytes?: number
          updated_at?: string
          user_id?: string
          width?: number | null
        }
        Relationships: []
      }
      media_settings: {
        Row: {
          adult_keyword_blocklist: string[]
          allowed_mime_types: string[]
          block_adult_content: boolean
          id: boolean
          max_file_size_bytes: number
          per_user_quota_bytes: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          adult_keyword_blocklist?: string[]
          allowed_mime_types?: string[]
          block_adult_content?: boolean
          id?: boolean
          max_file_size_bytes?: number
          per_user_quota_bytes?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          adult_keyword_blocklist?: string[]
          allowed_mime_types?: string[]
          block_adult_content?: boolean
          id?: boolean
          max_file_size_bytes?: number
          per_user_quota_bytes?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      platform_integrations: {
        Row: {
          config: Json
          created_at: string
          id: string
          integration_name: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          integration_name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          integration_name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      pro_waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pwa_install_events: {
        Row: {
          created_at: string
          event: string
          id: string
          platform: string | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event: string
          id?: string
          platform?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          platform?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      pwa_installed_visits: {
        Row: {
          first_seen_at: string
          id: string
          user_id: string
          visited_on: string
        }
        Insert: {
          first_seen_at?: string
          id?: string
          user_id: string
          visited_on?: string
        }
        Update: {
          first_seen_at?: string
          id?: string
          user_id?: string
          visited_on?: string
        }
        Relationships: []
      }
      rate_limit_logs: {
        Row: {
          action_type: string
          blocked: boolean
          created_at: string
          id: string
          ip_hash: string | null
          user_id: string | null
        }
        Insert: {
          action_type: string
          blocked?: boolean
          created_at?: string
          id?: string
          ip_hash?: string | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          blocked?: boolean
          created_at?: string
          id?: string
          ip_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      rate_limit_settings: {
        Row: {
          key: string
          max_actions: number
          updated_at: string
          updated_by: string | null
          window_seconds: number
        }
        Insert: {
          key: string
          max_actions: number
          updated_at?: string
          updated_by?: string | null
          window_seconds: number
        }
        Update: {
          key?: string
          max_actions?: number
          updated_at?: string
          updated_by?: string | null
          window_seconds?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      admin_media_top_users: {
        Args: { _limit?: number }
        Returns: {
          email: string
          file_count: number
          used_bytes: number
          user_id: string
        }[]
      }
      admin_pwa_daily_events: {
        Args: { _end: string; _start: string }
        Returns: {
          count: number
          day: string
          event: string
        }[]
      }
      admin_pwa_event_counts: {
        Args: { _end: string; _start: string }
        Returns: {
          count: number
          event: string
        }[]
      }
      admin_pwa_return_rates: {
        Args: never
        Returns: {
          installed_users: number
          rate: number
          returned_users: number
          window_days: number
        }[]
      }
      admin_rate_limit_usage: {
        Args: { _bucket_seconds: number; _lookback_seconds: number }
        Returns: {
          action_type: string
          allowed_count: number
          blocked_count: number
          bucket_start: string
        }[]
      }
      check_rate_limit: {
        Args: {
          _action_type: string
          _max_actions: number
          _window_seconds: number
        }
        Returns: boolean
      }
      check_redirect_rate_limit: {
        Args: {
          _ip_hash: string
          _max_actions?: number
          _window_seconds?: number
        }
        Returns: boolean
      }
      claim_anonymous_links: {
        Args: { _anon_session_id: string }
        Returns: number
      }
      cleanup_old_clicks: { Args: never; Returns: number }
      cleanup_unclaimed_anonymous_links: { Args: never; Returns: number }
      create_anonymous_link: {
        Args: {
          _anon_session_id: string
          _favicon_url?: string
          _ip_hash?: string
          _max_actions?: number
          _url: string
          _window_seconds?: number
        }
        Returns: Json
      }
      get_ai_provider_configs: {
        Args: never
        Returns: {
          base_url: string
          feature_key: string
          has_api_key: boolean
          model: string
          provider: string
          updated_at: string
        }[]
      }
      get_bio_page:
        | {
            Args: { _domain_id?: string; _username: string }
            Returns: {
              avatar_url: string
              background_color: string
              background_image_url: string
              bio_text: string
              display_name: string
              display_order: number
              display_template: string
              facebook_pixel_id: string
              font_family: string
              google_analytics_id: string
              gradient_color: string
              link_id: string
              link_title: string
              original_url: string
              short_code: string
              show_adult_warning: boolean
              show_cookie_consent: boolean
              show_footer: boolean
              show_header: boolean
              show_share_button: boolean
              show_verified_icon: boolean
              text_color: string
              theme_preset: string
              username: string
            }[]
          }
        | {
            Args: {
              _domain_id?: string
              _use_subdomain?: boolean
              _username: string
            }
            Returns: {
              avatar_url: string
              background_color: string
              background_image_url: string
              bio_text: string
              brand_hover_enabled: boolean
              brand_hover_style: string
              display_name: string
              display_order: number
              display_template: string
              facebook_pixel_id: string
              font_family: string
              google_analytics_id: string
              gradient_color: string
              link_id: string
              link_title: string
              original_url: string
              short_code: string
              show_adult_warning: boolean
              show_cookie_consent: boolean
              show_footer: boolean
              show_header: boolean
              show_share_button: boolean
              show_verified_icon: boolean
              text_color: string
              theme_preset: string
              username: string
            }[]
          }
      get_bio_page_blocks:
        | {
            Args: { _domain_id?: string; _username: string }
            Returns: {
              block_type: string
              config: Json
              display_order: number
              id: string
              link_original_url: string
              link_short_code: string
              link_title: string
            }[]
          }
        | {
            Args: {
              _domain_id?: string
              _use_subdomain?: boolean
              _username: string
            }
            Returns: {
              block_type: string
              config: Json
              display_order: number
              id: string
              link_original_url: string
              link_short_code: string
              link_title: string
            }[]
          }
      get_bio_page_view_counts: {
        Args: { _bio_page_ids: string[] }
        Returns: {
          bio_page_id: string
          last_7d: number
          total: number
        }[]
      }
      get_cloudflare_credentials: {
        Args: never
        Returns: {
          cloudflare_account_id: string
          cloudflare_api_token: string
          cloudflare_zone_id: string
        }[]
      }
      get_cloudflare_integration_status: {
        Args: never
        Returns: {
          has_account_id: boolean
          has_token: boolean
          has_zone_id: boolean
          updated_at: string
        }[]
      }
      get_create_rate_retry_seconds: {
        Args: { _action_type: string; _window_seconds: number }
        Returns: number
      }
      get_domain_id_by_hostname: { Args: { _host: string }; Returns: string }
      get_domain_status_by_hostname: {
        Args: { _host: string }
        Returns: {
          custom_404_url: string
          favicon_url: string
          id: string
          verification_status: string
        }[]
      }
      get_link_for_redirect: {
        Args: { p_domain_id?: string; p_short_code: string }
        Returns: {
          backup_url_1: string
          backup_url_2: string
          cloaking_enabled: boolean
          cta_banner_bg_color: string
          cta_banner_enabled: boolean
          cta_banner_logo_url: string
          cta_banner_position: string
          cta_banner_redirect_url: string
          cta_banner_text: string
          cta_banner_text_color: string
          expires_at: string
          fb_pixel_id: string
          ga_measurement_id: string
          google_ads_id: string
          has_password: boolean
          has_redirect_rules: boolean
          is_active: boolean
          link_id: string
          not_yet_active: boolean
          original_url: string
          redirect_type: string
          track_conversions: boolean
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }[]
      }
      get_link_og: {
        Args: { _domain_id?: string; _short_code: string }
        Returns: {
          destination: string
          has_password: boolean
          og_description: string
          og_image_url: string
          og_platform_overrides: Json
          og_title: string
        }[]
      }
      get_media_usage: {
        Args: { _user_id?: string }
        Returns: {
          file_count: number
          quota_bytes: number
          used_bytes: number
        }[]
      }
      get_redirect_rate_retry_seconds: {
        Args: { _ip_hash: string; _window_seconds: number }
        Returns: number
      }
      grant_admin_by_email: { Args: { _email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hash_link_password: { Args: { _password: string }; Returns: string }
      increment_link_click: {
        Args: { _short_code: string }
        Returns: undefined
      }
      is_short_code_available: {
        Args: { _code: string; _domain_id?: string; _exclude_link_id?: string }
        Returns: boolean
      }
      is_username_available: {
        Args: {
          _domain_id?: string
          _exclude_bio_page_id?: string
          _use_subdomain?: boolean
          _username: string
        }
        Returns: boolean
      }
      list_admin_users: {
        Args: never
        Returns: {
          created_at: string
          email: string
          user_id: string
        }[]
      }
      log_bio_page_view:
        | {
            Args: { _domain_id?: string; _username: string }
            Returns: undefined
          }
        | {
            Args: {
              _domain_id?: string
              _use_subdomain?: boolean
              _username: string
            }
            Returns: undefined
          }
      log_click:
        | {
            Args: {
              _ip_hash?: string
              _referrer?: string
              _short_code: string
              _user_agent?: string
              p_browser?: string
              p_city?: string
              p_country?: string
              p_device_type?: string
              p_domain_id?: string
              p_os?: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _ip_hash?: string
              _referrer?: string
              _short_code: string
              _user_agent?: string
              p_browser?: string
              p_city?: string
              p_country?: string
              p_device_type?: string
              p_domain_id?: string
              p_language?: string
              p_os?: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _ip_hash?: string
              _referrer?: string
              _short_code: string
              _user_agent?: string
              p_browser?: string
              p_city?: string
              p_client_click_id?: string
              p_country?: string
              p_device_type?: string
              p_domain_id?: string
              p_language?: string
              p_os?: string
            }
            Returns: undefined
          }
      pwa_last_dismissed_at: { Args: never; Returns: string }
      remove_custom_domain: { Args: { p_domain_id: string }; Returns: Json }
      resolve_link_redirect_rule: {
        Args: {
          _browser: string
          _country: string
          _link_id: string
          _os: string
        }
        Returns: string
      }
      revoke_admin_by_user: { Args: { _user_id: string }; Returns: undefined }
      save_ai_provider_config: {
        Args: {
          _api_key?: string
          _base_url?: string
          _feature_key: string
          _model?: string
          _provider: string
        }
        Returns: boolean
      }
      save_cloudflare_integration: {
        Args: { _account_id: string; _token: string; _zone_id: string }
        Returns: boolean
      }
      subscribe_bio_page: {
        Args: { _email: string; _ip_hash?: string; _username: string }
        Returns: string
      }
      verify_link_password: {
        Args: { _password: string; _short_code: string }
        Returns: string
      }
      verify_link_password_with_backups: {
        Args: { _domain_id?: string; _password: string; _short_code: string }
        Returns: {
          backup_url_1: string
          backup_url_2: string
          fb_pixel_id: string
          ga_measurement_id: string
          google_ads_id: string
          original_url: string
          track_conversions: boolean
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }[]
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
