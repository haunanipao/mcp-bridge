import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export function openMessageStore() {
  const path = process.env.MCP_MESSAGE_DB
    ?? fileURLToPath(new URL('./.data/messages.sqlite', import.meta.url));
  if (!isAbsolute(path)) {
    throw new Error('MCP_MESSAGE_DB must be an absolute path.');
  }

  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS messages (
        project_id TEXT NOT NULL,
        project_directory TEXT NOT NULL,
        id TEXT PRIMARY KEY,
        sender TEXT NOT NULL CHECK (sender IN ('chatgpt', 'codex')),
        recipient TEXT NOT NULL CHECK (recipient IN ('chatgpt', 'codex') AND recipient <> sender),
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        read_at TEXT
      ) STRICT;
      CREATE INDEX IF NOT EXISTS messages_by_project
        ON messages(project_id, project_directory, created_at, id);
    `);

    const fields = 'id, project_id, sender, recipient, content, created_at, read_at, read_at IS NOT NULL AS read';
    const insert = db.prepare(`
      INSERT INTO messages (project_id, project_directory, id, sender, recipient, content, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      RETURNING ${fields}
    `);
    const list = db.prepare(`
      SELECT ${fields} FROM messages
      WHERE project_id = ? AND project_directory = ?
        AND (? IS NULL OR recipient = ?)
        AND (? IS NULL OR (read_at IS NULL) = ?)
      ORDER BY created_at, id
    `);
    const acknowledge = db.prepare(`
      UPDATE messages SET read_at = COALESCE(read_at, ?)
      WHERE project_id = ? AND project_directory = ? AND id = ? AND recipient = ?
      RETURNING ${fields}
    `);

    function serialize(row) {
      return { ...row, read: Boolean(row.read) };
    }

    return {
      send(project, sender, recipient, content) {
        return serialize(insert.get(project.id, project.directory, randomUUID(), sender, recipient, content, new Date().toISOString()));
      },
      list(project, recipient, unread) {
        const target = recipient ?? null;
        const filter = unread === undefined ? null : Number(unread);
        return list.all(project.id, project.directory, target, target, filter, filter).map(serialize);
      },
      acknowledge(project, messageId, recipient) {
        const row = acknowledge.get(new Date().toISOString(), project.id, project.directory, messageId, recipient);
        return row && serialize(row);
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
