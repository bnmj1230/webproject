import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const worksQuery = () =>
  queryOptions({
    queryKey: ["works"],
    queryFn: async () => {
      const [{ data: works, error }, { data: stats }] = await Promise.all([
        supabase.from("works").select("*").order("created_at", { ascending: true }),
        supabase.from("work_stats").select("*"),
      ]);
      if (error) throw error;
      const map = new Map((stats ?? []).map((s) => [s.work_id, s]));
      return (works ?? []).map((w) => ({
        ...w,
        review_count: map.get(w.id)?.review_count ?? 0,
        avg_rating: map.get(w.id)?.avg_rating ?? 0,
      }));
    },
  });

export const workQuery = (id: string) =>
  queryOptions({
    queryKey: ["work", id],
    queryFn: async () => {
      const { data: work, error } = await supabase.from("works").select("*, work_links(*)").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!work) throw notFound();
      const [{ data: siblings }, { data: reviews }] = await Promise.all([
        supabase.from("works").select("id, title, medium, is_original, year").eq("franchise_key", work.franchise_key ?? "").order("year"),
        supabase.from("reviews").select("*, profiles(display_name)").eq("work_id", id).order("created_at", { ascending: false }),
      ]);
      const ids = (siblings ?? []).map((s) => s.id);
      const { data: stats } = await supabase.from("work_stats").select("*").in("work_id", ids);
      return { work, siblings: siblings ?? [], reviews: reviews ?? [], stats: stats ?? [] };
    },
  });

export const myLikesQuery = (workId: string, userId: string | undefined) =>
  queryOptions({
    queryKey: ["likes", workId, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("review_likes").select("review_id, reviews!inner(work_id)").eq("user_id", userId!).eq("reviews.work_id", workId);
      return new Set((data ?? []).map((d) => d.review_id));
    },
  });
