-- Soft-delete any pre-existing active bank_account_mappings whose parent account
-- was already soft-deleted, so those bank accounts can be re-linked to new wallets.

UPDATE public.bank_account_mappings m
SET deleted_at = a.deleted_at,
    updated_at = CURRENT_TIMESTAMP
FROM public.accounts a
WHERE m.account_id = a.id
  AND m.deleted_at IS NULL
  AND a.deleted_at IS NOT NULL;
