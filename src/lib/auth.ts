import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { ensureAuthSchema, getPool } from "@/lib/db";

export type UserRole = "admin" | "user";

type UserRecord = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
};

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
let defaultUsersReady: Promise<void> | null = null;

function toSafeUser(user: UserRecord): Omit<UserRecord, "passwordHash"> {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHash] = storedHash.split(":");
  if (!salt || !originalHash) {
    return false;
  }

  const hashBuffer = Buffer.from(originalHash, "hex");
  const candidateBuffer = scryptSync(password, salt, 64);
  if (hashBuffer.length !== candidateBuffer.length) {
    return false;
  }

  return timingSafeEqual(hashBuffer, candidateBuffer);
}

async function ensureDefaultUsers(): Promise<void> {
  const enableSeeding = process.env.ENABLE_DEFAULT_USERS === "true";
  if (!enableSeeding) {
    return;
  }

  if (process.env.NODE_ENV === "production") {
    return;
  }

  if (defaultUsersReady) {
    return defaultUsersReady;
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword) {
    return;
  }

  defaultUsersReady = (async () => {
    await ensureAuthSchema();
    const db = getPool();

    const seedUsers = [
      {
        id: randomBytes(12).toString("hex"),
        name: "Default Admin",
        email: "admin@bookcar.local",
        passwordHash: hashPassword(adminPassword),
        role: "admin" as UserRole,
      },
    ];

    for (const seed of seedUsers) {
      await db.query(
        `
          INSERT INTO users (id, name, email, password_hash, role, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
          ON CONFLICT (email) DO NOTHING
        `,
        [seed.id, seed.name, seed.email, seed.passwordHash, seed.role],
      );
    }
  })();

  return defaultUsersReady;
}

export async function registerUser(input: {
  name?: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<{ user: Omit<UserRecord, "passwordHash"> }> {
  await ensureAuthSchema();
  await ensureDefaultUsers();

  const email = normalizeEmail(input.email);
  const user: UserRecord = {
    id: randomBytes(12).toString("hex"),
    name: input.name?.trim() || "User",
    email,
    passwordHash: hashPassword(input.password),
    role: input.role,
    isVerified: false,
    isSuspended: false,
    createdAt: new Date().toISOString(),
  };

  try {
    await getPool().query(
      `
        INSERT INTO users (id, name, email, password_hash, role, created_at)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt],
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new Error("Email already registered");
    }

    throw error;
  }

  return { user: toSafeUser(user) };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: Omit<UserRecord, "passwordHash"> }> {
  await ensureAuthSchema();
  await ensureDefaultUsers();

  const email = normalizeEmail(input.email);
  const result = await getPool().query<{
    id: string;
    name: string;
    email: string;
      password_hash: string;
      role: UserRole;
      is_verified: boolean;
      is_suspended: boolean;
      created_at: Date;
    }>(
      `
      SELECT id, name, email, password_hash, role, is_verified, is_suspended, created_at
      FROM users
      WHERE email = $1
      LIMIT 1
    `,
    [email],
  );

  const row = result.rows[0];
  const user = row
    ? {
        id: row.id,
        name: row.name,
        email: row.email,
        passwordHash: row.password_hash,
        role: row.role,
        isVerified: row.is_verified,
        isSuspended: row.is_suspended,
        createdAt: row.created_at.toISOString(),
      }
    : null;

  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw new Error("Invalid email or password");
  }
  if (user.role !== "admin") {
    throw new Error("Admin access only");
  }
  if (user.isSuspended) {
    throw new Error("Account suspended");
  }

  return { user: toSafeUser(user) };
}

export async function createSession(userId: string): Promise<{
  token: string;
  maxAge: number;
}> {
  await ensureAuthSchema();

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();

  await getPool().query(
    `
      INSERT INTO sessions (token, user_id, expires_at)
      VALUES ($1, $2, $3)
    `,
    [token, userId, expiresAt],
  );

  return { token, maxAge: SESSION_TTL_SECONDS };
}

export async function getSessionUser(
  token: string,
): Promise<Omit<UserRecord, "passwordHash"> | null> {
  await ensureAuthSchema();
  await ensureDefaultUsers();

  const db = getPool();
  await db.query(`DELETE FROM sessions WHERE expires_at <= NOW()`);

  const result = await db.query<{
    id: string;
    name: string;
    email: string;
      role: UserRole;
      is_verified: boolean;
      is_suspended: boolean;
      created_at: Date;
    }>(
      `
      SELECT u.id, u.name, u.email, u.role, u.is_verified, u.is_suspended, u.created_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = $1 AND s.expires_at > NOW()
      LIMIT 1
    `,
    [token],
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }
  if (row.is_suspended) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isVerified: row.is_verified,
    isSuspended: row.is_suspended,
    createdAt: row.created_at.toISOString(),
  };
}

export async function deleteSession(token: string): Promise<void> {
  await ensureAuthSchema();
  await getPool().query(`DELETE FROM sessions WHERE token = $1`, [token]);
}

