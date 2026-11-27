import { describe, expect, it } from "vitest";
import { isValidRating, normalizeTitle, pickRepresentative } from "@/lib/media";

describe("작품 중복 판정", () => {
  it("띄어쓰기·대소문자·기호가 달라도 같은 작품으로 본다", () => {
    expect(normalizeTitle("원 피스")).toBe(normalizeTitle("원피스"));
    expect(normalizeTitle("One-Piece!")).toBe(normalizeTitle("one piece"));
  });
});

describe("대표 리뷰", () => {
  it("추천이 가장 많은 리뷰를 고른다", () => {
    const r = pickRepresentative([
      { id: "a", like_count: 2, created_at: "2026-01-01" },
      { id: "b", like_count: 5, created_at: "2026-01-02" },
    ]);
    expect(r?.id).toBe("b");
  });
  it("추천이 하나도 없으면 대표 리뷰가 없다", () => {
    expect(pickRepresentative([{ like_count: 0, created_at: "x" }])).toBeUndefined();
  });
});

describe("별점", () => {
  it("0.5점 단위, 0.5~5점만 허용", () => {
    expect(isValidRating(4.5)).toBe(true);
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(3.3)).toBe(false);
  });
});
