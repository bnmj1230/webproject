import { useState } from "react";
import { ThumbsUp, EyeOff, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Stars } from "@/components/StarRating";

export type ReviewItem = {
  id: string; user_id: string; rating: number; content: string; is_spoiler: boolean;
  like_count: number; created_at: string; profiles: { display_name: string } | null;
};

export function ReviewCard({ review, liked, canLike, onLike, featured, onDelete }: {
  review: ReviewItem; liked: boolean; canLike: boolean; onLike: () => void; featured?: boolean; onDelete?: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const hidden = review.is_spoiler && !revealed;
  return (
    <article className={cn("rounded-md border-2 bg-card p-4", featured ? "border-primary shadow-[4px_4px_0_0_var(--primary)]" : "border-border")}>
      {featured && <p className="mb-2 flex items-center gap-1 text-xs font-bold text-primary"><Crown className="h-3.5 w-3.5" /> 대표 리뷰 · 추천 최다</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold">{review.profiles?.display_name ?? "익명"}</p>
          <p className="text-xs text-muted-foreground">{new Date(review.created_at).toLocaleDateString("ko-KR")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5"><Stars value={Number(review.rating)} /><b>{Number(review.rating).toFixed(1)}</b></div>
      </div>
      <div className="mt-3">
        {review.is_spoiler && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-sm bg-destructive px-1.5 py-0.5 text-xs font-bold text-destructive-foreground">
            <EyeOff className="h-3 w-3" /> 스포일러
          </span>
        )}
        {hidden ? (
          <button onClick={() => setRevealed(true)} className="block w-full rounded-md border-2 border-dashed border-destructive/50 bg-muted p-4 text-center text-sm text-muted-foreground hover:bg-secondary">
            스포일러가 포함된 리뷰예요. <b className="text-foreground">눌러서 보기</b>
          </button>
        ) : (
          <p className="whitespace-pre-wrap leading-relaxed">{review.content}</p>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          onClick={onLike}
          disabled={!canLike}
          className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-50", liked ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary")}
        >
          <ThumbsUp className="h-3.5 w-3.5" /> 추천 {review.like_count}
        </button>
        {onDelete && <button onClick={onDelete} className="text-xs text-muted-foreground underline">삭제</button>}
      </div>
    </article>
  );
}
