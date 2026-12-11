-- Allow admins to delete audit_log rows (e.g., E2E test cleanup)
CREATE POLICY audit_log_delete_admin
  ON public.audit_log FOR DELETE
  TO authenticated
  USING ((select private.get_my_role()) = 'admin');
