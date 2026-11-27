import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { worksQuery } from "@/lib/queries";
import { MEDIA, mediumLabel, normalizeTitle, type Medium } from "@/lib/media";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/works/new")({
  loader: ({ context }) => context.queryClient.ensureQueryData(worksQuery()),
  head: () => ({
    meta: [
      { title: "작품 등록 — 리뷰로그" }, { name: "description", content: "목록에 없는 작품을 직접 등록하세요." },
      { property: "og:title", content: "작품 등록 — 리뷰로그" }, { property: "og:description", content: "목록에 없는 작품을 직접 등록하세요." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <p className="py-20 text-center">불러오지 못했어요.</p>,
  notFoundComponent: () => <p className="py-20 text-center">없는 페이지예요.</p>,
  component: NewWork,
});

function NewWork() {
  const { data: works } = useSuspenseQuery(worksQuery());
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [franchise, setFranchise] = useState("");
  const [medium, setMedium] = useState<Medium>("webtoon");
  const [original, setOriginal] = useState(true);
  const [year, setYear] = useState("");
  const [creator, setCreator] = useState("");
  const [desc, setDesc] = useState("");
  const [platform, setPlatform] = useState("");
  const [url, setUrl] = useState("");

  const dup = title.trim() ? works.find((w) => w.normalized_title === normalizeTitle(title) && w.medium === medium) : undefined;
  const franchises = [...new Set(works.map((w) => w.franchise))];

  if (ready && !user) {
    return <p className="py-20 text-center"><Link to="/auth" className="font-bold text-primary underline">로그인</Link> 후 작품을 등록할 수 있어요.</p>;
  }

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!user || dup) return;
    if (url && !/^https?:\/\//.test(url)) return void toast.error("사이트 주소는 http(s)://로 시작해야 해요");
    const { data, error } = await supabase.from("works").insert({
      title: title.trim(), franchise: (franchise || title).trim(), medium, is_original: original,
      year: year ? Number(year) : null, creator: creator.trim() || null, description: desc.trim() || null,
      source: "user", created_by: user.id,
    }).select("id").single();
    if (error) return void toast.error(error.code === "23505" ? "이미 등록된 작품이에요" : "등록하지 못했어요");
    if (platform && url) await supabase.from("work_links").insert({ work_id: data.id, platform: platform.trim(), url: url.trim(), created_by: user.id });
    await qc.invalidateQueries({ queryKey: ["works"] });
    toast.success("작품을 등록했어요");
    navigate({ to: "/works/$workId", params: { workId: data.id } });
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-5">
      <h1 className="font-serif text-3xl font-black">작품 등록</h1>
      <p className="text-sm text-muted-foreground">이미 수집된 작품은 다시 등록할 수 없어요. 같은 작품이라도 매체가 다르면(예: 웹툰 → 드라마) 따로 등록해요.</p>
      <div className="space-y-2">
        <Label>매체</Label>
        <div className="flex flex-wrap gap-2">
          {MEDIA.map((m) => (
            <button type="button" key={m.value} onClick={() => setMedium(m.value)}
              className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm", medium === m.value ? "bg-ink text-ink-foreground" : "bg-card")}>{m.label}</button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="title">제목</Label>
        <Input id="title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        {dup && (
          <p className="text-sm text-destructive">
            이미 등록된 {mediumLabel(medium)} 작품이에요.{" "}
            <Link to="/works/$workId" params={{ workId: dup.id }} className="font-bold underline">해당 작품 보러가기</Link>
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="franchise">원작 / 시리즈 이름</Label>
        <Input id="franchise" list="franchises" placeholder={title || "같은 이야기를 묶는 이름"} value={franchise} onChange={(e) => setFranchise(e.target.value)} />
        <datalist id="franchises">{franchises.map((f) => <option key={f} value={f} />)}</datalist>
        <p className="text-xs text-muted-foreground">같은 이름으로 묶인 작품끼리 매체별로 비교해 볼 수 있어요.</p>
      </div>
      <div className="flex items-center gap-2"><Switch id="orig" checked={original} onCheckedChange={setOriginal} /><Label htmlFor="orig">이 매체가 원작이에요</Label></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="year">공개 연도</Label><Input id="year" type="number" value={year} onChange={(e) => setYear(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="creator">작가 / 제작</Label><Input id="creator" value={creator} onChange={(e) => setCreator(e.target.value)} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="desc">소개</Label><Textarea id="desc" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
      <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div className="space-y-2"><Label htmlFor="pf">볼 수 있는 곳</Label><Input id="pf" placeholder="넷플릭스" value={platform} onChange={(e) => setPlatform(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="url">주소</Label><Input id="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} /></div>
      </div>
      <Button type="submit" className="w-full" disabled={!!dup || !title.trim()}>등록하기</Button>
    </form>
  );
}
