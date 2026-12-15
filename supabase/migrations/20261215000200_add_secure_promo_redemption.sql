-- megaКРУТКА777: one-time promo redemption for authenticated accounts.
-- Prerequisite: 20261215000100_secure_game_progress.sql has been applied.
-- Review this complete file before applying it in Supabase SQL Editor.
BEGIN;

CREATE TABLE IF NOT EXISTS public.promo_redemptions (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    promo_code text NOT NULL CHECK (promo_code = 'КРУТКА777'),
    redeemed_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    PRIMARY KEY (user_id, promo_code)
);

ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.promo_redemptions
    FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.redeem_promo(
    p_request_id uuid,
    p_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_normalized_code text;
    v_balance bigint;
    v_level integer;
    v_completed_spin_count integer;
    v_paid_spins_in_cycle integer;
    v_existing_action text;
    v_existing_payload jsonb;
    v_existing_response jsonb;
    v_input_payload jsonb;
    v_next_balance numeric;
    v_inserted_rows integer;
    v_response jsonb;
    v_max_balance constant numeric := 9007199254740991;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not_authenticated';
    END IF;
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request_id';
    END IF;
    IF p_code IS NULL OR pg_catalog.char_length(p_code) > 64 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_promo_code';
    END IF;

    v_normalized_code := pg_catalog.upper(pg_catalog.btrim(p_code));
    IF v_normalized_code IS DISTINCT FROM 'КРУТКА777' THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_promo_code';
    END IF;

    -- Serialize redemptions with spins, resets and bonuses for this account.
    SELECT p.balance, p.level, p.completed_spin_count, p.paid_spins_in_cycle
      INTO v_balance, v_level, v_completed_spin_count, v_paid_spins_in_cycle
    FROM public.profiles AS p
    WHERE p.id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'profile_not_found';
    END IF;

    v_input_payload := pg_catalog.jsonb_build_object('code', v_normalized_code);
    SELECT r.action_type, r.input_payload, r.response
      INTO v_existing_action, v_existing_payload, v_existing_response
    FROM public.slot_action_requests AS r
    WHERE r.user_id = v_user_id AND r.request_id = p_request_id;

    IF FOUND THEN
        IF v_existing_action <> 'redeem_promo' OR v_existing_payload <> v_input_payload THEN
            RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'idempotency_key_conflict';
        END IF;
        RETURN v_existing_response;
    END IF;

    IF v_balance < 0 OR v_balance > v_max_balance THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'balance_out_of_supported_range';
    END IF;

    INSERT INTO public.promo_redemptions (user_id, promo_code)
    VALUES (v_user_id, v_normalized_code)
    ON CONFLICT (user_id, promo_code) DO NOTHING;
    GET DIAGNOSTICS v_inserted_rows = ROW_COUNT;
    IF v_inserted_rows = 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'promo_already_redeemed';
    END IF;

    v_next_balance := v_balance::numeric + 500000;
    IF v_next_balance > v_max_balance THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'balance_out_of_supported_range';
    END IF;

    UPDATE public.profiles
       SET balance = v_next_balance::bigint
     WHERE id = v_user_id;

    v_response := pg_catalog.jsonb_build_object(
        'promo_code', v_normalized_code,
        'reward', '500000',
        'balance', v_next_balance::bigint::text,
        'level', v_level,
        'completed_spin_count', v_completed_spin_count,
        'paid_spins_in_cycle', v_paid_spins_in_cycle
    );
    INSERT INTO public.slot_action_requests (user_id, request_id, action_type, input_payload, response)
    VALUES (v_user_id, p_request_id, 'redeem_promo', v_input_payload, v_response);

    RETURN v_response;
END;
$function$;

REVOKE ALL ON FUNCTION public.redeem_promo(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_promo(uuid, text) TO authenticated;

COMMIT;
