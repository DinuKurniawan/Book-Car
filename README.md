This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Environment

Auth sekarang menggunakan PostgreSQL. Tambahkan environment variable berikut:

```bash
DATABASE_URL=postgresql://username:password@localhost:5432/book_car
```

Schema auth (`users`, `sessions`) serta schema dashboard (`cars`, `bookings`, `payments`, `maintenance_tasks`, `admin_notifications`, `audit_logs`) akan dibuat otomatis saat endpoint dipanggil.

Untuk development lokal saja, Anda bisa mengaktifkan seed akun default (opsional):

```bash
ENABLE_DEFAULT_USERS=true
SEED_ADMIN_PASSWORD=YourStrongAdminPassword
```

Catatan: untuk produksi, **jangan** aktifkan `ENABLE_DEFAULT_USERS`.

## API ringkas

### Auth
- `POST /api/auth/register` (dinonaktifkan, booking diarahkan via WhatsApp)
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

### Admin dashboard
- `GET /api/admin/overview`
- `POST /api/admin/cars`
- `PATCH /api/admin/cars`
- `PATCH /api/admin/bookings`
- `PATCH /api/admin/users`
- `PATCH /api/admin/payments`
- `POST /api/admin/maintenance`
- `PATCH /api/admin/maintenance`
- `PATCH /api/admin/notifications`
- `GET /api/admin/settings`
- `PATCH /api/admin/settings`

### Booking pelanggan
- Booking pelanggan dilakukan via WhatsApp dari halaman utama (`/`).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

