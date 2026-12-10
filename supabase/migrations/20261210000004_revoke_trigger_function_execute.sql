-- =============================================================================
-- AssetFlow - Migration 0004: Harden Trigger Function Execute Permissions
-- Trigger functions should never be directly callable via PostgREST RPC.
-- =============================================================================

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_allocation_employee_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_audit_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_asset_status_on_ticket_change() FROM PUBLIC, anon, authenticated;
