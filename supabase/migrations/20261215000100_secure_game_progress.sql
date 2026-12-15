-- megaКРУТКА777: secure account-backed game progress.
-- Apply only after reviewing this file. It extends the existing profiles table;
-- it does not recreate profiles or replace the existing auth.users trigger.
BEGIN;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS completed_spin_count integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS paid_spins_in_cycle integer NOT NULL DEFAULT 0;

DO $constraints$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.profiles'::regclass
          AND conname = 'profiles_completed_spin_count_nonnegative'
    ) THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_completed_spin_count_nonnegative
            CHECK (completed_spin_count >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.profiles'::regclass
          AND conname = 'profiles_paid_spins_in_cycle_range'
    ) THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_paid_spins_in_cycle_range
            CHECK (paid_spins_in_cycle BETWEEN 0 AND 9);
    END IF;
END;
$constraints$;

CREATE TABLE IF NOT EXISTS public.slot_action_requests (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    action_type text NOT NULL,
    input_payload jsonb NOT NULL,
    response jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    PRIMARY KEY (user_id, request_id)
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slot_action_requests ENABLE ROW LEVEL SECURITY;

-- Browser roles can neither read nor write profile or idempotency rows directly.
REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.slot_action_requests
    FROM PUBLIC, anon, authenticated;

-- Uniform bounded integers from PostgreSQL's cryptographically strong UUID source.
-- Rejection sampling avoids modulo bias; p_bound must be in [1, 2^32].
CREATE OR REPLACE FUNCTION public._secure_random_below(p_bound bigint)
RETURNS bigint
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
    v_bytes bytea;
    v_random bigint;
    v_limit bigint;
BEGIN
    IF p_bound IS NULL OR p_bound < 1 OR p_bound > 4294967296 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_random_bound';
    END IF;

    v_limit := (4294967296::bigint / p_bound) * p_bound;
    LOOP
        v_bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
        v_random :=
              pg_catalog.get_byte(v_bytes, 0)::bigint * 16777216
            + pg_catalog.get_byte(v_bytes, 1)::bigint * 65536
            + pg_catalog.get_byte(v_bytes, 2)::bigint * 256
            + pg_catalog.get_byte(v_bytes, 3)::bigint;
        IF v_random < v_limit THEN
            RETURN v_random % p_bound;
        END IF;
    END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public._weighted_slot_symbol()
RETURNS text
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_pick bigint := public._secure_random_below(122);
BEGIN
    IF v_pick < 32 THEN RETURN 'cherry'; END IF;
    IF v_pick < 62 THEN RETURN 'bitcoin'; END IF;
    IF v_pick < 86 THEN RETURN 'wine'; END IF;
    IF v_pick < 104 THEN RETURN 'dollar'; END IF;
    IF v_pick < 116 THEN RETURN 'bar'; END IF;
    RETURN '777';
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_profile public.profiles%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not_authenticated';
    END IF;

    SELECT p.* INTO v_profile
    FROM public.profiles AS p
    WHERE p.id = v_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'profile_not_found';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'id', v_profile.id,
        'username', v_profile.username,
        'balance', v_profile.balance::text,
        'level', v_profile.level,
        'completed_spin_count', v_profile.completed_spin_count,
        'paid_spins_in_cycle', v_profile.paid_spins_in_cycle
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.spin_slot(
    p_request_id uuid,
    p_bet bigint,
    p_rows integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_balance bigint;
    v_completed_spin_count integer;
    v_paid_spins_in_cycle integer;
    v_existing_action text;
    v_existing_payload jsonb;
    v_existing_response jsonb;
    v_input_payload jsonb;
    v_grid jsonb := '[]'::jsonb;
    v_column jsonb;
    v_symbol text;
    v_forced_symbol text;
    v_prize_roll bigint;
    v_prize bigint := 0;
    v_is_free_spin boolean;
    v_win numeric := 0;
    v_line_win numeric;
    v_multiplier numeric;
    v_row_factor numeric;
    v_winning_rows jsonb := '[]'::jsonb;
    v_jackpot boolean := false;
    v_next_balance numeric;
    v_next_completed_spin_count integer;
    v_next_paid_spins_in_cycle integer;
    v_response jsonb;
    v_col integer;
    v_row integer;
    v_max_balance constant numeric := 9007199254740991;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not_authenticated';
    END IF;
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request_id';
    END IF;
    IF p_rows IS NULL OR p_rows NOT IN (1, 3) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_rows';
    END IF;
    IF p_bet IS NULL OR p_bet NOT IN (
        100, 250, 500, 1000, 1250, 1500, 2500, 5000, 10000, 20000,
        50000, 70000, 100000, 150000, 200000, 500000, 750000, 1000000,
        5000000, 10000000, 50000000, 70000000, 100000000, 1000000000,
        5000000000, 10000000000
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_bet';
    END IF;

    -- Serialize every account mutation. The idempotency lookup happens after this
    -- lock so concurrent duplicate requests cannot both charge the same account.
    SELECT p.balance, p.completed_spin_count, p.paid_spins_in_cycle
      INTO v_balance, v_completed_spin_count, v_paid_spins_in_cycle
    FROM public.profiles AS p
    WHERE p.id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'profile_not_found';
    END IF;

    v_input_payload := pg_catalog.jsonb_build_object('bet', p_bet, 'rows', p_rows);
    SELECT r.action_type, r.input_payload, r.response
      INTO v_existing_action, v_existing_payload, v_existing_response
    FROM public.slot_action_requests AS r
    WHERE r.user_id = v_user_id AND r.request_id = p_request_id;

    IF FOUND THEN
        IF v_existing_action <> 'spin_slot' OR v_existing_payload <> v_input_payload THEN
            RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'idempotency_key_conflict';
        END IF;
        RETURN v_existing_response;
    END IF;

    IF v_balance > v_max_balance THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'balance_out_of_supported_range';
    END IF;

    v_is_free_spin := v_paid_spins_in_cycle = 9;
    IF NOT v_is_free_spin AND v_balance < p_bet THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'insufficient_balance';
    END IF;

    IF v_is_free_spin THEN
        v_prize_roll := public._secure_random_below(10000);
        IF v_prize_roll < 5000 THEN
            v_prize := 10000;
            v_forced_symbol := 'cherry';
        ELSIF v_prize_roll < 7500 THEN
            v_prize := 15000;
            v_forced_symbol := 'bitcoin';
        ELSIF v_prize_roll < 9500 THEN
            v_prize := 20000;
            v_forced_symbol := 'wine';
        ELSE
            v_prize := 50000;
            v_forced_symbol := '777';
        END IF;
    END IF;

    -- Preserve current order: generate nine weighted cells before the lucky roll.
    FOR v_col IN 0..2 LOOP
        v_column := '[]'::jsonb;
        FOR v_row IN 0..2 LOOP
            v_symbol := public._weighted_slot_symbol();
            v_column := v_column || pg_catalog.jsonb_build_array(v_symbol);
        END LOOP;
        v_grid := v_grid || pg_catalog.jsonb_build_array(v_column);
    END LOOP;

    IF v_is_free_spin THEN
        FOR v_col IN 0..2 LOOP
            v_grid := pg_catalog.jsonb_set(v_grid, ARRAY[v_col::text, '1'], pg_catalog.to_jsonb(v_forced_symbol), false);
        END LOOP;
        v_win := v_prize;
        v_winning_rows := pg_catalog.jsonb_build_array(1);
        v_jackpot := v_forced_symbol = '777';
        v_next_completed_spin_count := v_completed_spin_count;
        v_next_paid_spins_in_cycle := 0;
    ELSE
        IF v_completed_spin_count < 3
           AND public._secure_random_below(10000) < 8000 THEN
            v_forced_symbol := public._weighted_slot_symbol();
            FOR v_col IN 0..2 LOOP
                v_grid := pg_catalog.jsonb_set(v_grid, ARRAY[v_col::text, '1'], pg_catalog.to_jsonb(v_forced_symbol), false);
            END LOOP;
        END IF;

        v_row_factor := CASE WHEN p_rows = 1 THEN 1.2 ELSE 0.75 END;
        FOR v_row IN 0..2 LOOP
            IF p_rows = 1 AND v_row <> 1 THEN
                CONTINUE;
            END IF;
            IF v_grid -> 0 ->> v_row = v_grid -> 1 ->> v_row
               AND v_grid -> 1 ->> v_row = v_grid -> 2 ->> v_row THEN
                v_symbol := v_grid -> 0 ->> v_row;
                v_multiplier := CASE v_symbol
                    WHEN 'cherry' THEN 2.5
                    WHEN 'bitcoin' THEN 3
                    WHEN 'wine' THEN 4
                    WHEN 'dollar' THEN 6
                    WHEN 'bar' THEN 10
                    WHEN '777' THEN 35
                    ELSE 0
                END;
                v_line_win := pg_catalog.floor(p_bet::numeric * v_multiplier * v_row_factor);
                v_win := v_win + v_line_win;
                v_winning_rows := v_winning_rows || pg_catalog.jsonb_build_array(v_row);
                IF v_symbol = '777' THEN
                    v_jackpot := true;
                END IF;
            END IF;
        END LOOP;

        IF pg_catalog.jsonb_array_length(v_winning_rows) = 2 THEN
            v_win := pg_catalog.floor(v_win * 1.5);
        ELSIF pg_catalog.jsonb_array_length(v_winning_rows) = 3 THEN
            v_win := pg_catalog.floor(v_win * 2.5);
        END IF;

        v_next_completed_spin_count := CASE
            WHEN v_completed_spin_count < 2147483647 THEN v_completed_spin_count + 1
            ELSE v_completed_spin_count
        END;
        v_next_paid_spins_in_cycle := LEAST(v_paid_spins_in_cycle + 1, 9);
    END IF;

    IF v_is_free_spin THEN
        v_next_balance := v_balance::numeric + v_win;
    ELSE
        v_next_balance := v_balance::numeric - p_bet + v_win;
    END IF;
    IF v_next_balance < 0 OR v_next_balance > v_max_balance THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'balance_out_of_supported_range';
    END IF;

    UPDATE public.profiles
       SET balance = v_next_balance::bigint,
           completed_spin_count = v_next_completed_spin_count,
           paid_spins_in_cycle = v_next_paid_spins_in_cycle
     WHERE id = v_user_id;

    v_response := pg_catalog.jsonb_build_object(
        'grid', v_grid,
        'win', v_win::bigint::text,
        'winning_rows', v_winning_rows,
        'jackpot', v_jackpot,
        'is_free_spin', v_is_free_spin,
        'balance', v_next_balance::bigint::text,
        'completed_spin_count', v_next_completed_spin_count,
        'paid_spins_in_cycle', v_next_paid_spins_in_cycle
    );

    INSERT INTO public.slot_action_requests (user_id, request_id, action_type, input_payload, response)
    VALUES (v_user_id, p_request_id, 'spin_slot', v_input_payload, v_response);

    RETURN v_response;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reset_my_game(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_balance bigint;
    v_completed_spin_count integer;
    v_paid_spins_in_cycle integer;
    v_existing_action text;
    v_existing_payload jsonb;
    v_existing_response jsonb;
    v_input_payload jsonb := '{}'::jsonb;
    v_response jsonb;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not_authenticated';
    END IF;
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request_id';
    END IF;

    SELECT p.balance, p.completed_spin_count, p.paid_spins_in_cycle
      INTO v_balance, v_completed_spin_count, v_paid_spins_in_cycle
    FROM public.profiles AS p
    WHERE p.id = v_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'profile_not_found';
    END IF;

    SELECT r.action_type, r.input_payload, r.response
      INTO v_existing_action, v_existing_payload, v_existing_response
    FROM public.slot_action_requests AS r
    WHERE r.user_id = v_user_id AND r.request_id = p_request_id;
    IF FOUND THEN
        IF v_existing_action <> 'reset_my_game' OR v_existing_payload <> v_input_payload THEN
            RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'idempotency_key_conflict';
        END IF;
        RETURN v_existing_response;
    END IF;

    UPDATE public.profiles
       SET balance = 1000,
           completed_spin_count = 0,
           paid_spins_in_cycle = 0
     WHERE id = v_user_id;

    v_response := pg_catalog.jsonb_build_object(
        'balance', '1000',
        'level', (SELECT p.level FROM public.profiles AS p WHERE p.id = v_user_id),
        'completed_spin_count', 0,
        'paid_spins_in_cycle', 0
    );
    INSERT INTO public.slot_action_requests (user_id, request_id, action_type, input_payload, response)
    VALUES (v_user_id, p_request_id, 'reset_my_game', v_input_payload, v_response);
    RETURN v_response;
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_my_bonus(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_balance bigint;
    v_level integer;
    v_completed_spin_count integer;
    v_paid_spins_in_cycle integer;
    v_existing_action text;
    v_existing_payload jsonb;
    v_existing_response jsonb;
    v_input_payload jsonb := '{}'::jsonb;
    v_next_balance bigint;
    v_response jsonb;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not_authenticated';
    END IF;
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request_id';
    END IF;

    SELECT p.balance, p.level, p.completed_spin_count, p.paid_spins_in_cycle
      INTO v_balance, v_level, v_completed_spin_count, v_paid_spins_in_cycle
    FROM public.profiles AS p
    WHERE p.id = v_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'profile_not_found';
    END IF;

    SELECT r.action_type, r.input_payload, r.response
      INTO v_existing_action, v_existing_payload, v_existing_response
    FROM public.slot_action_requests AS r
    WHERE r.user_id = v_user_id AND r.request_id = p_request_id;
    IF FOUND THEN
        IF v_existing_action <> 'claim_my_bonus' OR v_existing_payload <> v_input_payload THEN
            RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'idempotency_key_conflict';
        END IF;
        RETURN v_existing_response;
    END IF;

    IF v_balance < 100 THEN
        v_next_balance := v_balance + 100;
    ELSE
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'bonus_not_available';
    END IF;
    IF v_next_balance::numeric > 9007199254740991 THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'balance_out_of_supported_range';
    END IF;

    UPDATE public.profiles SET balance = v_next_balance WHERE id = v_user_id;
    v_response := pg_catalog.jsonb_build_object(
        'balance', v_next_balance::text,
        'level', v_level,
        'completed_spin_count', v_completed_spin_count,
        'paid_spins_in_cycle', v_paid_spins_in_cycle
    );
    INSERT INTO public.slot_action_requests (user_id, request_id, action_type, input_payload, response)
    VALUES (v_user_id, p_request_id, 'claim_my_bonus', v_input_payload, v_response);
    RETURN v_response;
END;
$function$;

-- No browser role can invoke internal randomness/symbol helpers or mutate RPCs
-- by default. Only authenticated users receive execute on the four public RPCs.
REVOKE ALL ON FUNCTION public._secure_random_below(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._weighted_slot_symbol() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spin_slot(uuid, bigint, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reset_my_game(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_my_bonus(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.spin_slot(uuid, bigint, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_my_game(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_my_bonus(uuid) TO authenticated;

COMMIT;
