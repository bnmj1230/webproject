import { useState } from "react";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Stars, StarInput } from "@/components/StarRating";
import { ReviewCard, type ReviewItem } from "@/components/ReviewCard";
import { myLikesQuery, workQuery } from "@/lib/queries";
import { isValidRating, mediumLabel, pickRepresentative, type Medium } from "@/lib/media";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/works/$workId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(workQuery(params.workId)),
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.work.title} (${mediumLabel(loaderData.work.medium)}) 리뷰 — 리뷰로그` : "작품 — 리뷰로그";
    const d = loaderData?.work.description ?? "작품 리뷰와 별점";
    return {
      meta: [
        { title: t }, { name: "description", content: d },
        { property: "og:title", content: t }, { property: "og:description", content: d },
        { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: ({ error }: ErrorComponentProps) => <p className="py-20 text-center">작품을 불러오지 못했어요. {error instanceof Error ? error.message : ""}</p>,
  notFoundComponent: () => (
    <div className="py-20 text-center"><p>없는 작품이에요.</p><Link to="/" className="text-primary underline">목록으로</Link></div>
  ),
  component: WorkPage,
});

function WorkPage() {
  const { workId } = Route.useParams();
  const { data } = useSuspenseQuery(workQuery(workId));
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: likes } = useQuery(myLikesQuery(workId, user?.id));
  const { work, siblings, stats } = data;
  const reviews = data.reviews as unknown as ReviewItem[];
  const statOf = (id: string) => stats.find((s) => s.work_id === id);
  const mine = reviews.find((r) => r.user_id === user?.id);
  const rep = pickRepresentative(reviews);
  const others = reviews.filter((r) => r.id !== rep?.id);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["work", workId] });
    qc.invalidateQueries({ queryKey: ["likes", workId] });
    qc.invalidateQueries({ queryKey: ["works"] });
  };

  async function toggleLike(r: ReviewItem): Promise<void> {
    if (!user) return void toast("로그인 후 추천할 수 있어요");
    const res = likes?.has(r.id)
      ? await supabase.from("review_likes").delete().eq("review_id", r.id).eq("user_id", user.id)
      : await supabase.from("review_likes").insert({ review_id: r.id, user_id: user.id });
    if (res.error) toast.error(res.error.message.includes("본인") ? "본인 리뷰는 추천할 수 없어요" : "추천하지 못했어요");
    refresh();
  }
  async function del(id: string) {
    await supabase.from("reviews").delete().eq("id", id);
    refresh();
  }

  const card = (r: ReviewItem, featured = false) => (
    <ReviewCard key={r.id} review={r} featured={featured} liked={!!likes?.has(r.id)}
      canLike={!!user && r.user_id !== user.id} onLike={() => toggleLike(r)}
      {...(r.user_id === user?.id ? { onDelete: () => del(r.id) } : {})} />
  );

  return (
    <div className="space-y-8">
      <section>
        <Link to="/" className="text-sm text-muted-foreground hover:underline">← 전체 작품</Link>
        <h1 className="mt-2 font-serif text-4xl font-black">{work.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {[work.creator, work.year].filter(Boolean).join(" · ")}
          {work.source === "auto" ? " · 자동 수집" : " · 사용자 등록"}
        </p>
        {work.description && <p className="mt-3 max-w-2xl">{work.description}</p>}
      </section>

      {siblings.length > 1 && (
        <section>
          <h2 className="mb-1 text-sm font-bold">같은 이야기, 다른 매체</h2>
          <p className="mb-3 text-xs text-muted-foreground">매체마다 경험이 달라 별점과 리뷰를 합치지 않고 따로 보여드려요.</p>
          <div className="flex flex-wrap gap-2">
            {siblings.map((s) => {
              const st = statOf(s.id);
              const active = s.id === work.id;
              return (
                <Link key={s.id} to="/works/$workId" params={{ workId: s.id }}
                  className={cn("rounded-md border-2 border-ink px-3 py-2 text-sm", active ? "bg-ink text-ink-foreground" : "bg-card hover:bg-secondary")}>
                  <span className="font-bold">{mediumLabel(s.medium as Medium)}</span>
                  {s.is_original && <span className="ml-1 rounded-sm bg-accent px-1 text-xs font-bold text-accent-foreground">원작</span>}
                  <span className="ml-2">★ {st?.avg_rating ? st.avg_rating.toFixed(1) : "-"}</span>
                  <span className="ml-1 opacity-70">({st?.review_count ?? 0})</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="rounded-md border-2 border-ink bg-card p-5 text-center">
          <p className="text-xs font-bold text-muted-foreground">{mediumLabel(work.medium)} 평균</p>
          <p className="font-serif text-5xl font-black">{statOf(work.id)?.avg_rating ? statOf(work.id)!.avg_rating!.toFixed(1) : "-"}</p>
          <Stars value={statOf(work.id)?.avg_rating ?? 0} />
          <p className="mt-1 text-xs text-muted-foreground">리뷰 {reviews.length}개</p>
        </div>
        <WatchLinks workId={work.id} links={work.work_links} userId={user?.id} onAdded={refresh} />
      </section>

      {rep && <section>{card(rep, true)}</section>}

      <section>
        {user ? (
          mine ? <p className="rounded-md bg-muted p-3 text-sm">이 작품에 이미 리뷰를 남겼어요.</p> : <ReviewForm workId={work.id} userId={user.id} onDone={refresh} />
        ) : (
          <p className="rounded-md bg-muted p-4 text-sm"><Link to="/auth" className="font-bold text-primary underline">로그인</Link>하고 리뷰를 남겨보세요.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-black">리뷰</h2>
        {others.length === 0 && !rep && <p className="text-muted-foreground">아직 리뷰가 없어요. 첫 리뷰를 남겨주세요!</p>}
        {others.map((r) => card(r))}
      </section>
    </div>
  );
}

function WatchLinks({ workId, links, userId, onAdded }: { workId: string; links: { id: string; platform: string; url: string }[]; userId: string | undefined; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState("");
  const [url, setUrl] = useState("");
  async function add(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!userId) return;
    if (!/^https?:\/\//.test(url)) return void toast.error("http:// 또는 https:// 로 시작하는 주소를 넣어주세요");
    const { error } = await supabase.from("work_links").insert({ work_id: workId, platform: platform.trim(), url: url.trim(), created_by: userId });
    if (error) return void toast.error(error.code === "23505" ? "이미 등록된 플랫폼이에요" : "등록하지 못했어요");
    setPlatform(""); setUrl(""); setOpen(false); onAdded();
  }
  return (
    <div className="rounded-md border-2 border-border bg-card p-5">
      <h2 className="text-sm font-bold">보러 가기</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.length === 0 && <p className="text-sm text-muted-foreground">등록된 사이트가 없어요.</p>}
        {links.map((l) => (
          <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground hover:opacity-90">
            {l.platform} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ))}
        {userId && !open && (
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-md border border-dashed border-border px-3 py-1.5 text-sm hover:bg-secondary">
            <Plus className="h-3.5 w-3.5" /> 사이트 추가
          </button>
        )}
      </div>
      {open && (
        <form onSubmit={add} className="mt-3 grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_auto]">
          <Input required placeholder="넷플릭스" value={platform} onChange={(e) => setPlatform(e.target.value)} />
          <Input required placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button type="submit">추가</Button>
        </form>
      )}
    </div>
  );
}

function ReviewForm({ workId, userId, onDone }: { workId: string; userId: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!isValidRating(rating)) return void toast.error("별점을 선택해주세요");
    if (!content.trim()) return void toast.error("리뷰 내용을 입력해주세요");
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({ work_id: workId, user_id: userId, rating, content: content.trim(), is_spoiler: spoiler });
    setBusy(false);
    if (error) return void toast.error("리뷰를 저장하지 못했어요");
    toast.success("리뷰를 남겼어요");
    onDone();
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border-2 border-ink bg-card p-5">
      <h2 className="font-serif text-xl font-black">리뷰 쓰기</h2>
      <StarInput value={rating} onChange={setRating} />
      <Textarea rows={5} maxLength={5000} placeholder="이 작품, 어떠셨나요?" value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="flex items-center gap-2">
          <Switch id="spoiler" checked={spoiler} onCheckedChange={setSpoiler} />
          <Label htmlFor="spoiler">스포일러 포함</Label>
        </div>
        <Button type="submit" disabled={busy}>등록</Button>
      </div>
    </form>
  );
}
