const Database = require('better-sqlite3');
const path = require('path');
const { DEFAULT_QUICK_COMMANDS, LEGACY_V1_CONTENT_BY_TITLE } = require('./data/quickCommandSeeds');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../data/projects.db');
const db = new Database(dbPath, { verbose: console.log });

// Enable foreign keys
db.pragma('foreign_keys = ON');

function hasColumn(tableName, columnName) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  return columns.some((col) => col.name === columnName);
}

function renameColumnIfExists(tableName, oldName, newName) {
  if (hasColumn(tableName, oldName) && !hasColumn(tableName, newName)) {
    db.exec(`ALTER TABLE ${tableName} RENAME COLUMN ${oldName} TO ${newName};`);
  }
}

// Initialize Schema
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT DEFAULT '',
        status TEXT DEFAULT 'Active' CHECK(status IN ('Active', 'On Hold', 'Completed', 'Archived')),
        sfdc_username TEXT DEFAULT '',
        sfdc_password TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime')),
        last_visited_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);
  
  try {
      db.exec("ALTER TABLE projects ADD COLUMN last_visited_at TEXT;");
      db.exec("UPDATE projects SET last_visited_at = updated_at WHERE last_visited_at IS NULL;");
  } catch (err) {
      // Ignore column already exists error
  }

  try {
      db.exec("ALTER TABLE projects ADD COLUMN sfdc_username TEXT DEFAULT '';");
  } catch (err) {}

  try {
      db.exec("ALTER TABLE projects ADD COLUMN sfdc_password TEXT DEFAULT '';");
  } catch (err) {}

  if (hasColumn('projects', 'sfdc_security_token')) {
      db.exec("ALTER TABLE projects DROP COLUMN sfdc_security_token;");
  }

  try {
      db.exec("ALTER TABLE global_credentials ADD COLUMN login_url TEXT DEFAULT '';");
  } catch (err) {}

  try {
      db.exec("ALTER TABLE project_credentials ADD COLUMN login_url TEXT DEFAULT '';");
  } catch (err) {}
  
  db.exec(`

    CREATE TABLE IF NOT EXISTS sfdc_connections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        alias TEXT NOT NULL,
        username TEXT DEFAULT '',
        org_type TEXT DEFAULT 'Sandbox' CHECK(org_type IN ('Production', 'Sandbox', 'DevHub', 'Scratch')),
        org_id TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS local_paths (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        path TEXT NOT NULL,
        label TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        status TEXT DEFAULT 'To Do' CHECK(status IN ('To Do', 'In Progress', 'Done', 'Blocked')),
        priority TEXT DEFAULT 'Medium' CHECK(priority IN ('Low', 'Medium', 'High', 'Critical')),
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        label TEXT DEFAULT '',
        username TEXT DEFAULT '',
        password TEXT DEFAULT '',
        additional_details TEXT DEFAULT '',
        login_url TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS global_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label TEXT NOT NULL,
        username TEXT DEFAULT '',
        password TEXT DEFAULT '',
        additional_details TEXT DEFAULT '',
        login_url TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quick_commands (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'General',
        item_type TEXT NOT NULL DEFAULT 'prompt' CHECK(item_type IN ('prompt', 'command', 'snippet', 'link')),
        content TEXT NOT NULL,
        url TEXT DEFAULT '',
        description TEXT DEFAULT '',
        tags TEXT DEFAULT '',
        is_pinned INTEGER DEFAULT 0,
        usage_count INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  const seededMeta = db.prepare("SELECT value FROM app_meta WHERE key = 'quick_commands_seeded'").get();
  const quickCount = db.prepare('SELECT COUNT(*) as count FROM quick_commands').get();
  const insertQuick = db.prepare(`
      INSERT INTO quick_commands (title, category, item_type, content, url, description, tags, is_pinned, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (!seededMeta && quickCount.count === 0) {
      const seedQuickCommands = db.transaction((items) => {
          items.forEach((item, index) => {
              insertQuick.run(
                  item.title,
                  item.category,
                  item.item_type || 'prompt',
                  item.content,
                  item.url || '',
                  item.description || '',
                  item.tags || '',
                  item.is_pinned ? 1 : 0,
                  index + 1
              );
          });
          db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('quick_commands_seeded', '2')").run();
      });
      seedQuickCommands(DEFAULT_QUICK_COMMANDS);
  } else if (seededMeta && seededMeta.value === '1') {
      const selectByTitle = db.prepare('SELECT id, content FROM quick_commands WHERE title = ?');
      const updateOrderOnly = db.prepare('UPDATE quick_commands SET sort_order = ? WHERE id = ?');
      const updateLegacyPreset = db.prepare(`
          UPDATE quick_commands
          SET content = ?, description = ?, tags = ?, sort_order = ?, updated_at = datetime('now', 'localtime')
          WHERE id = ?
      `);

      const migrateToV2 = db.transaction((items) => {
          const presetTitles = new Set(items.map(i => i.title));
          const allRows = db.prepare('SELECT id, title FROM quick_commands ORDER BY sort_order ASC, id ASC').all();
          let customOffset = items.length + 1;
          allRows.forEach((row) => {
              if (!presetTitles.has(row.title)) {
                  updateOrderOnly.run(customOffset++, row.id);
              }
          });

          items.forEach((item, index) => {
              const order = index + 1;
              const existing = selectByTitle.get(item.title);
              if (existing) {
                  const legacyText = LEGACY_V1_CONTENT_BY_TITLE[item.title];
                  if (legacyText && existing.content === legacyText) {
                      updateLegacyPreset.run(
                          item.content,
                          item.description || '',
                          item.tags || '',
                          order,
                          existing.id
                      );
                  } else {
                      updateOrderOnly.run(order, existing.id);
                  }
              } else {
                  insertQuick.run(
                      item.title,
                      item.category,
                      item.item_type || 'prompt',
                      item.content,
                      item.url || '',
                      item.description || '',
                      item.tags || '',
                      item.is_pinned ? 1 : 0,
                      order
                  );
              }
          });

          db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('quick_commands_seeded', '2')").run();
      });
      migrateToV2(DEFAULT_QUICK_COMMANDS);
  }

  renameColumnIfExists('project_credentials', 'security_token', 'additional_details');
  renameColumnIfExists('global_credentials', 'security_token', 'additional_details');

  db.exec(`
    UPDATE project_credentials SET 
        username = TRIM(username), 
        password = TRIM(password), 
        additional_details = TRIM(additional_details), 
        login_url = TRIM(login_url), 
        label = TRIM(label);

    UPDATE global_credentials SET 
        username = TRIM(username), 
        password = TRIM(password), 
        additional_details = TRIM(additional_details), 
        login_url = TRIM(login_url), 
        label = TRIM(label);
  `);
  console.log('Database initialized successfully.');
}

initDb();

module.exports = db;
