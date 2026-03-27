import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  if (!pool) {
    pool = new Pool({ connectionString });
  }

  return pool;
}

export function isDatabaseConfigError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("DATABASE_URL is not set.");
}

let schemaReady: Promise<void> | null = null;
let adminSchemaReady: Promise<void> | null = null;

export async function ensureAuthSchema(): Promise<void> {
  if (schemaReady) {
    return schemaReady;
  }

  schemaReady = (async () => {
    const db = getPool();

    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
        is_verified BOOLEAN NOT NULL DEFAULT FALSE,
        is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
        phone TEXT NOT NULL DEFAULT '',
        preferred_category TEXT NOT NULL DEFAULT '',
        notification_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
    `);

    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS preferred_category TEXT NOT NULL DEFAULT '';
    `);

    await db.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS notification_enabled BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      );
    `);

    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    `);
  })();

  return schemaReady;
}

export async function ensureAdminSchema(): Promise<void> {
  if (adminSchemaReady) {
    return adminSchemaReady;
  }

  adminSchemaReady = (async () => {
    await ensureAuthSchema();
    const db = getPool();

    await db.query(`
      CREATE TABLE IF NOT EXISTS cars (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        brand TEXT NOT NULL,
        category TEXT NOT NULL,
        seats INTEGER NOT NULL DEFAULT 4,
        fuel_type TEXT NOT NULL DEFAULT 'Bensin',
        transmission TEXT NOT NULL DEFAULT 'Automatic',
        price_per_day NUMERIC(12,2) NOT NULL,
        image_url TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('available', 'rented', 'service')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      ALTER TABLE cars
      ADD COLUMN IF NOT EXISTS seats INTEGER NOT NULL DEFAULT 4;
    `);

    await db.query(`
      ALTER TABLE cars
      ADD COLUMN IF NOT EXISTS fuel_type TEXT NOT NULL DEFAULT 'Bensin';
    `);

    await db.query(`
      ALTER TABLE cars
      ADD COLUMN IF NOT EXISTS transmission TEXT NOT NULL DEFAULT 'Automatic';
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        car_id TEXT NOT NULL REFERENCES cars(id) ON DELETE RESTRICT,
        pickup_at TIMESTAMPTZ NOT NULL,
        return_at TIMESTAMPTZ NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'active', 'completed', 'cancelled')),
        total_price NUMERIC(12,2) NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        amount NUMERIC(12,2) NOT NULL,
        method TEXT NOT NULL DEFAULT 'transfer',
        invoice_no TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'refunded', 'failed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS maintenance_tasks (
        id TEXT PRIMARY KEY,
        car_id TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        due_date DATE NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'done')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('booking', 'payment', 'fleet', 'system')),
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        admin_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
      CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
      CREATE INDEX IF NOT EXISTS idx_cars_status ON cars(status);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON user_notifications(user_id);
    `);
  })();

  return adminSchemaReady;
}

