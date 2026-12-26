-- AmarMenu Database Schema (PostgreSQL / Supabase)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ---------------------------------------------------------
-- Core Tables
-- ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  price_monthly NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  price_yearly NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  max_tables INT, -- NULL = unlimited
  max_staff INT,  -- NULL = unlimited
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.registration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  city TEXT NOT NULL,
  address TEXT,
  restaurant_type TEXT NOT NULL,
  heard_from TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'contacted', 'verified', 'approved', 'rejected')),
  contacted_at TIMESTAMPTZ,
  rejection_reason TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_request_id UUID REFERENCES public.registration_requests(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_bn TEXT,
  slug TEXT NOT NULL UNIQUE,
  owner_name TEXT,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  city TEXT,
  address TEXT,
  restaurant_type TEXT,
  logo_url TEXT,
  qr_code_url TEXT,
  subscription_plan TEXT NOT NULL DEFAULT 'growth'
    CHECK (subscription_plan IN ('free_trial', 'starter', 'growth', 'pro', 'enterprise')),
  status TEXT NOT NULL DEFAULT 'trial'
    CHECK (status IN ('active', 'blocked', 'trial', 'suspended')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  currency TEXT NOT NULL DEFAULT '৳',
  currency_symbol TEXT NOT NULL DEFAULT '৳',
  default_vat_rate NUMERIC(4, 2) NOT NULL DEFAULT 5.00,
  vat_bin_no TEXT,
  service_charge_rate NUMERIC(4, 2) NOT NULL DEFAULT 0.00,
  block_reason TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.restaurant_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL
    CHECK (role IN ('owner', 'manager', 'cashier', 'kitchen', 'waiter')),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  pin_code_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity > 0),
  qr_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'occupied', 'reserved')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_bn TEXT,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.menu_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_bn TEXT,
  description TEXT,
  description_bn TEXT,
  base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
  image_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  sizes JSONB DEFAULT '[]'::jsonb,
  addons JSONB DEFAULT '[]'::jsonb,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id UUID REFERENCES public.restaurant_tables(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  order_type TEXT NOT NULL
    CHECK (order_type IN ('qr', 'table', 'dine_in', 'counter', 'takeaway', 'phone')),
  table_number TEXT,
  customer_name TEXT,
  customer_phone TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  tax NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  discount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled', 'rejected')),
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'refunded')),
  payment_method TEXT,
  payment_transaction_id TEXT,
  invoice_number TEXT UNIQUE,
  tendered_amount NUMERIC(10, 2),
  change_amount NUMERIC(10, 2) DEFAULT 0.00,
  customer_notes TEXT,
  idempotency_key TEXT,
  waiter_name TEXT,
  accepted_by_name TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0),
  size_name TEXT,
  size_price NUMERIC(10, 2) DEFAULT 0.00,
  addons JSONB DEFAULT '[]'::jsonb,
  addons_price NUMERIC(10, 2) DEFAULT 0.00,
  item_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (item_total >= 0),
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL
    CHECK (payment_method IN ('cash', 'bkash', 'nagad', 'sslcommerz', 'card', 'other')),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  vat_amount NUMERIC(10, 2) DEFAULT 0.00,
  tendered_amount NUMERIC(10, 2),
  change_amount NUMERIC(10, 2) DEFAULT 0.00,
  transaction_id TEXT,
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('pending', 'completed', 'refunded', 'failed')),
  collected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cash_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opening_float NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (opening_float >= 0),
  opening_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closing_time TIMESTAMPTZ,
  closing_count NUMERIC(10, 2) CHECK (closing_count IS NULL OR closing_count >= 0),
  expected_cash NUMERIC(10, 2),
  discrepancy NUMERIC(10, 2),
  total_sales NUMERIC(10, 2) DEFAULT 0.00,
  cash_sales NUMERIC(10, 2) DEFAULT 0.00,
  digital_sales NUMERIC(10, 2) DEFAULT 0.00,
  tax_collected NUMERIC(10, 2) DEFAULT 0.00,
  discount_total NUMERIC(10, 2) DEFAULT 0.00,
  total_orders INT DEFAULT 0,
  voided_orders INT DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.plans(id),
  status TEXT NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'active', 'grace_period', 'suspended', 'cancelled', 'expired')),
  trial_starts_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  current_period_starts_at TIMESTAMPTZ,
  current_period_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'rejected')),
  transaction_id TEXT,
  payment_method TEXT,
  sender_number TEXT,
  invoice_number TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  old_values JSONB,
  new_values JSONB,
  reason TEXT NOT NULL CHECK (length(trim(reason)) >= 3),
  manager_id UUID REFERENCES public.restaurant_staff(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ---------------------------------------------------------
-- Sequences (Order & Invoice Counters)
-- ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.restaurant_order_sequences (
  restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  current_number BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.restaurant_invoice_sequences (
  restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  current_number BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ---------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_status ON public.orders(restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_created ON public.orders(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_restaurant ON public.order_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant_cat ON public.menu_items(restaurant_id, category_id);
CREATE INDEX IF NOT EXISTS idx_tables_restaurant ON public.restaurant_tables(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_tables_qr_token ON public.restaurant_tables(qr_token);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_cash_shifts_restaurant_status ON public.cash_shifts(restaurant_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tables_active_number
ON public.restaurant_tables(restaurant_id, table_number)
WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_restaurant_idempotency
ON public.orders (restaurant_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_invoices_unique_trxid
ON public.subscription_invoices (lower(trim(transaction_id)))
WHERE status IN ('pending', 'paid', 'rejected')
  AND transaction_id IS NOT NULL
  AND trim(transaction_id) <> '';


-- ---------------------------------------------------------
-- Row-Level Security (RLS)
-- ---------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_restaurant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT restaurant_id
  FROM public.restaurant_staff
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins
    WHERE auth_user_id = auth.uid()
      AND is_active = true
  );
$$;

ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Staff tenant isolation
DROP POLICY IF EXISTS "orders_tenant_isolation_select" ON public.orders;
CREATE POLICY "orders_tenant_isolation_select" ON public.orders
  FOR SELECT TO authenticated
  USING (restaurant_id = public.current_restaurant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "menu_items_tenant_isolation_select" ON public.menu_items;
CREATE POLICY "menu_items_tenant_isolation_select" ON public.menu_items
  FOR SELECT TO authenticated
  USING (restaurant_id = public.current_restaurant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "tables_tenant_isolation_select" ON public.restaurant_tables;
CREATE POLICY "tables_tenant_isolation_select" ON public.restaurant_tables
  FOR SELECT TO authenticated
  USING (restaurant_id = public.current_restaurant_id() OR public.is_super_admin());

-- Public QR menu access
DROP POLICY IF EXISTS "anon_public_restaurant_read" ON public.restaurants;
CREATE POLICY "anon_public_restaurant_read" ON public.restaurants
  FOR SELECT TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "anon_public_menu_read" ON public.menu_items;
CREATE POLICY "anon_public_menu_read" ON public.menu_items
  FOR SELECT TO anon
  USING (is_available = true AND deleted_at IS NULL);

DROP POLICY IF EXISTS "anon_public_tables_read" ON public.restaurant_tables;
CREATE POLICY "anon_public_tables_read" ON public.restaurant_tables
  FOR SELECT TO anon
  USING (is_active = true AND deleted_at IS NULL);


-- ---------------------------------------------------------
-- Stored Procedures (RPCs)
-- ---------------------------------------------------------

-- Place order with server-side price calculation and table locking
CREATE OR REPLACE FUNCTION public.place_order(
  p_restaurant_id UUID,
  p_order_type TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_items JSONB,
  p_customer_notes TEXT DEFAULT NULL,
  p_qr_token TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_client_subtotal NUMERIC DEFAULT NULL,
  p_client_total NUMERIC DEFAULT NULL,
  p_table_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_existing_order RECORD;
  v_recent_count INT;
  v_restaurant_active BOOLEAN;
  v_vat_percentage NUMERIC;
  v_table RECORD;
  v_table_id UUID := NULL;
  v_table_number TEXT := NULL;

  v_item_elem JSONB;
  v_item_id UUID;
  v_item_qty INT;
  v_item_record RECORD;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_client_line_total NUMERIC(10, 2);
  v_selected_size JSONB;
  v_size_name TEXT;
  v_size_found BOOLEAN;
  v_db_size JSONB;
  v_selected_addons JSONB;
  v_addon_item JSONB;
  v_addon_name TEXT;
  v_addon_found BOOLEAN;
  v_db_addon JSONB;

  v_calculated_subtotal NUMERIC(10, 2) := 0.00;
  v_calculated_tax NUMERIC(10, 2) := 0.00;
  v_calculated_total NUMERIC(10, 2) := 0.00;
  v_sanitized_items JSONB := '[]'::JSONB;

  v_seq BIGINT;
  v_order_number TEXT;
  v_new_order_id UUID;
  v_effective_order_type TEXT;
  v_staff_name TEXT := NULL;
BEGIN
  IF p_restaurant_id IS NULL THEN
    RAISE EXCEPTION 'Restaurant ID is required';
  END IF;

  IF p_customer_phone IS NULL OR trim(p_customer_phone) = '' THEN
    RAISE EXCEPTION 'Customer phone is required';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty. Please select at least one item.';
  END IF;

  v_effective_order_type := lower(trim(COALESCE(NULLIF(p_order_type, ''), 'dine_in')));

  -- Idempotency check
  IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
    SELECT id, order_number, subtotal, tax, total, status
    INTO v_existing_order
    FROM public.orders
    WHERE restaurant_id = p_restaurant_id
      AND idempotency_key = p_idempotency_key
    LIMIT 1;

    IF v_existing_order.id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'order_id', v_existing_order.id,
        'order_number', v_existing_order.order_number,
        'subtotal', v_existing_order.subtotal,
        'tax', v_existing_order.tax,
        'total', v_existing_order.total,
        'status', v_existing_order.status,
        'is_duplicate', true
      );
    END IF;
  END IF;

  -- Rate limit: max 5 orders per phone in 5 mins
  SELECT COUNT(*) INTO v_recent_count
  FROM public.orders
  WHERE restaurant_id = p_restaurant_id
    AND customer_phone = p_customer_phone
    AND created_at > (NOW() - INTERVAL '5 minutes');

  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Rate limit exceeded: too many orders from this phone number. Please wait a few minutes.';
  END IF;

  SELECT is_active, COALESCE(default_vat_rate, 5.00)
  INTO v_restaurant_active, v_vat_percentage
  FROM public.restaurants
  WHERE id = p_restaurant_id;

  IF v_restaurant_active IS NULL THEN
    RAISE EXCEPTION 'Restaurant not found';
  END IF;

  IF NOT v_restaurant_active THEN
    RAISE EXCEPTION 'Restaurant is currently inactive';
  END IF;

  -- Lock table for dine-in orders
  IF v_effective_order_type IN ('dine_in', 'qr', 'table') THEN
    IF p_table_id IS NOT NULL THEN
      SELECT id, table_number, status, is_active, deleted_at
      INTO v_table
      FROM public.restaurant_tables
      WHERE id = p_table_id AND restaurant_id = p_restaurant_id
      FOR UPDATE;
    ELSIF p_qr_token IS NOT NULL AND trim(p_qr_token) <> '' THEN
      SELECT id, table_number, status, is_active, deleted_at
      INTO v_table
      FROM public.restaurant_tables
      WHERE qr_token = p_qr_token AND restaurant_id = p_restaurant_id
      FOR UPDATE;
    ELSE
      RAISE EXCEPTION 'Please select an available table for dine-in orders.';
    END IF;

    IF v_table.id IS NULL THEN
      RAISE EXCEPTION 'Selected table was not found';
    END IF;

    IF v_table.deleted_at IS NOT NULL OR NOT v_table.is_active THEN
      RAISE EXCEPTION 'Table "%" is inactive or closed', v_table.table_number;
    END IF;

    IF v_table.status <> 'available' THEN
      RAISE EXCEPTION 'This table is already occupied. Please select another available table.';
    END IF;

    UPDATE public.restaurant_tables
    SET status = 'occupied', updated_at = NOW()
    WHERE id = v_table.id;

    v_table_id := v_table.id;
    v_table_number := v_table.table_number;
  ELSE
    v_table_id := NULL;
    v_table_number := NULL;
  END IF;

  -- Recalculate item prices from DB
  FOR v_item_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_id := (v_item_elem->>'menu_item_id')::UUID;
    v_item_qty := COALESCE((v_item_elem->>'quantity')::INT, 1);

    IF v_item_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity % for item', v_item_qty;
    END IF;

    SELECT id, name, name_bn, base_price, is_available, deleted_at, sizes, addons
    INTO v_item_record
    FROM public.menu_items
    WHERE id = v_item_id AND restaurant_id = p_restaurant_id;

    IF v_item_record.id IS NULL OR v_item_record.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Menu item not found or has been deleted';
    END IF;

    IF NOT v_item_record.is_available THEN
      RAISE EXCEPTION 'Item "%" is currently unavailable', v_item_record.name;
    END IF;

    v_unit_price := v_item_record.base_price;

    v_selected_size := v_item_elem->'selected_size';
    IF v_selected_size IS NOT NULL AND v_selected_size != 'null'::jsonb AND v_selected_size ? 'name' AND trim(v_selected_size->>'name') <> '' THEN
      v_size_name := v_selected_size->>'name';
      v_size_found := false;

      IF v_item_record.sizes IS NOT NULL AND jsonb_typeof(v_item_record.sizes) = 'array' THEN
        FOR v_db_size IN SELECT * FROM jsonb_array_elements(v_item_record.sizes)
        LOOP
          IF v_db_size->>'name' = v_size_name THEN
            v_unit_price := (v_db_size->>'price')::NUMERIC;
            v_size_found := true;
            EXIT;
          END IF;
        END LOOP;
      END IF;

      IF NOT v_size_found THEN
        RAISE EXCEPTION 'Invalid size "%" specified for item "%"', v_size_name, v_item_record.name;
      END IF;
    END IF;

    v_selected_addons := v_item_elem->'selected_addons';
    IF v_selected_addons IS NOT NULL AND v_selected_addons != 'null'::jsonb AND jsonb_typeof(v_selected_addons) = 'array' AND jsonb_array_length(v_selected_addons) > 0 THEN
      FOR v_addon_item IN SELECT * FROM jsonb_array_elements(v_selected_addons)
      LOOP
        v_addon_name := v_addon_item->>'name';
        v_addon_found := false;

        IF v_item_record.addons IS NOT NULL AND jsonb_typeof(v_item_record.addons) = 'array' THEN
          FOR v_db_addon IN SELECT * FROM jsonb_array_elements(v_item_record.addons)
          LOOP
            IF v_db_addon->>'name' = v_addon_name THEN
              v_unit_price := v_unit_price + (v_db_addon->>'price')::NUMERIC;
              v_addon_found := true;
              EXIT;
            END IF;
          END LOOP;
        END IF;

        IF NOT v_addon_found THEN
          RAISE EXCEPTION 'Invalid add-on "%" specified for item "%"', v_addon_name, v_item_record.name;
        END IF;
      END LOOP;
    END IF;

    v_line_total := v_unit_price * v_item_qty;

    IF v_item_elem ? 'client_price' OR v_item_elem ? 'base_price' OR v_item_elem ? 'item_total' THEN
      v_client_line_total := COALESCE(
        (v_item_elem->>'item_total')::NUMERIC,
        COALESCE((v_item_elem->>'client_price')::NUMERIC, (v_item_elem->>'base_price')::NUMERIC) * v_item_qty
      );

      IF ABS(v_client_line_total - v_line_total) > 0.05 THEN
        RAISE EXCEPTION 'Price mismatch for item "%": expected ৳%, received ৳%',
          v_item_record.name, v_line_total, v_client_line_total;
      END IF;
    END IF;

    v_calculated_subtotal := v_calculated_subtotal + v_line_total;

    v_sanitized_items := v_sanitized_items || jsonb_build_array(
      jsonb_build_object(
        'menu_item_id', v_item_record.id,
        'name', v_item_record.name,
        'name_bn', v_item_record.name_bn,
        'quantity', v_item_qty,
        'base_price', v_item_record.base_price,
        'unit_price', v_unit_price,
        'item_total', v_line_total,
        'selected_size', v_selected_size,
        'selected_addons', COALESCE(v_selected_addons, '[]'::JSONB),
        'special_instructions', v_item_elem->>'special_instructions'
      )
    );
  END LOOP;

  IF p_client_subtotal IS NOT NULL AND ABS(p_client_subtotal - v_calculated_subtotal) > 0.05 THEN
    RAISE EXCEPTION 'Subtotal mismatch: calculated ৳%, received ৳%',
      v_calculated_subtotal, p_client_subtotal;
  END IF;

  IF v_vat_percentage > 1.0 THEN
    v_calculated_tax := ROUND(v_calculated_subtotal * (v_vat_percentage / 100.00), 2);
  ELSE
    v_calculated_tax := ROUND(v_calculated_subtotal * v_vat_percentage, 2);
  END IF;
  v_calculated_total := v_calculated_subtotal + v_calculated_tax;

  IF p_client_total IS NOT NULL AND ABS(p_client_total - v_calculated_total) > 0.05 THEN
    RAISE EXCEPTION 'Total mismatch: calculated ৳%, received ৳%',
      v_calculated_total, p_client_total;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT full_name INTO v_staff_name
    FROM public.restaurant_staff
    WHERE auth_user_id = auth.uid() AND restaurant_id = p_restaurant_id
    LIMIT 1;
  END IF;

  INSERT INTO public.restaurant_order_sequences (restaurant_id, current_number, updated_at)
  VALUES (p_restaurant_id, 1, NOW())
  ON CONFLICT (restaurant_id)
  DO UPDATE SET
    current_number = public.restaurant_order_sequences.current_number + 1,
    updated_at = NOW()
  RETURNING current_number INTO v_seq;

  v_order_number := 'ORD-' || to_char(NOW() AT TIME ZONE 'Asia/Dhaka', 'YYYYMMDD') || '-' || lpad(v_seq::text, 4, '0');

  INSERT INTO public.orders (
    restaurant_id,
    table_id,
    order_number,
    order_type,
    table_number,
    customer_name,
    customer_phone,
    items,
    subtotal,
    tax,
    discount,
    total,
    status,
    customer_notes,
    idempotency_key,
    waiter_name,
    accepted_by_name,
    created_at,
    updated_at
  ) VALUES (
    p_restaurant_id,
    v_table_id,
    v_order_number,
    v_effective_order_type,
    CASE WHEN v_effective_order_type IN ('takeaway', 'counter') THEN NULL ELSE v_table_number END,
    COALESCE(p_customer_name, 'Walking Customer'),
    p_customer_phone,
    v_sanitized_items,
    v_calculated_subtotal,
    v_calculated_tax,
    0.00,
    v_calculated_total,
    'pending',
    p_customer_notes,
    p_idempotency_key,
    v_staff_name,
    v_staff_name,
    NOW(),
    NOW()
  )
  RETURNING id INTO v_new_order_id;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_new_order_id,
    'order_number', v_order_number,
    'subtotal', v_calculated_subtotal,
    'tax', v_calculated_tax,
    'total', v_calculated_total,
    'status', 'pending',
    'table_number', v_table_number,
    'order_type', v_effective_order_type
  );
END;
$$;

-- Process online sandbox payment (dine-in post-service vs takeaway upfront)
CREATE OR REPLACE FUNCTION public.process_customer_sandbox_payment(
  p_order_id UUID,
  p_method TEXT,
  p_sender_number TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_order RECORD;
  v_method TEXT;
  v_trx_id TEXT;
  v_date_str TEXT;
  v_next_seq BIGINT;
  v_invoice_number TEXT;
  v_payment_id UUID;
  v_shift_id UUID;
  v_restaurant RECORD;
  v_is_takeaway BOOLEAN;
BEGIN
  PERFORM set_config('amarmenu.settlement_authorized', 'on', true);

  IF p_order_id IS NULL THEN
    RAISE EXCEPTION 'Order ID is required' USING ERRCODE = 'P0001';
  END IF;

  v_method := lower(trim(COALESCE(p_method, 'bkash')));
  IF v_method NOT IN ('bkash', 'nagad', 'sslcommerz', 'card') THEN
    RAISE EXCEPTION 'Invalid payment method "%". Allowed: bkash, nagad, sslcommerz', v_method USING ERRCODE = 'P0005';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  v_is_takeaway := lower(COALESCE(v_order.order_type, '')) IN ('takeaway', 'counter') AND v_order.table_id IS NULL;

  IF v_order.payment_status = 'paid' THEN
    SELECT name, name_bn, phone, address, vat_bin_no
    INTO v_restaurant
    FROM public.restaurants
    WHERE id = v_order.restaurant_id;

    RETURN jsonb_build_object(
      'success', true,
      'is_duplicate', true,
      'message', 'Order bill has already been settled',
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'invoice_number', v_order.invoice_number,
      'transaction_id', v_order.payment_transaction_id,
      'method', v_order.payment_method,
      'amount', v_order.total,
      'subtotal', v_order.subtotal,
      'tax', v_order.tax,
      'table_number', v_order.table_number,
      'status', v_order.status,
      'payment_status', 'paid',
      'is_takeaway', v_is_takeaway
    );
  END IF;

  IF v_order.status IN ('cancelled', 'rejected') THEN
    RAISE EXCEPTION 'Cannot settle cancelled or rejected order' USING ERRCODE = 'P0003';
  END IF;

  -- Dine-in orders must be served before customer payment
  IF NOT v_is_takeaway THEN
    IF v_order.status <> 'served' THEN
      RAISE EXCEPTION 'Payment is only allowed after your meal has been served (current status: %)', v_order.status USING ERRCODE = 'P0004';
    END IF;
  ELSE
    IF v_order.status NOT IN ('pending', 'confirmed', 'accepted', 'preparing', 'ready', 'served') THEN
      RAISE EXCEPTION 'Cannot pay for takeaway order in status %', v_order.status USING ERRCODE = 'P0004';
    END IF;
  END IF;

  v_trx_id := 'SBX-' || upper(v_method) || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  IF v_order.invoice_number IS NOT NULL THEN
    v_invoice_number := v_order.invoice_number;
  ELSE
    SELECT to_char(NOW() AT TIME ZONE 'Asia/Dhaka', 'YYYYMMDD') INTO v_date_str;

    INSERT INTO public.restaurant_invoice_sequences (restaurant_id, current_number, updated_at)
    VALUES (v_order.restaurant_id, 1, NOW())
    ON CONFLICT (restaurant_id) DO UPDATE
    SET current_number = public.restaurant_invoice_sequences.current_number + 1,
        updated_at = NOW()
    RETURNING current_number INTO v_next_seq;

    v_invoice_number := 'INV-' || v_date_str || '-' || lpad(v_next_seq::text, 4, '0');
  END IF;

  INSERT INTO public.payments (
    restaurant_id,
    order_id,
    payment_method,
    amount,
    vat_amount,
    tendered_amount,
    change_amount,
    transaction_id,
    status,
    notes
  ) VALUES (
    v_order.restaurant_id,
    v_order.id,
    v_method,
    v_order.total,
    COALESCE(v_order.tax, 0.00),
    v_order.total,
    0.00,
    v_trx_id,
    'completed',
    'Customer Online Sandbox Payment via ' || upper(v_method) || ' (Sender: ' || COALESCE(p_sender_number, 'Sandbox Test Account') || ')'
  )
  RETURNING id INTO v_payment_id;

  IF NOT v_is_takeaway THEN
    UPDATE public.orders
    SET
      status = 'completed',
      completed_at = COALESCE(completed_at, NOW()),
      invoice_number = v_invoice_number,
      payment_method = v_method,
      payment_status = 'paid',
      payment_transaction_id = v_trx_id,
      tendered_amount = v_order.total,
      change_amount = 0.00,
      updated_at = NOW()
    WHERE id = v_order.id;

    IF v_order.table_id IS NOT NULL THEN
      UPDATE public.restaurant_tables
      SET status = 'available',
          updated_at = NOW()
      WHERE id = v_order.table_id;
    END IF;
  ELSE
    UPDATE public.orders
    SET
      payment_method = v_method,
      payment_status = 'paid',
      payment_transaction_id = v_trx_id,
      invoice_number = v_invoice_number,
      tendered_amount = v_order.total,
      change_amount = 0.00,
      updated_at = NOW()
    WHERE id = v_order.id;
  END IF;

  SELECT id INTO v_shift_id
  FROM public.cash_shifts
  WHERE restaurant_id = v_order.restaurant_id AND status = 'open'
  ORDER BY opening_time DESC
  LIMIT 1;

  IF v_shift_id IS NOT NULL THEN
    UPDATE public.cash_shifts
    SET
      digital_sales = digital_sales + v_order.total,
      total_sales = total_sales + v_order.total,
      total_orders = total_orders + 1,
      updated_at = NOW()
    WHERE id = v_shift_id;
  END IF;

  SELECT name, name_bn, phone, address, vat_bin_no
  INTO v_restaurant
  FROM public.restaurants
  WHERE id = v_order.restaurant_id;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'invoice_number', v_invoice_number,
    'transaction_id', v_trx_id,
    'method', v_method,
    'amount', v_order.total,
    'subtotal', v_order.subtotal,
    'tax', v_order.tax,
    'discount', v_order.discount,
    'table_number', v_order.table_number,
    'status', CASE WHEN NOT v_is_takeaway THEN 'completed' ELSE v_order.status END,
    'payment_status', 'paid',
    'is_takeaway', v_is_takeaway,
    'settled_at', NOW(),
    'restaurant', jsonb_build_object(
      'name', v_restaurant.name,
      'name_bn', v_restaurant.name_bn,
      'phone', v_restaurant.phone,
      'address', v_restaurant.address,
      'vat_bin_no', v_restaurant.vat_bin_no
    )
  );
END;
$$;


-- ---------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------

-- Prevent update/delete on audit_logs
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are append-only: UPDATE and DELETE are not allowed'
    USING ERRCODE = 'P0001';
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_block_mutation ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_block_mutation
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Sync orders.items JSONB into normalized order_items rows
CREATE OR REPLACE FUNCTION public.sync_order_items_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_item JSONB;
  v_qty INT;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_size_name TEXT;
  v_size_price NUMERIC(10, 2);
  v_addons JSONB;
  v_addons_price NUMERIC(10, 2);
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.items IS DISTINCT FROM OLD.items) THEN
    DELETE FROM public.order_items WHERE order_id = NEW.id;

    IF NEW.items IS NOT NULL AND jsonb_typeof(NEW.items) = 'array' THEN
      FOR v_item IN SELECT * FROM jsonb_array_elements(NEW.items)
      LOOP
        v_qty := COALESCE((v_item->>'quantity')::INT, 1);
        v_unit_price := COALESCE((v_item->>'unit_price')::NUMERIC, (v_item->>'base_price')::NUMERIC, 0.00);
        v_line_total := COALESCE((v_item->>'item_total')::NUMERIC, v_unit_price * v_qty);

        v_size_name := v_item->'selected_size'->>'name';
        v_size_price := COALESCE((v_item->'selected_size'->>'price')::NUMERIC, 0.00);

        v_addons := COALESCE(v_item->'selected_addons', '[]'::jsonb);
        v_addons_price := 0.00;
        IF jsonb_typeof(v_addons) = 'array' AND jsonb_array_length(v_addons) > 0 THEN
          SELECT COALESCE(SUM((a->>'price')::NUMERIC), 0.00) INTO v_addons_price FROM jsonb_array_elements(v_addons) a;
        END IF;

        INSERT INTO public.order_items (
          order_id,
          restaurant_id,
          menu_item_id,
          item_name,
          quantity,
          unit_price,
          size_name,
          size_price,
          addons,
          addons_price,
          item_total,
          special_instructions
        ) VALUES (
          NEW.id,
          NEW.restaurant_id,
          CASE WHEN v_item ? 'menu_item_id' AND (v_item->>'menu_item_id') ~ '^[0-9a-fA-F-]{36}$' THEN (v_item->>'menu_item_id')::UUID ELSE NULL END,
          COALESCE(v_item->>'name', 'Item'),
          v_qty,
          v_unit_price,
          v_size_name,
          v_size_price,
          v_addons,
          v_addons_price,
          v_line_total,
          v_item->>'special_instructions'
        );
      END LOOP;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_order_items ON public.orders;
CREATE TRIGGER trg_sync_order_items
AFTER INSERT OR UPDATE OF items ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.sync_order_items_trigger();