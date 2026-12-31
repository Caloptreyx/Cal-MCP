-- Fine-grained permissions chosen on the consent page. NULL means the code/grant predates
-- per-permission selection and gets the defaults for its scope.
ALTER TABLE dev_caloptreyx_calmcp_oauth_grants
    ADD COLUMN user_permissions TEXT[],
    ADD COLUMN admin_permissions TEXT[],
    ADD COLUMN server_permissions TEXT[];

ALTER TABLE dev_caloptreyx_calmcp_oauth_codes
    ADD COLUMN user_permissions TEXT[],
    ADD COLUMN admin_permissions TEXT[],
    ADD COLUMN server_permissions TEXT[];
