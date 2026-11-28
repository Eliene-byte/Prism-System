// All additions are safe for a school created before the weekly study notebook existed.
export const studySchema = `
CREATE TABLE IF NOT EXISTS study_demo_seeds (sid TEXT PRIMARY KEY REFERENCES schools ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS study_work_tags (
 wid TEXT PRIMARY KEY REFERENCES works ON DELETE CASCADE, chapter TEXT NOT NULL DEFAULT '',
 place TEXT NOT NULL DEFAULT 'casa', ended TEXT
);
CREATE TABLE IF NOT EXISTS study_editions (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE, period TEXT NOT NULL,
 kind TEXT NOT NULL, week TEXT NOT NULL, title TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(uid,period)
);
CREATE TABLE IF NOT EXISTS study_units (
 id TEXT PRIMARY KEY, eid TEXT NOT NULL REFERENCES study_editions ON DELETE CASCADE,
 cid TEXT NOT NULL REFERENCES classes ON DELETE CASCADE, chapter TEXT NOT NULL, focus TEXT NOT NULL,
 position INTEGER NOT NULL, sheet TEXT NOT NULL, deck TEXT NOT NULL, reviewed INTEGER NOT NULL DEFAULT 0,
 UNIQUE(eid,cid,chapter)
);
CREATE TABLE IF NOT EXISTS study_series (
 id TEXT PRIMARY KEY, unit TEXT NOT NULL REFERENCES study_units ON DELETE CASCADE, mode TEXT NOT NULL,
 state TEXT NOT NULL, version INTEGER NOT NULL, finished TEXT, needs_review INTEGER NOT NULL DEFAULT 0,
 UNIQUE(unit,mode)
);
CREATE TABLE IF NOT EXISTS study_recalls (
 unit TEXT PRIMARY KEY REFERENCES study_units ON DELETE CASCADE, wid TEXT NOT NULL REFERENCES works ON DELETE CASCADE,
 item INTEGER NOT NULL, answer TEXT
);
CREATE INDEX IF NOT EXISTS study_editions_by_date ON study_editions(uid,created);
CREATE INDEX IF NOT EXISTS study_units_by_chapter ON study_units(cid,chapter,eid);
`;
