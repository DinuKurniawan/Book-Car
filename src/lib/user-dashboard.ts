import { randomBytes } from "node:crypto";
import { ensureAdminSchema, getPool } from "@/lib/db";

export type UserOverview = {
  stats: {
    activeBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    totalSpent: number;
  };
  activeBookings: Array<{
    id: string;
    carName: string;
    carBrand: string;
    pickupAt: string;
    returnAt: string;
    status: "approved" | "active" | "pending";
    totalPrice: number;
  }>;
  bookingHistory: Array<{
    id: string;
    carName: string;
    pickupAt: string;
    returnAt: string;
    status: "completed" | "cancelled" | "rejected";
    totalPrice: number;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    bookingId: string;
    invoiceNo: string;
    amount: number;
    status: "pending" | "confirmed" | "refunded" | "failed";
    method: string;
    createdAt: string;
  }>;
  recommendations: Array<{
    carId: string;
    name: string;
    brand: string;
    category: string;
    pricePerDay: number;
    imageUrl: string;
  }>;
  profile: {
    name: string;
    email: string;
    phone: string;
    preferredCategory: string;
    notificationEnabled: boolean;
  };
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    isRead: boolean;
    createdAt: string;
  }>;
};

function bookingDays(pickupAt: string, returnAt: string) {
  const diff = new Date(returnAt).getTime() - new Date(pickupAt).getTime();
  return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export async function createUserBooking(input: {
  userId: string;
  carId: string;
  pickupAt: string;
  returnAt: string;
  notes?: string;
}) {
  await ensureAdminSchema();
  const db = getPool();
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const overlap = await client.query<{ id: string }>(
      `
        SELECT id
        FROM bookings
        WHERE car_id = $1
          AND status IN ('pending', 'approved', 'active')
          AND tstzrange(pickup_at, return_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
        LIMIT 1
      `,
      [input.carId, input.pickupAt, input.returnAt],
    );
    if (overlap.rows[0]) {
      throw new Error("Jadwal mobil bentrok dengan booking lain.");
    }

    const car = await client.query<{ price_per_day: string; status: string; name: string }>(
      `
        SELECT price_per_day, status, name
        FROM cars
        WHERE id = $1
        LIMIT 1
      `,
      [input.carId],
    );
    const carRow = car.rows[0];
    if (!carRow) {
      throw new Error("Mobil tidak ditemukan.");
    }
    if (carRow.status !== "available") {
      throw new Error("Mobil tidak tersedia.");
    }

    const days = bookingDays(input.pickupAt, input.returnAt);
    const totalPrice = Number(carRow.price_per_day) * days;
    const bookingId = randomBytes(12).toString("hex");
    const paymentId = randomBytes(12).toString("hex");
    const invoiceNo = `INV-${Date.now()}`;

    await client.query(
      `
        INSERT INTO bookings (id, user_id, car_id, pickup_at, return_at, status, total_price, notes, created_at)
        VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, NOW())
      `,
      [bookingId, input.userId, input.carId, input.pickupAt, input.returnAt, totalPrice, input.notes ?? ""],
    );

    await client.query(
      `
        INSERT INTO payments (id, booking_id, amount, method, invoice_no, status, created_at, updated_at)
        VALUES ($1, $2, $3, 'transfer', $4, 'pending', NOW(), NOW())
      `,
      [paymentId, bookingId, totalPrice, invoiceNo],
    );

    await client.query(`UPDATE cars SET status = 'rented' WHERE id = $1`, [input.carId]);
    await client.query(
      `
        INSERT INTO admin_notifications (id, title, body, type, is_read, created_at)
        VALUES ($1, $2, $3, 'booking', FALSE, NOW())
      `,
      [randomBytes(12).toString("hex"), "Booking Baru", `Booking baru untuk ${carRow.name}`],
    );
    await client.query(
      `
        INSERT INTO user_notifications (id, user_id, title, body, is_read, created_at)
        VALUES ($1, $2, $3, $4, FALSE, NOW())
      `,
      [
        randomBytes(12).toString("hex"),
        input.userId,
        "Booking Berhasil Dibuat",
        `Booking Anda untuk ${carRow.name} sedang menunggu persetujuan admin.`,
      ],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cancelUserBooking(input: { bookingId: string; userId: string }) {
  await ensureAdminSchema();
  const db = getPool();
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const booking = await client.query<{ car_id: string; status: string }>(
      `
        SELECT car_id, status
        FROM bookings
        WHERE id = $1 AND user_id = $2
        LIMIT 1
      `,
      [input.bookingId, input.userId],
    );

    const row = booking.rows[0];
    if (!row) {
      throw new Error("Booking tidak ditemukan.");
    }
    if (row.status === "completed") {
      throw new Error("Booking selesai tidak dapat dibatalkan.");
    }

    await client.query(`UPDATE bookings SET status = 'cancelled' WHERE id = $1`, [input.bookingId]);
    await client.query(
      `UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE booking_id = $1 AND status != 'confirmed'`,
      [input.bookingId],
    );
    await client.query(`UPDATE cars SET status = 'available' WHERE id = $1`, [row.car_id]);
    await client.query(
      `
        INSERT INTO user_notifications (id, user_id, title, body, is_read, created_at)
        VALUES ($1, $2, $3, $4, FALSE, NOW())
      `,
      [
        randomBytes(12).toString("hex"),
        input.userId,
        "Booking Dibatalkan",
        `Booking ${input.bookingId} telah dibatalkan.`,
      ],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateUserPreferences(input: {
  userId: string;
  name: string;
  phone: string;
  preferredCategory: string;
  notificationEnabled: boolean;
}) {
  await ensureAdminSchema();
  await getPool().query(
    `
      UPDATE users
      SET
        name = $1,
        phone = $2,
        preferred_category = $3,
        notification_enabled = $4
      WHERE id = $5
    `,
    [input.name, input.phone, input.preferredCategory, input.notificationEnabled, input.userId],
  );
}

export async function markUserNotificationRead(input: {
  userId: string;
  notificationId: string;
  isRead: boolean;
}) {
  await ensureAdminSchema();
  const result = await getPool().query(
    `
      UPDATE user_notifications
      SET is_read = $1
      WHERE id = $2 AND user_id = $3
    `,
    [input.isRead, input.notificationId, input.userId],
  );
  if (result.rowCount === 0) {
    throw new Error("Notifikasi tidak ditemukan.");
  }
}

export async function getUserOverview(userId: string): Promise<UserOverview> {
  await ensureAdminSchema();
  const db = getPool();

  const [
    statsResult,
    activeResult,
    historyResult,
    paymentResult,
    profileResult,
    recommendationResult,
    notificationResult,
  ] = await Promise.all([
    db.query<{
      active_bookings: string;
      completed_bookings: string;
      cancelled_bookings: string;
      total_spent: string;
    }>(
      `
        SELECT
          (SELECT COUNT(*) FROM bookings WHERE user_id = $1 AND status IN ('pending', 'approved', 'active')) AS active_bookings,
          (SELECT COUNT(*) FROM bookings WHERE user_id = $1 AND status = 'completed') AS completed_bookings,
          (SELECT COUNT(*) FROM bookings WHERE user_id = $1 AND status = 'cancelled') AS cancelled_bookings,
          (
            SELECT COALESCE(SUM(p.amount), 0)
            FROM payments p
            JOIN bookings b ON b.id = p.booking_id
            WHERE b.user_id = $1 AND p.status = 'confirmed'
          ) AS total_spent
      `,
      [userId],
    ),
    db.query<{
      id: string;
      car_name: string;
      car_brand: string;
      pickup_at: Date;
      return_at: Date;
      status: "approved" | "active" | "pending";
      total_price: string;
    }>(
      `
        SELECT
          b.id,
          c.name AS car_name,
          c.brand AS car_brand,
          b.pickup_at,
          b.return_at,
          b.status,
          b.total_price
        FROM bookings b
        JOIN cars c ON c.id = b.car_id
        WHERE b.user_id = $1 AND b.status IN ('pending', 'approved', 'active')
        ORDER BY b.created_at DESC
      `,
      [userId],
    ),
    db.query<{
      id: string;
      car_name: string;
      pickup_at: Date;
      return_at: Date;
      status: "completed" | "cancelled" | "rejected";
      total_price: string;
      created_at: Date;
    }>(
      `
        SELECT
          b.id,
          c.name AS car_name,
          b.pickup_at,
          b.return_at,
          b.status,
          b.total_price,
          b.created_at
        FROM bookings b
        JOIN cars c ON c.id = b.car_id
        WHERE b.user_id = $1 AND b.status IN ('completed', 'cancelled', 'rejected')
        ORDER BY b.created_at DESC
        LIMIT 12
      `,
      [userId],
    ),
    db.query<{
      id: string;
      booking_id: string;
      invoice_no: string;
      amount: string;
      status: "pending" | "confirmed" | "refunded" | "failed";
      method: string;
      created_at: Date;
    }>(
      `
        SELECT p.id, p.booking_id, p.invoice_no, p.amount, p.status, p.method, p.created_at
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        WHERE b.user_id = $1
        ORDER BY p.created_at DESC
        LIMIT 12
      `,
      [userId],
    ),
    db.query<{
      name: string;
      email: string;
      phone: string;
      preferred_category: string;
      notification_enabled: boolean;
    }>(
      `
        SELECT name, email, phone, preferred_category, notification_enabled
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [userId],
    ),
    db.query<{
      id: string;
      name: string;
      brand: string;
      category: string;
      price_per_day: string;
      image_url: string;
    }>(
      `
        SELECT id, name, brand, category, price_per_day, image_url
        FROM cars
        WHERE status = 'available'
        ORDER BY created_at DESC
        LIMIT 8
      `,
    ),
    db.query<{
      id: string;
      title: string;
      body: string;
      is_read: boolean;
      created_at: Date;
    }>(
      `
        SELECT id, title, body, is_read, created_at
        FROM user_notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT 20
      `,
      [userId],
    ),
  ]);

  const stats = statsResult.rows[0] ?? {
    active_bookings: "0",
    completed_bookings: "0",
    cancelled_bookings: "0",
    total_spent: "0",
  };
  const profile = profileResult.rows[0] ?? {
    name: "",
    email: "",
    phone: "",
    preferred_category: "",
    notification_enabled: true,
  };

  return {
    stats: {
      activeBookings: Number(stats.active_bookings),
      completedBookings: Number(stats.completed_bookings),
      cancelledBookings: Number(stats.cancelled_bookings),
      totalSpent: Number(stats.total_spent),
    },
    activeBookings: activeResult.rows.map((row) => ({
      id: row.id,
      carName: row.car_name,
      carBrand: row.car_brand,
      pickupAt: row.pickup_at.toISOString(),
      returnAt: row.return_at.toISOString(),
      status: row.status,
      totalPrice: Number(row.total_price),
    })),
    bookingHistory: historyResult.rows.map((row) => ({
      id: row.id,
      carName: row.car_name,
      pickupAt: row.pickup_at.toISOString(),
      returnAt: row.return_at.toISOString(),
      status: row.status,
      totalPrice: Number(row.total_price),
      createdAt: row.created_at.toISOString(),
    })),
    payments: paymentResult.rows.map((row) => ({
      id: row.id,
      bookingId: row.booking_id,
      invoiceNo: row.invoice_no,
      amount: Number(row.amount),
      status: row.status,
      method: row.method,
      createdAt: row.created_at.toISOString(),
    })),
    recommendations: recommendationResult.rows.map((row) => ({
      carId: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      pricePerDay: Number(row.price_per_day),
      imageUrl: row.image_url,
    })),
    profile: {
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      preferredCategory: profile.preferred_category,
      notificationEnabled: profile.notification_enabled,
    },
    notifications: notificationResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      isRead: row.is_read,
      createdAt: row.created_at.toISOString(),
    })),
  };
}

