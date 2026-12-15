-- Read-only verification queries. Run only after applying the migration.
-- Expected: every `ok` value is true; inspect the trigger listing manually.

SELECT
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles'
          AND column_name = 'completed_spin_count' AND data_type = 'integer'
          AND is_nullable = 'NO'
    ) AS completed_spin_count_ok,
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles'
          AND column_name = 'paid_spins_in_cycle' AND data_type = 'integer'
          AND is_nullable = 'NO'
    ) AS paid_spins_in_cycle_ok,
    EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
        WHERE oid = 'public.profiles'::regclass AND relrowsecurity
    ) AS profiles_rls_enabled,
    EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
        WHERE oid = 'public.slot_action_requests'::regclass AND relrowsecurity
    ) AS idempotency_rls_enabled;

SELECT
    has_table_privilege('anon', 'public.profiles', 'SELECT') = false AS anon_cannot_select_profiles,
    has_table_privilege('authenticated', 'public.profiles', 'SELECT') = false AS users_cannot_select_profiles_directly,
    has_table_privilege('authenticated', 'public.profiles', 'UPDATE') = false AS users_cannot_update_profiles_directly,
    has_table_privilege('authenticated', 'public.slot_action_requests', 'SELECT') = false AS users_cannot_select_idempotency_rows,
    has_table_privilege('authenticated', 'public.slot_action_requests', 'INSERT') = false AS users_cannot_insert_idempotency_rows;

SELECT
    p.proname,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS arguments,
    p.prosecdef AS is_security_definer,
    p.proconfig AS function_settings,
    has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute
FROM pg_catalog.pg_proc AS p
JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('get_my_profile', 'spin_slot', 'reset_my_game', 'claim_my_bonus')
ORDER BY p.proname;

SELECT
    has_function_privilege('anon', 'public.spin_slot(uuid,bigint,integer)', 'EXECUTE') = false AS anon_cannot_spin,
    has_function_privilege('authenticated', 'public.spin_slot(uuid,bigint,integer)', 'EXECUTE') AS users_can_spin,
    has_function_privilege('authenticated', 'public.reset_my_game(uuid)', 'EXECUTE') AS users_can_reset_via_rpc,
    has_function_privilege('authenticated', 'public.claim_my_bonus(uuid)', 'EXECUTE') AS users_can_claim_bonus_via_rpc,
    has_function_privilege('authenticated', 'public._secure_random_below(bigint)', 'EXECUTE') = false AS users_cannot_call_rng_helper,
    has_function_privilege('authenticated', 'public._weighted_slot_symbol()', 'EXECUTE') = false AS users_cannot_call_symbol_helper;

-- Promo-code objects added by 20261215000200_add_secure_promo_redemption.sql.
SELECT
    EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
        WHERE oid = 'public.promo_redemptions'::regclass AND relrowsecurity
    ) AS promo_redemptions_rls_enabled,
    EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.promo_redemptions'::regclass
          AND contype = 'p'
          AND pg_catalog.pg_get_constraintdef(oid) = 'PRIMARY KEY (user_id, promo_code)'
    ) AS one_redemption_per_user_code;

SELECT
    has_table_privilege('anon', 'public.promo_redemptions', 'SELECT') = false AS anon_cannot_read_redemptions,
    has_table_privilege('authenticated', 'public.promo_redemptions', 'SELECT') = false AS users_cannot_read_redemptions_directly,
    has_table_privilege('authenticated', 'public.promo_redemptions', 'INSERT') = false AS users_cannot_insert_redemptions_directly,
    has_function_privilege('anon', 'public.redeem_promo(uuid,text)', 'EXECUTE') = false AS anon_cannot_redeem,
    has_function_privilege('authenticated', 'public.redeem_promo(uuid,text)', 'EXECUTE') AS users_can_redeem_via_rpc,
    has_function_privilege('authenticated', 'public._secure_random_below(bigint)', 'EXECUTE') = false AS users_cannot_call_random_helper;

SELECT
    p.prosecdef AS promo_rpc_is_security_definer,
    p.proconfig AS promo_rpc_settings
FROM pg_catalog.pg_proc AS p
WHERE p.oid = 'public.redeem_promo(uuid,text)'::regprocedure;

-- Confirm a user-provisioning trigger is still present; compare its name/function
-- with the expected existing signup trigger before relying on new registrations.
SELECT
    t.tgname AS trigger_name,
    pg_catalog.pg_get_triggerdef(t.oid) AS trigger_definition,
    p.proname AS trigger_function
FROM pg_catalog.pg_trigger AS t
JOIN pg_catalog.pg_class AS c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_proc AS p ON p.oid = t.tgfoid
WHERE n.nspname = 'auth'
  AND c.relname = 'users'
  AND NOT t.tgisinternal
ORDER BY t.tgname;
