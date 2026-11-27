
CREATE TYPE public.medium AS ENUM ('webtoon','comic','novel','drama','movie','game','anime');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '익명',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles readable" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), '익명'));
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.normalize_title(t text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$ SELECT lower(regexp_replace(coalesce(t,''), '[\s\-_:!?.,·''"]', '', 'g')) $$;

CREATE TABLE public.works (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  normalized_title text GENERATED ALWAYS AS (public.normalize_title(title)) STORED,
  franchise text NOT NULL,
  franchise_key text GENERATED ALWAYS AS (public.normalize_title(franchise)) STORED,
  medium public.medium NOT NULL,
  is_original boolean NOT NULL DEFAULT false,
  year int,
  creator text,
  description text,
  source text NOT NULL DEFAULT 'user' CHECK (source IN ('auto','user')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (normalized_title, medium)
);
GRANT SELECT ON public.works TO anon;
GRANT SELECT, INSERT ON public.works TO authenticated;
GRANT ALL ON public.works TO service_role;
ALTER TABLE public.works ENABLE ROW LEVEL SECURITY;
CREATE POLICY "works readable" ON public.works FOR SELECT USING (true);
CREATE POLICY "users add works" ON public.works FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND source = 'user');

CREATE TABLE public.work_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  platform text NOT NULL,
  url text NOT NULL CHECK (url ~ '^https?://'),
  created_by uuid,
  UNIQUE (work_id, platform)
);
GRANT SELECT ON public.work_links TO anon;
GRANT SELECT, INSERT ON public.work_links TO authenticated;
GRANT ALL ON public.work_links TO service_role;
ALTER TABLE public.work_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "links readable" ON public.work_links FOR SELECT USING (true);
CREATE POLICY "users add links" ON public.work_links FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating numeric(2,1) NOT NULL CHECK (rating >= 0.5 AND rating <= 5 AND rating * 2 = floor(rating * 2)),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  is_spoiler boolean NOT NULL DEFAULT false,
  like_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (work_id, user_id)
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews readable" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "own review insert" ON public.reviews FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND like_count = 0);
CREATE POLICY "own review update" ON public.reviews FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own review delete" ON public.reviews FOR DELETE TO authenticated USING (user_id = auth.uid());
REVOKE UPDATE (like_count) ON public.reviews FROM authenticated;

CREATE TABLE public.review_likes (
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);
GRANT SELECT ON public.review_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.review_likes TO authenticated;
GRANT ALL ON public.review_likes TO service_role;
ALTER TABLE public.review_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "likes readable" ON public.review_likes FOR SELECT USING (true);
CREATE POLICY "own like insert" ON public.review_likes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own like delete" ON public.review_likes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.sync_like_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reviews SET like_count = like_count + 1 WHERE id = NEW.review_id;
  ELSE
    UPDATE public.reviews SET like_count = greatest(like_count - 1, 0) WHERE id = OLD.review_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER review_likes_count AFTER INSERT OR DELETE ON public.review_likes FOR EACH ROW EXECUTE FUNCTION public.sync_like_count();

CREATE OR REPLACE FUNCTION public.no_self_like() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.reviews WHERE id = NEW.review_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION '본인 리뷰는 추천할 수 없어요';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER review_likes_no_self BEFORE INSERT ON public.review_likes FOR EACH ROW EXECUTE FUNCTION public.no_self_like();

CREATE VIEW public.work_stats WITH (security_invoker = true) AS
SELECT w.id AS work_id, count(r.id)::int AS review_count, coalesce(round(avg(r.rating), 2), 0)::float AS avg_rating
FROM public.works w LEFT JOIN public.reviews r ON r.work_id = w.id GROUP BY w.id;
GRANT SELECT ON public.work_stats TO anon, authenticated, service_role;

-- 자동 수집 데이터 (초기 카탈로그)
INSERT INTO public.works (title, franchise, medium, is_original, year, creator, description, source) VALUES
('원피스','원피스','comic',true,1997,'오다 에이치로','해적왕을 꿈꾸는 루피와 동료들의 대모험.','auto'),
('원피스','원피스','anime',false,1999,'토에이 애니메이션','만화 원피스를 원작으로 한 TV 애니메이션.','auto'),
('원피스','원피스','drama',false,2023,'넷플릭스','넷플릭스 실사 드라마.','auto'),
('귀멸의 칼날','귀멸의 칼날','comic',true,2016,'고토게 코요하루','혈귀가 된 여동생을 되돌리려는 탄지로의 여정.','auto'),
('귀멸의 칼날','귀멸의 칼날','anime',false,2019,'ufotable','만화 원작 TV 애니메이션.','auto'),
('모범택시','모범택시','webtoon',true,2017,'까를로스·이재진','억울한 피해자를 대신해 복수를 대행하는 택시회사.','auto'),
('모범택시','모범택시','drama',false,2021,'SBS','웹툰 원작 드라마.','auto'),
('나 혼자만 레벨업','나 혼자만 레벨업','novel',true,2016,'추공','최약체 헌터 성진우의 성장기.','auto'),
('나 혼자만 레벨업','나 혼자만 레벨업','webtoon',false,2018,'DUBU(REDICE STUDIO)','웹소설 원작 웹툰.','auto'),
('나 혼자만 레벨업','나 혼자만 레벨업','anime',false,2024,'A-1 Pictures','웹툰 기반 애니메이션.','auto'),
('이태원 클라쓰','이태원 클라쓰','webtoon',true,2016,'조광진','이태원에서 복수를 꿈꾸는 박새로이.','auto'),
('이태원 클라쓰','이태원 클라쓰','drama',false,2020,'JTBC','웹툰 원작 드라마.','auto'),
('기생충','기생충','movie',true,2019,'봉준호','두 가족의 얽힘을 그린 블랙코미디.','auto'),
('젤다의 전설 왕국의 눈물','젤다의 전설','game',true,2023,'닌텐도','하이랄 하늘과 지하를 누비는 오픈월드 어드벤처.','auto'),
('전지적 독자 시점','전지적 독자 시점','novel',true,2018,'싱숑','소설 속 세계가 현실이 된 독자의 이야기.','auto'),
('전지적 독자 시점','전지적 독자 시점','webtoon',false,2020,'슬리피-C','웹소설 원작 웹툰.','auto'),
('전지적 독자 시점','전지적 독자 시점','movie',false,2025,'김병우','웹소설 원작 영화.','auto');

INSERT INTO public.work_links (work_id, platform, url)
SELECT id, p.platform, p.url FROM public.works w JOIN (VALUES
 ('원피스','anime','라프텔','https://laftel.net/search?keyword=원피스'),
 ('원피스','anime','넷플릭스','https://www.netflix.com/search?q=원피스'),
 ('원피스','drama','넷플릭스','https://www.netflix.com/search?q=one%20piece'),
 ('귀멸의 칼날','anime','라프텔','https://laftel.net/search?keyword=귀멸의칼날'),
 ('귀멸의 칼날','anime','넷플릭스','https://www.netflix.com/search?q=귀멸의칼날'),
 ('모범택시','drama','넷플릭스','https://www.netflix.com/search?q=모범택시'),
 ('모범택시','webtoon','카카오페이지','https://page.kakao.com/search/result?keyword=모범택시'),
 ('나 혼자만 레벨업','webtoon','카카오페이지','https://page.kakao.com/search/result?keyword=나혼자만레벨업'),
 ('나 혼자만 레벨업','anime','라프텔','https://laftel.net/search?keyword=나혼자만레벨업'),
 ('이태원 클라쓰','webtoon','카카오페이지','https://page.kakao.com/search/result?keyword=이태원클라쓰'),
 ('이태원 클라쓰','drama','넷플릭스','https://www.netflix.com/search?q=이태원클라쓰'),
 ('전지적 독자 시점','webtoon','네이버웹툰','https://comic.naver.com/search?keyword=전지적독자시점')
) AS p(title, medium, platform, url) ON w.title = p.title AND w.medium::text = p.medium;
