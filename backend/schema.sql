-- CICAN LOCAL SEO enquiry storage. Apply with: wrangler d1 execute cican-local-seo --file=backend/schema.sql
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business TEXT NOT NULL CHECK(length(business) <= 120),
  website TEXT,
  location TEXT NOT NULL CHECK(length(location) <= 120),
  email TEXT NOT NULL CHECK(length(email) <= 254),
  privacy_acknowledged INTEGER NOT NULL DEFAULT 0 CHECK(privacy_acknowledged = 1),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewed', 'contacted', 'closed', 'archived')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at ON enquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
