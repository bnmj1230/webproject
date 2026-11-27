import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-border" style={{ width: size, height: size }} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="fill-star text-star" style={{ width: size, height: size }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="relative h-8 w-8">
          <Star className={cn("h-8 w-8", value >= i ? "fill-star text-star" : value >= i - 0.5 ? "text-star" : "text-border")} />
          {value >= i - 0.5 && value < i && (
            <span className="absolute inset-0 w-1/2 overflow-hidden"><Star className="h-8 w-8 fill-star text-star" /></span>
          )}
          <button type="button" aria-label={`${i - 0.5}점`} className="absolute inset-y-0 left-0 w-1/2" onClick={() => onChange(i - 0.5)} />
          <button type="button" aria-label={`${i}점`} className="absolute inset-y-0 right-0 w-1/2" onClick={() => onChange(i)} />
        </span>
      ))}
      <span className="ml-2 font-serif text-lg font-bold">{value ? value.toFixed(1) : "-"}</span>
    </div>
  );
}
