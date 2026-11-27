import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Stars } from "@/components/StarRating";
import { worksQuery } from "@/lib/queries";
import { MEDIA, mediumLabel, normalizeTitle, type Medium } from "@/lib/media";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined; m?: string | undefined } => ({
    ...(typeof search["q"] === "string" && search["q"] ? { q: search["q"] } : {}),
    ...(typeof search["m"] === "string" && search["m"] ? { m: search["m"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(worksQuery()),
  head: () => ({
    meta: [
      { title: "리뷰로그 — 모든 작품의 리뷰" },
      { name: "description", content: "웹툰·만화·소설·드라마·영화·게임 리뷰와 별점을 한 곳에서." },
      { property: "og:title", content: "리뷰로그 — 모든 작품의 리뷰" },
      { property: "og:description", content: "웹툰·만화·소설·드라마·영화·게임 리뷰와 별점을 한 곳에서." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: works } = useSuspenseQuery(worksQuery());
  const { q, m } = Route.useSearch();
  const navigate = Route.useNavigate();
  const nq = q ? normalizeTitle(q) : "";
  const filtered = works.filter(
    (w) => (!m || w.medium === m) && (!nq || (w.normalized_title ?? "").includes(nq) || (w.franchise_key ?? "").includes(nq)),
  );
  const groups = new Map<string, typeof filtered>();
  for (const w of filtered) groups.set(w.franchise_key ?? w.id, [...(groups.get(w.franchise_key ?? w.id) ?? []), w]);

  return (
    <div>
      <section className="mb-8 border-b border-border pb-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">All genres, one log</p>
        <h1 className="mt-2 font-serif text-4xl font-black leading-tight sm:text-5xl">
          원작과 각색,<br />따로 평가합니다.
        </h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          웹툰이 드라마가 되고, 소설이 영화가 되어도 별점은 매체별로 따로 쌓여요. 같은 이야기, 다른 경험을 비교해보세요.
        </p>
        <div className="relative mt-6 max-w-xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            defaultValue={q ?? ""}
            placeholder="작품 제목 검색"
            className="h-12 border-2 border-ink bg-card pl-9 text-base"
            onChange={(e) => navigate({ to: ".", search: (prev) => ({ ...prev, q: e.target.value || undefined }), replace: true })}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Chip active={!m} onClick={() => navigate({ to: ".", search: (prev) => ({ ...prev, m: undefined }) })}>전체</Chip>
          {MEDIA.map((x) => (
            <Chip key={x.value} active={m === x.value} onClick={() => navigate({ to: ".", search: (prev) => ({ ...prev, m: x.value }) })}>
              {x.label}
            </Chip>
          ))}
        </div>
      </section>

      {groups.size === 0 ? (
        <div className="rounded-md border-2 border-dashed border-border p-10 text-center">
          <p className="text-muted-foreground">찾는 작품이 없어요.</p>
          <Link to="/works/new" className="mt-2 inline-block font-bold text-primary underline">직접 등록하기</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...groups.values()].map((items) => (
            <article key={items[0]!.id} className="rounded-md border-2 border-ink bg-card p-5 shadow-[4px_4px_0_0_var(--ink)]">
              <h2 className="font-serif text-2xl font-black">{items[0]!.franchise}</h2>
              <ul className="mt-3 divide-y divide-border">
                {items.map((w) => (
                  <li key={w.id}>
                    <Link to="/works/$workId" params={{ workId: w.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 hover:text-primary">
                      <span className="min-w-0 truncate">
                        <span className="mr-2 rounded-sm bg-ink px-1.5 py-0.5 text-xs font-bold text-ink-foreground">{mediumLabel(w.medium as Medium)}</span>
                        {w.is_original && <span className="mr-2 rounded-sm bg-accent px-1.5 py-0.5 text-xs font-bold">원작</span>}
                        <span className="text-sm text-muted-foreground">{w.title !== w.franchise ? w.title : w.year ?? ""}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-sm">
                        <Stars value={w.avg_rating} size={14} />
                        <b>{w.avg_rating ? w.avg_rating.toFixed(1) : "-"}</b>
                        <span className="text-muted-foreground">({w.review_count})</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium transition-colors", active ? "bg-ink text-ink-foreground" : "bg-card hover:bg-secondary")}>
      {children}
    </button>
  );
}
