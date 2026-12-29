# MoanCart backend

Fastify + Prisma + PostgreSQL API for the website in `../moancart`.

## Run it

Needs Node 20+, pnpm and Docker Desktop.

```bash
pnpm install
cp .env.example .env
pnpm db:up            # PostgreSQL on port 5440; not needed with a hosted database
pnpm prisma:deploy    # creates the tables
pnpm prisma:seed      # demo categories, products and banners
pnpm dev              # http://localhost:4100, API docs on /docs
```

Make an admin for the website's `/admin` pages:

```bash
pnpm admin:create you@example.com "Your name"
```

It prints a random password once. Running it again for the same email sets a new password and signs that admin out everywhere.

Running the seed again resets the demo products (prices and stock included).

## Endpoints

| Path | What |
| --- | --- |
| `/api/home` | Banners, categories, deals, featured, new arrivals |
| `/api/categories`, `/api/categories/:slug` | Categories |
| `/api/products`, `/api/products/:slug` | Search, filter, sort, page; product details |
| `/api/reviews`, `/api/reviews/mine` | Reviews of a product; customers write them once it is delivered |
| `/api/auth/*` | Register, login, refresh, logout, `me`, forgotten password |
| `/api/cart/*` | Guest (`x-cart-id`) or customer cart, `merge` after sign-in, `coupon` |
| `/api/wishlist`, `/api/wishlist/toggle` | Wishlist |
| `/api/orders`, `/:orderNumber`, `/:orderNumber/cancel` | Cash on delivery orders |
| `/api/orders/:orderNumber/returns` | Ask to return an item of a delivered order |
| `/api/notifications` | Messages |
| `/api/store` | Contact details, delivery charge and return terms; `null` until filled in |

Admins only (`/api/admin/...`):

| Path | What |
| --- | --- |
| `auth/*` | Login, refresh, logout, change password |
| `dashboard` | Sales per day, new orders, low stock |
| `products`, `categories`, `banners` | List, add, change, delete |
| `coupons` | Codes for a percentage or an amount off, with limits and dates |
| `reviews`, `reviews/:id` | Look through reviews, hide them or show them again |
| `orders`, `orders/:orderNumber/status` | Orders and their next step; cancelling returns the stock |
| `orders/:orderNumber/tracking` | Courier, tracking number and link the customer sees |
| `returns`, `returns/:id` | Accept, refuse or complete a return; completing notes the refund and can restock |
| `reports/profit` | Sales, refunds, cost and profit of each month |
| `store` | Business name, address, contact, return and refund days |
| `customers`, `customers/:id/status` | Customers, block and unblock |
| `notifications` | Messages for everyone |
| `team` | Owners only: add people, change roles, switch off, new password |
| `activity` | Owners only: who did what, and when |
| `upload`, `upload/video` | JPG, PNG or WebP picture up to 5 MB; MP4 or WebM video up to 50 MB |

Roles: `OWNER` (everything), `MANAGER` (all but team and activity), `ORDERS` (orders, returns, looking at customers), `CATALOG` (products, categories, reviews, banners, coupons, messages). What each may do is in `src/utils/permissions.ts`. `pnpm admin:create` makes an owner.

Products bought elsewhere when a customer orders (reselling, for example from Meesho) can have a `supplierUrl` and a `costPrice`. The order keeps the cost and the number of the order placed with the supplier (`orders/:orderNumber/items/:itemId/supplier`). Only admins get these fields. Nothing is ordered automatically.

Returns can be asked for once `store` is filled in, within its `returnDays` after delivery, once per order line. Refunds are paid by hand: the API only notes them. In the profit report an order counts in the month it was placed, refunds included; cancelled orders are left out.

A product with sizes has a stock for each size (`product_sizes`); `products.stock` is always their sum. A coupon counts as used while its order is not cancelled, so cancelling gives it back.

## Structure

`src/domain` (types and interfaces), `src/infrastructure` (Prisma repositories, DI), `src/routes/storefront/<module>` and `src/routes/admin/<module>` (`controller`, `dto`, `service`), `src/middleware`, `src/utils`.

## Tests

`pnpm test:e2e` uses its own `moancart_test` database, never the one in `.env`. It needs `pnpm db:up`, and sends no emails.

## Going live

Set `NODE_ENV=production`, a long random `JWT_SECRET`, `DATABASE_URL`, and `CORS_ORIGIN` to the website's address.

Fill in `SITE_URL`, `CURRENCY` and `SMTP_*` for emails, and `CLOUDINARY_*` for uploads. With a pooled database address (Neon), `DIRECT_URL` is the same address without `-pooler`.

Without Cloudinary, uploaded pictures and videos are saved in `UPLOAD_DIR`: keep that folder on a permanent disk and back it up. Set `PUBLIC_BASE_URL` to the API's public address before uploading, because it becomes part of each file's address. A proxy in front of the API must allow requests of 50 MB.
