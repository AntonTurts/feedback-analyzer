-- Create feedback table
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  content TEXT NOT NULL,
  email TEXT,
  sentiment TEXT NOT NULL,
  themes TEXT,
  summary TEXT,
  urgency TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_sentiment ON feedback(sentiment);
CREATE INDEX IF NOT EXISTS idx_source ON feedback(source);
CREATE INDEX IF NOT EXISTS idx_urgency ON feedback(urgency);
CREATE INDEX IF NOT EXISTS idx_created_at ON feedback(created_at);