-- Extensions must precede the generated trigram indexes (`.pre.sql` files go first).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;
