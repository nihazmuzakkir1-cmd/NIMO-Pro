import fs from 'fs';
import path from 'path';
import {DatabaseSync} from 'node:sqlite';
import pg from 'pg';

const {Pool} = pg;

function toPostgresPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

class DbAdapter {
  constructor() {
    this.engine = 'sqlite';
    this.pool = null;
    this.sqlite = null;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;

    const databaseUrl = (process.env.DATABASE_URL ?? '').trim();
    if (databaseUrl) {
      const isLocal =
        databaseUrl.includes('localhost') ||
        databaseUrl.includes('127.0.0.1');
      this.pool = new Pool({
        connectionString: databaseUrl,
        ssl:
          isLocal || process.env.PGSSLMODE === 'disable'
            ? false
            : {rejectUnauthorized: false},
        max: 10,
      });
      this.engine = 'postgres';
      await this.createSchema();
    } else {
      const dbPath =
        (process.env.SQLITE_DB_PATH ?? '').trim() ||
        path.resolve(process.cwd(), 'data', 'nimo.db');
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, {recursive: true});
      }
      this.sqlite = new DatabaseSync(dbPath);
      this.sqlite.exec('PRAGMA journal_mode = WAL;');
      this.sqlite.exec('PRAGMA foreign_keys = ON;');
      this.engine = 'sqlite';
      await this.createSchema();
    }

    this.initialized = true;
  }

  async createSchema() {
    const statements = [
      `CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        device_id TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS activation_keys (
        id TEXT PRIMARY KEY,
        key_hash TEXT UNIQUE NOT NULL,
        key_preview TEXT NOT NULL,
        plan TEXT NOT NULL,
        status TEXT NOT NULL,
        bound_device_id TEXT,
        owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        activated_at TEXT,
        expires_at TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_number TEXT UNIQUE NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'USD',
        payment_reference TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL,
        issued_key_id TEXT REFERENCES activation_keys(id) ON DELETE SET NULL,
        issued_key_preview TEXT,
        device_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS memberships (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan TEXT NOT NULL,
        status TEXT NOT NULL,
        key_id TEXT REFERENCES activation_keys(id) ON DELETE SET NULL,
        device_id TEXT,
        started_at TEXT NOT NULL,
        expires_at TEXT,
        updated_at TEXT NOT NULL
      )`,
    ];

    for (const stmt of statements) {
      await this.execute(stmt);
    }
  }

  async queryAll(sql, params = []) {
    if (this.engine === 'postgres') {
      const res = await this.pool.query(toPostgresPlaceholders(sql), params);
      return res.rows;
    }
    const stmt = this.sqlite.prepare(sql);
    return stmt.all(...params);
  }

  async queryOne(sql, params = []) {
    const rows = await this.queryAll(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async execute(sql, params = []) {
    if (this.engine === 'postgres') {
      const res = await this.pool.query(toPostgresPlaceholders(sql), params);
      return {changes: res.rowCount ?? 0};
    }
    const stmt = this.sqlite.prepare(sql);
    const info = stmt.run(...params);
    return {changes: Number(info.changes ?? 0)};
  }

  async ping() {
    await this.queryOne('SELECT 1 AS ok');
    return {ok: true, engine: this.engine};
  }
}

export const db = new DbAdapter();
