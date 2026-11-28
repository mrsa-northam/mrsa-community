// Sports the admin platform knows how to run.
//
// A sport is selectable only when BOTH are true:
//   1. the database row in `sports` has is_enabled = true (controlled configuration), and
//   2. a module for it exists here (code that knows its rules).
// Adding a new sport later means adding its module here, then enabling its row.

export type SportModule = {
  slug: string;
  // Sport-specific rules live with the module, not in shared tournament code.
  scoring: "tennis-sets";
  defaultTierCount: number;
};

const sportModules: Record<string, SportModule> = {
  tennis: { slug: "tennis", scoring: "tennis-sets", defaultTierCount: 4 }
};

export function getSportModule(slug: string): SportModule | null {
  return sportModules[slug] || null;
}

export function isSportSelectable(slug: string, isEnabledInDatabase: boolean) {
  return isEnabledInDatabase && Boolean(getSportModule(slug));
}

// Background photos for sport cards and banners (public/images/sports).
// `position` keeps the interesting part of each photo in frame when cropped.
const sportImages: Record<string, { src: string; position: string }> = {
  tennis: { src: "/images/sports/tennis.webp", position: "50% 45%" },
  pickleball: { src: "/images/sports/pickleball.webp", position: "45% 50%" },
  "table-tennis": { src: "/images/sports/table-tennis.webp", position: "35% 50%" },
  badminton: { src: "/images/sports/badminton.webp", position: "50% 30%" }
};

export function getSportImage(slug: string) {
  return sportImages[slug] || null;
}

// Fallback used only if the sports table has not been migrated yet.
export const fallbackSports = [
  { slug: "tennis", name: "Tennis", description: "Team and individual tennis tournaments.", isEnabled: true, sortOrder: 10 },
  { slug: "pickleball", name: "Pickleball", description: "Doubles-first paddle tournaments.", isEnabled: false, sortOrder: 20 },
  { slug: "table-tennis", name: "Table Tennis", description: "Fast indoor singles and doubles events.", isEnabled: false, sortOrder: 30 },
  { slug: "badminton", name: "Badminton", description: "Shuttle tournaments across divisions.", isEnabled: false, sortOrder: 40 }
];
