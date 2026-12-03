with deleted_audit_logs as (
  delete from public.audit_logs
  where reason like 'RLS test:%'
  returning id
), deleted_interests as (
  delete from public.sponsorship_interest
  where email like 'rls-a-%@example.com'
  returning id
)
delete from auth.users
where email like 'rls-a-%@example.com'
   or email like 'rls-b-%@example.com';
