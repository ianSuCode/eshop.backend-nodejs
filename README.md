# eshop.backend-nodejs

REST API for the eShop demo, built with Node.js, Express 5 and MongoDB (Mongoose).

It serves two frontends that share the same API:
[eshop.frontend-react](https://github.com/ianSuCode/eshop.frontend-react) and
[eshop.frontend-vue3](https://github.com/ianSuCode/eshop.frontend-vue3).
A .NET version of the same API is in [eshop.backend-netcore](https://github.com/ianSuCode/eshop.backend-netcore).

## Quick start (everything in Docker)

Requires Docker. From this folder:

```bash
docker compose up --build
```

| Service | URL |
| --- | --- |
| React frontend | http://localhost:5173 |
| Vue 3 frontend | http://localhost:5174 |
| API | http://localhost:8000/api/hello |

Sign in as **iansucode@mail.com** / **0000** (admin). New sign-ups have to be activated by the admin first.

Sample data is loaded on the first start only, so orders and users survive a restart.
To start over: `docker compose down -v`.

## Run the API without Docker

Requires Node.js 20+ and a MongoDB you can reach.

```bash
npm install
cp .env.example .env      # then edit DATABASE_URI and JWT_SECRET
npm run seed-data         # resets the database to the sample data
npm run dev               # restarts on file changes
```

## Features

- **JWT authentication** with a 10-minute access token.
- **Roles**: only users with the `Admin` role can use `/api/admin/*`.
- **Sign-up with approval**: new users are inactive until an admin activates them.
- **Cart and batch ordering**: turn selected cart items into orders in one request.
- **Admin dashboard API**: list and activate users, list orders grouped by user, change order state (`new`, `processing`, `shipping`, `done`, `cancel`).
- **Global error handling**: Express 5 sends errors from async handlers to one error handler; malformed ids return 400.
- **Id transform**: Mongoose documents are returned with `id` instead of `_id`.
- **File logger** with `info`, `warn` and `error` levels in `logs/`.

## API

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | | Returns `accessToken` and `userInfo` |
| GET | `/api/auth/user-info/:jwt` | | User info for a token |
| POST | `/api/user` | | Sign up (`email`, `password`) |
| GET | `/api/category` | | All categories |
| GET | `/api/product?categoryId=` | | Products, optionally by category |
| GET | `/api/product/:id` | | One product |
| GET / POST | `/api/cart` | User | Cart items / add or update (`productId`, `count`) |
| DELETE | `/api/cart/remove/:productId` | User | Remove one item |
| DELETE | `/api/cart/clear` | User | Empty the cart |
| GET / POST | `/api/order` | User | My orders / order cart items (body: array of product ids) |
| GET | `/api/admin/user` | Admin | All users with their orders |
| PATCH | `/api/admin/user/active` | Admin | `{ id, active }` |
| DELETE | `/api/admin/user/:id` | Admin | Delete a user, their cart and orders |
| GET | `/api/admin/order` | Admin | All orders grouped by user |
| PATCH | `/api/admin/order/change-state` | Admin | `{ id, state }` |
| DELETE | `/api/admin/order/:id` | Admin | Delete an order |

## Tests

The integration test runs the whole shop flow against a real MongoDB.
It **wipes** the database in `DATABASE_URI`, so point it at a test database:

```bash
docker run -d -p 27017:27017 mongo:8
DATABASE_URI=mongodb://localhost:27017/eshop-test npm test
```

## Project structure

```
server.js            Express app and routes
config/connectDB.js  MongoDB connection
controllers/         Route handlers
middleware/          JWT check, admin-only check, error handler
models/              Mongoose models
routes/              Express routers
seed-data/           Sample categories and products, seed script
utils/               Logger, id transform plugin
test/                Integration test (node:test)
```
