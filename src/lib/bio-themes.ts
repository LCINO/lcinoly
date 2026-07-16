export type BioThemePreset = {
  id: string;
  label: string;
  background_color: string;
  gradient_color: string | null;
  text_color: string;
};

export const BIO_THEME_PRESETS: BioThemePreset[] = [
  { id: "light", label: "Light", background_color: "#FFFFFF", gradient_color: null, text_color: "#0F172A" },
  { id: "dark", label: "Dark", background_color: "#0F172A", gradient_color: "#1E293B", text_color: "#F8FAFC" },
  { id: "warm", label: "Warm", background_color: "#FEF3C7", gradient_color: "#FCA5A5", text_color: "#7C2D12" },
  { id: "cool", label: "Cool", background_color: "#DBEAFE", gradient_color: "#A5B4FC", text_color: "#1E3A8A" },
  { id: "mint", label: "Mint", background_color: "#D1FAE5", gradient_color: "#6EE7B7", text_color: "#064E3B" },
  { id: "sunset", label: "Sunset Soft", background_color: "#FDE68A", gradient_color: "#F472B6", text_color: "#831843" },
  { id: "midnight-indigo", label: "Midnight Indigo", background_color: "#0F1123", gradient_color: null, text_color: "#E0E7FF" },
  { id: "ocean-blue", label: "Ocean Blue", background_color: "#0369A1", gradient_color: "#06B6D4", text_color: "#F0F9FF" },
  { id: "sunset-vivid", label: "Sunset", background_color: "#F97316", gradient_color: "#A855F7", text_color: "#FFFFFF" },
  { id: "forest", label: "Forest", background_color: "#14532D", gradient_color: null, text_color: "#FEF9E7" },
  { id: "rose-gold", label: "Rose Gold", background_color: "#FDE2E4", gradient_color: null, text_color: "#92400E" },
  
  { id: "cream-beige", label: "Cream Beige", background_color: "#F5EFE6", gradient_color: null, text_color: "#57534E" },
  { id: "neon-cyber", label: "Neon Cyber", background_color: "#0A0A0F", gradient_color: "#7C3AED", text_color: "#F0ABFC" },
  { id: "slate-gray", label: "Slate Gray", background_color: "#334155", gradient_color: null, text_color: "#F1F5F9" },
];

export const BIO_FONT_OPTIONS = [
  "Google Sans",
  "Inter",
  "Roboto",
  "Poppins",
  "Montserrat",
  "Playfair Display",
  "Georgia",
  "Arial",
  "Helvetica",
  "system-ui",
] as const;

export type BioTemplate = {
  id: string;
  label: string;
  hint?: string;
};

export const BIO_TEMPLATES: readonly BioTemplate[] = [
  { id: "centered", label: "Centered" },
  { id: "list", label: "List" },
  { id: "grid", label: "Grid" },
  { id: "card-stack", label: "Card Stack" },
  { id: "minimal", label: "Minimal" },
  { id: "profile-card", label: "Profile Card" },
  { id: "banner", label: "Banner/Header" },
  { id: "split", label: "Split" },
  { id: "bento", label: "Bento Grid" },
  { id: "tabs", label: "Tabs", hint: "Needs at least 2 Heading blocks to show tabs; otherwise falls back to a single list." },
  { id: "compact-chips", label: "Compact Chips" },
  { id: "story", label: "Story / Full-bleed" },
] as const;

export function findPreset(id: string | null | undefined): BioThemePreset | null {
  if (!id) return null;
  return BIO_THEME_PRESETS.find((p) => p.id === id) ?? null;
}
