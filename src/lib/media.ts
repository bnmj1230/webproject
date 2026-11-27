import type { Database } from "@/integrations/supabase/types";

export type Medium = Database["public"]["Enums"]["medium"];

export const MEDIA: { value: Medium; label: string }[] = [
  { value: "webtoon", label: "웹툰" },
  { value: "comic", label: "만화" },
  { value: "novel", label: "소설" },
  { value: "drama", label: "드라마" },
  { value: "movie", label: "영화" },
  { value: "anime", label: "애니메이션" },
  { value: "game", label: "게임" },
];

export function mediumLabel(m: Medium): string {
  return MEDIA.find((x) => x.value === m)?.label ?? m;
}

/** Must match public.normalize_title in the database: duplicates are judged on this. */
export function normalizeTitle(t: string): string {
  return t.replace(/[\s\-_:!?.,·'"]/g, "").toLowerCase();
}

/** The representative review is the one with the most recommendations (at least one). Ties go to the older review. */
export function pickRepresentative<T extends { like_count: number; created_at: string }>(
  reviews: T[],
): T | undefined {
  let best: T | undefined;
  for (const r of reviews) {
    if (r.like_count < 1) continue;
    if (!best || r.like_count > best.like_count || (r.like_count === best.like_count && r.created_at < best.created_at)) best = r;
  }
  return best;
}

export function isValidRating(r: number): boolean {
  return r >= 0.5 && r <= 5 && Number.isInteger(r * 2);
}
