CREATE TABLE public.variety_boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  price numeric NOT NULL CHECK (price >= 0),
  pick_count integer NOT NULL DEFAULT 5 CHECK (pick_count BETWEEN 1 AND 30),
  categories text[] NOT NULL DEFAULT '{}',
  image_url text,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.box_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
  is_addon boolean NOT NULL DEFAULT false,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX variety_boxes_active_sort_idx ON public.variety_boxes (active, sort_order);
CREATE INDEX box_items_active_sort_idx ON public.box_items (active, sort_order);

GRANT SELECT ON public.variety_boxes, public.box_items TO anon, authenticated;
GRANT ALL ON public.variety_boxes, public.box_items TO service_role;

ALTER TABLE public.variety_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.box_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view boxes on sale" ON public.variety_boxes
  FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Anyone can view box items on sale" ON public.box_items
  FOR SELECT TO anon, authenticated USING (active = true);

CREATE TRIGGER update_variety_boxes_updated_at BEFORE UPDATE ON public.variety_boxes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_box_items_updated_at BEFORE UPDATE ON public.box_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Takes stock off for an order in one step; the whole call fails if anything is short.
CREATE FUNCTION public.reserve_box_stock(p_boxes jsonb, p_items jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  r record;
  v_name text;
BEGIN
  FOR r IN
    SELECT (e->>'id')::uuid AS id, SUM((e->>'qty')::integer)::integer AS qty
    FROM jsonb_array_elements(COALESCE(p_boxes, '[]'::jsonb)) e
    GROUP BY 1 ORDER BY 1
  LOOP
    IF r.qty IS NULL OR r.qty <= 0 THEN RAISE EXCEPTION 'BOX_STOCK_INVALID'; END IF;
    UPDATE public.variety_boxes SET stock = stock - r.qty
      WHERE id = r.id AND active AND stock >= r.qty;
    IF NOT FOUND THEN
      SELECT name INTO v_name FROM public.variety_boxes WHERE id = r.id;
      RAISE EXCEPTION 'BOX_OUT_OF_STOCK:%', COALESCE(v_name, 'This box');
    END IF;
  END LOOP;

  FOR r IN
    SELECT (e->>'id')::uuid AS id, SUM((e->>'qty')::integer)::integer AS qty
    FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) e
    GROUP BY 1 ORDER BY 1
  LOOP
    IF r.qty IS NULL OR r.qty <= 0 THEN RAISE EXCEPTION 'BOX_STOCK_INVALID'; END IF;
    UPDATE public.box_items SET stock = stock - r.qty
      WHERE id = r.id AND active AND stock >= r.qty;
    IF NOT FOUND THEN
      SELECT name INTO v_name FROM public.box_items WHERE id = r.id;
      RAISE EXCEPTION 'BOX_OUT_OF_STOCK:%', COALESCE(v_name, 'An item');
    END IF;
  END LOOP;
END;
$$;

-- Puts stock back when an order could not be saved after stock was taken off.
CREATE FUNCTION public.release_box_stock(p_boxes jsonb, p_items jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.variety_boxes b SET stock = b.stock + s.qty
  FROM (
    SELECT (e->>'id')::uuid AS id, SUM((e->>'qty')::integer)::integer AS qty
    FROM jsonb_array_elements(COALESCE(p_boxes, '[]'::jsonb)) e GROUP BY 1
  ) s WHERE b.id = s.id AND s.qty > 0;

  UPDATE public.box_items i SET stock = i.stock + s.qty
  FROM (
    SELECT (e->>'id')::uuid AS id, SUM((e->>'qty')::integer)::integer AS qty
    FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) e GROUP BY 1
  ) s WHERE i.id = s.id AND s.qty > 0;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reserve_box_stock(jsonb, jsonb) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_box_stock(jsonb, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_box_stock(jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_box_stock(jsonb, jsonb) TO service_role;

INSERT INTO public.variety_boxes (slug, name, tagline, description, price, pick_count, categories, image_url, stock, sort_order) VALUES
  ('chill-session', 'Chill Session Box', 'Cold drinks, local snacks and a little something to roll.',
   'Build a laid-back box for a braai, a movie night or a lazy Sunday. Pick any 6 from proudly South African cold drinks, snacks, CBD edibles and smokables.',
   350, 6, ARRAY['Drinks','Snacks','CBD Edibles','Smokables'], '/__l5e/assets-v1/7ef41cd8-4f40-445a-a2c0-3c706e7174b5/box-chill.jpg', 25, 1),
  ('rollers-variety', 'Roller''s Variety Box', 'Everything for the session, plus a cold one.',
   'A box for the roller: papers, tips, wraps, herbal shisha and a drink on the side. Pick any 5, then add a grinder or a tray if you need one.',
   550, 5, ARRAY['Smokables','Drinks'], '/__l5e/assets-v1/8e4f80d5-a99e-4e33-9425-10e550bffaf3/box-roller.jpg', 15, 2),
  ('cbd-wellness', 'CBD Wellness Box', 'CBD oil, CBD edibles and rooibos to wind down.',
   'A calmer box built around CBD oil and CBD edibles, with something cold to sip. Pick any 4.',
   750, 4, ARRAY['CBD Oil','CBD Edibles','Drinks'], '/__l5e/assets-v1/0d3c829b-478a-4047-8803-a9187710a073/box-wellness.jpg', 10, 3);

INSERT INTO public.box_items (name, category, description, price, is_addon, stock, sort_order) VALUES
  ('BOS Rooibos Ice Tea — Peach 300ml', 'Drinks', 'Organic rooibos iced tea from the Cederberg.', 0, false, 60, 1),
  ('Stoney Ginger Beer 300ml', 'Drinks', 'The ginger beer with the kick.', 0, false, 60, 2),
  ('Appletiser 275ml', 'Drinks', 'Sparkling 100% apple juice from Elgin.', 0, false, 60, 3),
  ('Sparletta Creme Soda 300ml', 'Drinks', 'The green one.', 0, false, 60, 4),
  ('Iron Brew 300ml', 'Drinks', 'Classic South African fruity-vanilla soft drink.', 0, false, 60, 5),
  ('Simba Chips — Mrs H.S. Ball''s Chutney 36g', 'Snacks', 'Roarrrs with flavour.', 0, false, 50, 10),
  ('NikNaks — Original Cheese 55g', 'Snacks', 'Crunchy maize snack.', 0, false, 50, 11),
  ('Beef Biltong 50g', 'Snacks', 'Sliced, air-dried beef biltong.', 20, false, 30, 12),
  ('Jungle Oats Energy Bar 40g', 'Snacks', 'Oat bar for the munchies.', 0, false, 50, 13),
  ('Edible Cube 40mg', 'CBD Edibles', 'Hemp-infused edible cube, 40mg per piece.', 20, false, 40, 20),
  ('CBD Gummies 10-pack', 'CBD Edibles', 'Soft CBD gummies, 10 per pack.', 40, false, 30, 21),
  ('CBD Oil Drops 300mg (10ml)', 'CBD Oil', 'Dropper bottle, 300mg CBD.', 0, false, 20, 30),
  ('CBD Oil Drops 500mg (10ml)', 'CBD Oil', 'Dropper bottle, 500mg CBD.', 120, false, 20, 31),
  ('TRIPPLE444 108mm Cones (10-pack)', 'Smokables', 'Unbleached pre-rolled cones.', 0, false, 60, 40),
  ('HORNET Hemp & Cotton Rolling Tips (50 leaves)', 'Smokables', 'Perforated natural filter tips.', 60, false, 40, 41),
  ('HoneyPuff Hemp Wraps — Honey Cherry Pig', 'Smokables', 'Tobacco-free organic hemp wraps.', 70, false, 40, 42),
  ('AirBuzz Dubai Fusion Herbal Shisha', 'Smokables', 'CBD-infused flavoured herbal shisha.', 0, false, 40, 43),
  ('SIHO Wood-Finish Crusher (4-piece grinder)', 'Add-ons', 'Diamond teeth, magnetic lid, kief catcher.', 105, true, 20, 50),
  ('HoneyPuff Rolling Tray', 'Add-ons', 'Metal rolling tray with raised edges.', 100, true, 20, 51),
  ('Extra cold drink (our pick)', 'Add-ons', 'One more cold drink, chosen for you.', 25, true, 60, 52),
  ('Gift wrap and handwritten card', 'Add-ons', 'Wrapped, with your message on a card.', 35, true, 100, 53);