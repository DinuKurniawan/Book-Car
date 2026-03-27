import { randomBytes } from "node:crypto";
import { getPool, ensureAdminSchema } from "@/lib/db";
import { hashPassword, normalizeEmail, verifyPassword, type UserRole } from "@/lib/auth";

export type CarStatus = "available" | "rented" | "service";
export type BookingStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "active"
  | "completed"
  | "cancelled";
export type PaymentStatus = "pending" | "confirmed" | "refunded" | "failed";
export type MaintenanceStatus = "pending" | "in_progress" | "done";

export type AdminOverview = {
  stats: {
    totalCars: number;
    availableCars: number;
    activeBookings: number;
    pendingBookings: number;
    totalUsers: number;
    suspendedUsers: number;
    pendingPayments: number;
    monthlyRevenue: number;
    utilizationRate: number;
    overdueMaintenance: number;
    averageBookingValue: number;
  };
  cars: Array<{
    id: string;
    name: string;
    brand: string;
    category: string;
    seats: number;
    fuelType: string;
    transmission: string;
    pricePerDay: number;
    imageUrl: string;
    status: CarStatus;
    createdAt: string;
  }>;
  bookings: Array<{
    id: string;
    userId: string;
    carId: string;
    userName: string;
    carName: string;
    pickupAt: string;
    returnAt: string;
    status: BookingStatus;
    totalPrice: number;
    createdAt: string;
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    isVerified: boolean;
    isSuspended: boolean;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    bookingId: string;
    amount: number;
    method: string;
    invoiceNo: string;
    status: PaymentStatus;
    createdAt: string;
    updatedAt: string;
  }>;
  maintenance: Array<{
    id: string;
    carId: string;
    carName: string;
    title: string;
    dueDate: string;
    status: MaintenanceStatus;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    type: "booking" | "payment" | "fleet" | "system";
    isRead: boolean;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    adminUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
    createdAt: string;
  }>;
};

export type AdminSettings = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  isSuspended: boolean;
};

function toId() {
  return randomBytes(12).toString("hex");
}

async function writeAuditLog(input: {
  adminUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}) {
  await ensureAdminSchema();
  await getPool().query(
    `
      INSERT INTO audit_logs (id, admin_user_id, action, entity_type, entity_id, details, created_at)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
    `,
    [
      toId(),
      input.adminUserId,
      input.action,
      input.entityType,
      input.entityId,
      JSON.stringify(input.details ?? {}),
    ],
  );
}

export async function getAdminOverview(): Promise<AdminOverview> {
  await ensureAdminSchema();
  const db = getPool();

  const [
    statsResult,
    carsResult,
    bookingsResult,
    usersResult,
    paymentsResult,
    maintenanceResult,
    notificationsResult,
    logsResult,
  ] = await Promise.all([
    db.query<{
      total_cars: string;
      available_cars: string;
      active_bookings: string;
      pending_bookings: string;
      total_users: string;
      suspended_users: string;
      pending_payments: string;
      monthly_revenue: string;
      utilization_rate: string;
      overdue_maintenance: string;
      average_booking_value: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM cars) AS total_cars,
        (SELECT COUNT(*) FROM cars WHERE status = 'available') AS available_cars,
        (SELECT COUNT(*) FROM bookings WHERE status IN ('approved', 'active')) AS active_bookings,
        (SELECT COUNT(*) FROM bookings WHERE status = 'pending') AS pending_bookings,
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM users WHERE is_suspended = TRUE) AS suspended_users,
        (SELECT COUNT(*) FROM payments WHERE status = 'pending') AS pending_payments,
        (
          SELECT COALESCE(SUM(amount), 0)
          FROM payments
          WHERE status = 'confirmed'
            AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
        ) AS monthly_revenue,
        (
          SELECT
            COALESCE(
              (COUNT(*) FILTER (WHERE status IN ('rented', 'service'))::numeric
              / NULLIF(COUNT(*), 0)) * 100,
              0
            )
          FROM cars
        ) AS utilization_rate,
        (
          SELECT COUNT(*)
          FROM maintenance_tasks
          WHERE status != 'done' AND due_date < CURRENT_DATE
        ) AS overdue_maintenance,
        (
          SELECT COALESCE(AVG(total_price), 0)
          FROM bookings
        ) AS average_booking_value
    `),
    db.query<{
      id: string;
      name: string;
      brand: string;
      category: string;
      seats: number;
      fuel_type: string;
      transmission: string;
      price_per_day: string;
      image_url: string;
      status: CarStatus;
      created_at: Date;
    }>(`
      SELECT id, name, brand, category, seats, fuel_type, transmission, price_per_day, image_url, status, created_at
      FROM cars
      ORDER BY created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      user_id: string;
      car_id: string;
      user_name: string;
      car_name: string;
      pickup_at: Date;
      return_at: Date;
      status: BookingStatus;
      total_price: string;
      created_at: Date;
    }>(`
      SELECT
        b.id,
        b.user_id,
        b.car_id,
        u.name AS user_name,
        c.name AS car_name,
        b.pickup_at,
        b.return_at,
        b.status,
        b.total_price,
        b.created_at
      FROM bookings b
      JOIN users u ON u.id = b.user_id
      JOIN cars c ON c.id = b.car_id
      ORDER BY b.created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
      is_verified: boolean;
      is_suspended: boolean;
      created_at: Date;
    }>(`
      SELECT id, name, email, role, is_verified, is_suspended, created_at
      FROM users
      ORDER BY created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      booking_id: string;
      amount: string;
      method: string;
      invoice_no: string;
      status: PaymentStatus;
      created_at: Date;
      updated_at: Date;
    }>(`
      SELECT id, booking_id, amount, method, invoice_no, status, created_at, updated_at
      FROM payments
      ORDER BY created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      car_id: string;
      car_name: string;
      title: string;
      due_date: Date;
      status: MaintenanceStatus;
      created_at: Date;
    }>(`
      SELECT m.id, m.car_id, c.name AS car_name, m.title, m.due_date, m.status, m.created_at
      FROM maintenance_tasks m
      JOIN cars c ON c.id = m.car_id
      ORDER BY m.created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      title: string;
      body: string;
      type: "booking" | "payment" | "fleet" | "system";
      is_read: boolean;
      created_at: Date;
    }>(`
      SELECT id, title, body, type, is_read, created_at
      FROM admin_notifications
      ORDER BY created_at DESC
      LIMIT 10
    `),
    db.query<{
      id: string;
      admin_user_id: string;
      action: string;
      entity_type: string;
      entity_id: string;
      details: Record<string, unknown>;
      created_at: Date;
    }>(`
      SELECT id, admin_user_id, action, entity_type, entity_id, details, created_at
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT 12
    `),
  ]);

  const statsRow = statsResult.rows[0] ?? {
    total_cars: "0",
    available_cars: "0",
    active_bookings: "0",
    pending_bookings: "0",
    total_users: "0",
    suspended_users: "0",
    pending_payments: "0",
    monthly_revenue: "0",
    utilization_rate: "0",
    overdue_maintenance: "0",
    average_booking_value: "0",
  };

  return {
    stats: {
      totalCars: Number(statsRow.total_cars),
      availableCars: Number(statsRow.available_cars),
      activeBookings: Number(statsRow.active_bookings),
      pendingBookings: Number(statsRow.pending_bookings),
      totalUsers: Number(statsRow.total_users),
      suspendedUsers: Number(statsRow.suspended_users),
      pendingPayments: Number(statsRow.pending_payments),
      monthlyRevenue: Number(statsRow.monthly_revenue),
      utilizationRate: Number(statsRow.utilization_rate),
      overdueMaintenance: Number(statsRow.overdue_maintenance),
      averageBookingValue: Number(statsRow.average_booking_value),
    },
    cars: carsResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      seats: Number(row.seats),
      fuelType: row.fuel_type,
      transmission: row.transmission,
      pricePerDay: Number(row.price_per_day),
      imageUrl: row.image_url,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    })),
    bookings: bookingsResult.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      carId: row.car_id,
      userName: row.user_name,
      carName: row.car_name,
      pickupAt: row.pickup_at.toISOString(),
      returnAt: row.return_at.toISOString(),
      status: row.status,
      totalPrice: Number(row.total_price),
      createdAt: row.created_at.toISOString(),
    })),
    users: usersResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      isVerified: row.is_verified,
      isSuspended: row.is_suspended,
      createdAt: row.created_at.toISOString(),
    })),
    payments: paymentsResult.rows.map((row) => ({
      id: row.id,
      bookingId: row.booking_id,
      amount: Number(row.amount),
      method: row.method,
      invoiceNo: row.invoice_no,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    })),
    maintenance: maintenanceResult.rows.map((row) => ({
      id: row.id,
      carId: row.car_id,
      carName: row.car_name,
      title: row.title,
      dueDate: row.due_date.toISOString(),
      status: row.status,
      createdAt: row.created_at.toISOString(),
    })),
    notifications: notificationsResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      type: row.type,
      isRead: row.is_read,
      createdAt: row.created_at.toISOString(),
    })),
    auditLogs: logsResult.rows.map((row) => ({
      id: row.id,
      adminUserId: row.admin_user_id,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      details: row.details ?? {},
      createdAt: row.created_at.toISOString(),
    })),
  };
}

export async function createCar(
  input: {
    name: string;
    brand: string;
    category: string;
    seats: number;
    fuelType: string;
    transmission: string;
    pricePerDay: number;
    imageUrl?: string;
  },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const id = toId();
  await getPool().query(
    `
      INSERT INTO cars (
        id,
        name,
        brand,
        category,
        seats,
        fuel_type,
        transmission,
        price_per_day,
        image_url,
        status,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'available', NOW())
    `,
    [
      id,
      input.name,
      input.brand,
      input.category,
      input.seats,
      input.fuelType,
      input.transmission,
      input.pricePerDay,
      input.imageUrl ?? "",
    ],
  );
  await writeAuditLog({
    adminUserId,
    action: "CREATE_CAR",
    entityType: "car",
    entityId: id,
    details: input,
  });
}

export async function updateCarStatus(
  input: { carId: string; status: CarStatus },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const result = await getPool().query(`UPDATE cars SET status = $1 WHERE id = $2`, [
    input.status,
    input.carId,
  ]);
  if (result.rowCount === 0) {
    throw new Error("Mobil tidak ditemukan.");
  }
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_CAR_STATUS",
    entityType: "car",
    entityId: input.carId,
    details: { status: input.status },
  });
}

export async function updateCarDetails(
  input: {
    carId: string;
    name: string;
    brand: string;
    category: string;
    seats: number;
    fuelType: string;
    transmission: string;
    pricePerDay: number;
    status: CarStatus;
  },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const result = await getPool().query(
    `
      UPDATE cars
      SET
        name = $1,
        brand = $2,
        category = $3,
        seats = $4,
        fuel_type = $5,
        transmission = $6,
        price_per_day = $7,
        status = $8
      WHERE id = $9
    `,
    [
      input.name,
      input.brand,
      input.category,
      input.seats,
      input.fuelType,
      input.transmission,
      input.pricePerDay,
      input.status,
      input.carId,
    ],
  );
  if (result.rowCount === 0) {
    throw new Error("Mobil tidak ditemukan.");
  }
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_CAR",
    entityType: "car",
    entityId: input.carId,
    details: input,
  });
}

export async function deleteCar(input: { carId: string }, adminUserId: string) {
  await ensureAdminSchema();
  const db = getPool();

  const bookingUsage = await db.query<{ total: string }>(
    `
      SELECT COUNT(*) AS total
      FROM bookings
      WHERE car_id = $1
    `,
    [input.carId],
  );

  if (Number(bookingUsage.rows[0]?.total ?? "0") > 0) {
    throw new Error("Mobil tidak dapat dihapus karena sudah punya riwayat booking.");
  }

  const result = await db.query(`DELETE FROM cars WHERE id = $1`, [input.carId]);
  if (result.rowCount === 0) {
    throw new Error("Mobil tidak ditemukan.");
  }

  await writeAuditLog({
    adminUserId,
    action: "DELETE_CAR",
    entityType: "car",
    entityId: input.carId,
  });
}

export async function updateBookingStatus(
  input: { bookingId: string; status: BookingStatus },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const db = getPool();
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<{
      car_id: string;
      user_id: string;
      status: BookingStatus;
    }>(
      `
        SELECT car_id, user_id, status
        FROM bookings
        WHERE id = $1
        LIMIT 1
      `,
      [input.bookingId],
    );
    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new Error("Booking tidak ditemukan.");
    }

    const closedStatuses: BookingStatus[] = ["completed", "cancelled", "rejected"];
    if (
      closedStatuses.includes(booking.status) &&
      (input.status === "pending" || input.status === "approved" || input.status === "active")
    ) {
      throw new Error("Booking yang sudah selesai/batal tidak bisa diaktifkan kembali.");
    }

    if (booking.status !== input.status) {
      await client.query(`UPDATE bookings SET status = $1 WHERE id = $2`, [
        input.status,
        input.bookingId,
      ]);
    }

    if (input.status === "approved" || input.status === "active") {
      await client.query(`UPDATE cars SET status = 'rented' WHERE id = $1`, [booking.car_id]);
    }

    if (input.status === "completed") {
      await client.query(`UPDATE cars SET status = 'available' WHERE id = $1`, [booking.car_id]);
      await client.query(
        `UPDATE payments SET status = 'confirmed', updated_at = NOW() WHERE booking_id = $1`,
        [input.bookingId],
      );
    }

    if (input.status === "rejected" || input.status === "cancelled") {
      await client.query(`UPDATE cars SET status = 'available' WHERE id = $1`, [booking.car_id]);
      await client.query(
        `UPDATE payments SET status = 'failed', updated_at = NOW() WHERE booking_id = $1`,
        [input.bookingId],
      );
    }

    await client.query(
      `
        INSERT INTO audit_logs (id, admin_user_id, action, entity_type, entity_id, details, created_at)
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
      `,
      [
        toId(),
        adminUserId,
        "UPDATE_BOOKING_STATUS",
        "booking",
        input.bookingId,
        JSON.stringify({ from: booking.status, to: input.status }),
      ],
    );

    const userResult = await client.query<{ notification_enabled: boolean }>(
      `
        SELECT notification_enabled
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [booking.user_id],
    );
    const user = userResult.rows[0];
    if (user?.notification_enabled) {
      await client.query(
        `
          INSERT INTO user_notifications (id, user_id, title, body, is_read, created_at)
          VALUES ($1, $2, $3, $4, FALSE, NOW())
        `,
        [
          toId(),
          booking.user_id,
          "Status Booking Diperbarui",
          `Booking ${input.bookingId} sekarang berstatus ${input.status}.`,
        ],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateUserModeration(
  input: { userId: string; isVerified?: boolean; isSuspended?: boolean },
  adminUserId: string,
) {
  await ensureAdminSchema();
  if (input.userId === adminUserId && input.isSuspended === true) {
    throw new Error("Admin tidak bisa suspend akun sendiri.");
  }
  await getPool().query(
    `
      UPDATE users
      SET
        is_verified = COALESCE($1, is_verified),
        is_suspended = COALESCE($2, is_suspended)
      WHERE id = $3
    `,
    [input.isVerified ?? null, input.isSuspended ?? null, input.userId],
  );
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_USER_MODERATION",
    entityType: "user",
    entityId: input.userId,
    details: input,
  });
}

export async function updatePaymentStatus(
  input: { paymentId: string; status: PaymentStatus },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const result = await getPool().query(
    `
      UPDATE payments
      SET status = $1, updated_at = NOW()
      WHERE id = $2
    `,
    [input.status, input.paymentId],
  );
  if (result.rowCount === 0) {
    throw new Error("Payment tidak ditemukan.");
  }
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_PAYMENT_STATUS",
    entityType: "payment",
    entityId: input.paymentId,
    details: { status: input.status },
  });
}

export async function createMaintenanceTask(
  input: { carId: string; title: string; dueDate: string },
  adminUserId: string,
) {
  await ensureAdminSchema();
  if (new Date(input.dueDate).getTime() < Date.now() - 24 * 60 * 60 * 1000) {
    throw new Error("Tanggal maintenance tidak boleh di masa lalu.");
  }
  const id = toId();
  await getPool().query(
    `
      INSERT INTO maintenance_tasks (id, car_id, title, due_date, status, created_at)
      VALUES ($1, $2, $3, $4, 'pending', NOW())
    `,
    [id, input.carId, input.title, input.dueDate],
  );
  await writeAuditLog({
    adminUserId,
    action: "CREATE_MAINTENANCE_TASK",
    entityType: "maintenance",
    entityId: id,
    details: input,
  });
}

export async function updateMaintenanceStatus(
  input: { taskId: string; status: MaintenanceStatus },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const result = await getPool().query(`UPDATE maintenance_tasks SET status = $1 WHERE id = $2`, [
    input.status,
    input.taskId,
  ]);
  if (result.rowCount === 0) {
    throw new Error("Task maintenance tidak ditemukan.");
  }
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_MAINTENANCE_STATUS",
    entityType: "maintenance",
    entityId: input.taskId,
    details: { status: input.status },
  });
}

export async function markNotificationRead(
  input: { notificationId: string; isRead: boolean },
  adminUserId: string,
) {
  await ensureAdminSchema();
  const result = await getPool().query(`UPDATE admin_notifications SET is_read = $1 WHERE id = $2`, [
    input.isRead,
    input.notificationId,
  ]);
  if (result.rowCount === 0) {
    throw new Error("Notifikasi tidak ditemukan.");
  }
  await writeAuditLog({
    adminUserId,
    action: "UPDATE_NOTIFICATION_READ",
    entityType: "notification",
    entityId: input.notificationId,
    details: { isRead: input.isRead },
  });
}

export async function getAdminSettings(adminUserId: string): Promise<AdminSettings> {
  await ensureAdminSchema();
  const result = await getPool().query<{
    id: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    is_verified: boolean;
    is_suspended: boolean;
  }>(
    `
      SELECT id, name, email, phone, role, is_verified, is_suspended
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
    [adminUserId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Admin tidak ditemukan.");
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? "",
    role: row.role,
    isVerified: row.is_verified,
    isSuspended: row.is_suspended,
  };
}

export async function updateAdminProfile(
  input: { adminUserId: string; name: string; email: string; phone: string },
) {
  await ensureAdminSchema();

  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const phone = input.phone.trim();
  if (!name || !email) {
    throw new Error("Nama dan email wajib diisi.");
  }

  const duplicate = await getPool().query<{ id: string }>(
    `
      SELECT id
      FROM users
      WHERE email = $1 AND id != $2
      LIMIT 1
    `,
    [email, input.adminUserId],
  );
  if (duplicate.rowCount && duplicate.rowCount > 0) {
    throw new Error("Email sudah digunakan akun lain.");
  }

  const result = await getPool().query(
    `
      UPDATE users
      SET name = $1, email = $2, phone = $3
      WHERE id = $4
    `,
    [name, email, phone, input.adminUserId],
  );
  if (result.rowCount === 0) {
    throw new Error("Admin tidak ditemukan.");
  }

  await writeAuditLog({
    adminUserId: input.adminUserId,
    action: "UPDATE_ADMIN_PROFILE",
    entityType: "user",
    entityId: input.adminUserId,
    details: { name, email, phone },
  });
}

export async function updateAdminPassword(input: {
  adminUserId: string;
  currentPassword: string;
  newPassword: string;
}) {
  await ensureAdminSchema();
  const currentPassword = input.currentPassword;
  const newPassword = input.newPassword;
  if (!currentPassword || !newPassword) {
    throw new Error("Password wajib diisi.");
  }
  if (newPassword.length < 8) {
    throw new Error("Password baru minimal 8 karakter.");
  }

  const result = await getPool().query<{ password_hash: string }>(
    `
      SELECT password_hash
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
    [input.adminUserId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Admin tidak ditemukan.");
  }
  if (!verifyPassword(currentPassword, row.password_hash)) {
    throw new Error("Password saat ini tidak sesuai.");
  }
  if (verifyPassword(newPassword, row.password_hash)) {
    throw new Error("Password baru harus berbeda dari password saat ini.");
  }

  const passwordHash = hashPassword(newPassword);
  await getPool().query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [
    passwordHash,
    input.adminUserId,
  ]);

  await writeAuditLog({
    adminUserId: input.adminUserId,
    action: "UPDATE_ADMIN_PASSWORD",
    entityType: "user",
    entityId: input.adminUserId,
    details: { updated: true },
  });
}

