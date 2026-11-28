// Additive school tables: existing publications and submissions need no backfill.
export const portalSchema = `
CREATE TABLE IF NOT EXISTS class_years(cid TEXT PRIMARY KEY REFERENCES classes ON DELETE CASCADE, year TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS work_sequences(wid TEXT PRIMARY KEY REFERENCES works ON DELETE CASCADE, steps TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reading_marks(
  cid TEXT NOT NULL REFERENCES classes ON DELETE CASCADE, lesson TEXT NOT NULL, passage TEXT NOT NULL,
  author TEXT NOT NULL REFERENCES users ON DELETE CASCADE, tint TEXT NOT NULL, tag TEXT NOT NULL, note TEXT NOT NULL,
  revision TEXT NOT NULL, PRIMARY KEY(cid,lesson,passage));
CREATE TABLE IF NOT EXISTS item_comments(
  wid TEXT NOT NULL, uid TEXT NOT NULL, notes TEXT NOT NULL, PRIMARY KEY(wid,uid),
  FOREIGN KEY(wid,uid) REFERENCES attempts(wid,uid) ON DELETE CASCADE);
`;
