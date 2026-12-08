const { Pool } = require('pg');

function createPostgresStore(connectionString) {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  pool.on('error', error => console.error('数据库连接中断', error.code || error.name));

  let initialized;
  function initialize() {
    if (!initialized) {
      // Concurrent starts of the same service must not create the table twice.
      initialized = createTable().catch(error => {
        initialized = undefined;
        throw error;
      });
    }
    return initialized;
  }

  async function createTable() {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(718877)');
      await client.query(`
        CREATE TABLE IF NOT EXISTS avalon_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          version INTEGER NOT NULL,
          snapshot TEXT NOT NULL
        )
      `);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  return {
    async read() {
      await initialize();
      const { rows } = await pool.query('SELECT version, snapshot FROM avalon_state WHERE id = 1');
      return rows[0];
    },

    async write(version, snapshot) {
      const result = version === undefined
        ? await pool.query('INSERT INTO avalon_state (id, version, snapshot) VALUES (1, 0, $1) ON CONFLICT (id) DO NOTHING', [snapshot])
        : await pool.query('UPDATE avalon_state SET snapshot = $1, version = version + 1 WHERE id = 1 AND version = $2', [snapshot, version]);
      return result.rowCount === 1;
    },

    close: () => pool.end(),
  };
}

module.exports = { createPostgresStore };
