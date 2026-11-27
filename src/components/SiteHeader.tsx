import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export function SiteHeader() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-background/95 backdrop-blur">
      <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3">
        <Link to="/" className="truncate font-serif text-2xl font-black tracking-tight">
          리뷰로그<span className="text-primary">.</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-2">
          <Button asChild variant="ghost" size="sm"><Link to="/works/new">작품 등록</Link></Button>
          {user ? (
            <Button variant="outline" size="sm" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }}>로그아웃</Button>
          ) : (
            <Button asChild size="sm"><Link to="/auth">로그인</Link></Button>
          )}
        </nav>
      </div>
    </header>
  );
}
