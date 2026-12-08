CREATE TABLE avalon_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  snapshot TEXT NOT NULL
);
