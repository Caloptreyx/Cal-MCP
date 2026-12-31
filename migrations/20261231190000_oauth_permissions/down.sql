ALTER TABLE dev_caloptreyx_calmcp_oauth_codes
    DROP COLUMN IF EXISTS server_permissions,
    DROP COLUMN IF EXISTS admin_permissions,
    DROP COLUMN IF EXISTS user_permissions;

ALTER TABLE dev_caloptreyx_calmcp_oauth_grants
    DROP COLUMN IF EXISTS server_permissions,
    DROP COLUMN IF EXISTS admin_permissions,
    DROP COLUMN IF EXISTS user_permissions;
