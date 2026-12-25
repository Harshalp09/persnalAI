# Database migrations

Fresh installs should use `database/schema.sql`.

For an existing database created before the account-security update, run `001_password_changed_at.sql` once. Do not run it on a fresh database or after the column already exists.

For production, adopt Alembic and review migrations against a backup before applying them.
