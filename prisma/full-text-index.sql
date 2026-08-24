-- Add this to a Prisma migration, not as a standalone production schema file.
-- Functional GIN index accelerates the exact full-text expression used by GET /tasks/search.
CREATE INDEX IF NOT EXISTS tasks_full_text_search_idx
ON tasks
USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')));

-- Down/rollback for this bonus migration:
-- DROP INDEX IF EXISTS tasks_full_text_search_idx;
