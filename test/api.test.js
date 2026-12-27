// Integration test: needs a running MongoDB.
// Run with: DATABASE_URI=mongodb://localhost:27017/eshop-test npm test
// WARNING: the seed step wipes the database given in DATABASE_URI.
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const mongoose = require('mongoose')

process.env.JWT_SECRET ||= 'test-secret'
const DATABASE_URI = process.env.DATABASE_URI || 'mongodb://localhost:27017/eshop-test'

let server
let base

before(async () => {
  execFileSync(process.execPath, [path.join(__dirname, '..', 'seed-data', 'run.js')], {
    env: { ...process.env, DATABASE_URI },
    stdio: 'ignore'
  })
  await mongoose.connect(DATABASE_URI)
  const app = require('../server')
  server = app.listen(0)
  base = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  server?.close()
  await mongoose.disconnect()
})

const req = async (method, p, body, token) => {
  const r = await fetch(base + p, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  let data
  try { data = await r.json() } catch { data = null }
  return { status: r.status, data }
}

test('shop flow: products, sign-up, cart, orders, admin', async (t) => {
  const check = (cond, msg) => assert.ok(cond, msg)
  const hello = await req('GET', '/hello'); check(hello.status === 200, 'hello');
  const nf = await req('GET', '/nope'); check(nf.status === 404, '404 route');
  const cats = await req('GET', '/category'); check(cats.status === 200 && cats.data.length > 0 && cats.data[0].id, 'categories ' + cats.data?.length);
  const prods = await req('GET', '/product'); check(prods.status === 200 && prods.data.length > 0 && prods.data[0].id && !prods.data[0]._id, 'products ' + prods.data?.length);
  const byCat = await req('GET', '/product?categoryId=' + cats.data[0].id); check(byCat.status === 200 && byCat.data.every(p => p.categoryId === cats.data[0].id), 'products by category ' + byCat.data?.length);
  const one = await req('GET', '/product/' + prods.data[0].id); check(one.status === 200 && one.data.name === prods.data[0].name, 'product by id');
  const bad = await req('GET', '/product/not-an-id'); check(bad.status === 400, 'bad product id -> ' + bad.status);
  const adminLogin = await req('POST', '/auth/login', { email: 'iansucode@mail.com', password: '0000' }); check(adminLogin.status === 200 && adminLogin.data.accessToken, 'admin login');
  const admin = adminLogin.data.accessToken;
  const wrong = await req('POST', '/auth/login', { email: 'iansucode@mail.com', password: 'x' }); check(wrong.status === 401, 'wrong password 401');
  const info = await req('GET', '/auth/user-info/' + admin); check(info.status === 200 && info.data.roles.includes('Admin'), 'user-info');
  const badInfo = await req('GET', '/auth/user-info/garbage'); check(badInfo.status === 401, 'user-info bad token 401');
  const em1 = `a${Date.now()}@t.com`, em2 = `b${Date.now()}@t.com`;
  check((await req('POST', '/user', { email: em1, password: 'pw' })).status === 201, 'signup user A');
  check((await req('POST', '/user', { email: em2, password: 'pw' })).status === 201, 'signup user B');
  check((await req('POST', '/user', { email: em1, password: 'pw' })).status === 409, 'duplicate signup 409');
  const inactive = await req('POST', '/auth/login', { email: em1, password: 'pw' }); check(inactive.status === 401, 'inactive user blocked');
  const users = await req('GET', '/admin/user', null, admin); check(users.status === 200, 'admin list users');
  const uA = users.data.find(u => u.email === em1), uB = users.data.find(u => u.email === em2);
  check((await req('PATCH', '/admin/user/active', { id: uA.id, active: true }, admin)).status === 200, 'activate A');
  check((await req('PATCH', '/admin/user/active', { id: uB.id, active: true }, admin)).status === 200, 'activate B');
  const tA = (await req('POST', '/auth/login', { email: em1, password: 'pw' })).data.accessToken;
  const tB = (await req('POST', '/auth/login', { email: em2, password: 'pw' })).data.accessToken;
  check(tA && tB, 'A and B login');
  check((await req('GET', '/admin/user', null, tA)).status === 403, 'non-admin blocked from admin');
  check((await req('GET', '/cart')).status === 401, 'cart needs token');
  const p0 = prods.data[0].id, p1 = prods.data[1].id;
  check((await req('POST', '/cart', { productId: p0, count: 2 }, tA)).status === 200, 'A add p0');
  check((await req('POST', '/cart', { productId: p1, count: 1 }, tA)).status === 200, 'A add p1');
  check((await req('POST', '/cart', { productId: p0, count: 5 }, tB)).status === 200, 'B add p0');
  check((await req('POST', '/cart', { productId: p0, count: 3 }, tA)).status === 200, 'A update p0');
  let cartA = await req('GET', '/cart', null, tA); check(cartA.data.length === 2 && cartA.data.find(c => c.productId === p0).count === 3 && cartA.data[0].product?.name, 'A cart has 2 items, p0 count 3, product populated');
  check((await req('POST', '/order', [p0], tA)).status === 201, 'A orders p0');
  const ordersA = await req('GET', '/order', null, tA); check(ordersA.data.length === 1 && ordersA.data[0].count === 3, 'A has 1 order with count 3 -> ' + JSON.stringify(ordersA.data.map(o => o.count)));
  const cartB = await req('GET', '/cart', null, tB); check(cartB.data.length === 1 && cartB.data[0].count === 5, 'B cart untouched by A order -> ' + cartB.data.length);
  const ordersB = await req('GET', '/order', null, tB); check(ordersB.data.length === 0, 'B has no orders -> ' + ordersB.data.length);
  cartA = await req('GET', '/cart', null, tA); check(cartA.data.length === 1, 'A cart now 1 item');
  check((await req('DELETE', '/cart/remove/' + p1, null, tA)).status === 200, 'A remove p1');
  check((await req('DELETE', '/cart/clear', null, tB)).status === 200, 'B clear');
  const all = await req('GET', '/admin/order', null, admin); check(all.status === 200 && all.data.some(g => g.userEmail === em1), 'admin all orders');
  const oid = ordersA.data[0].id;
  const st = await req('PATCH', '/admin/order/change-state', { id: oid, state: 'shipping' }, admin); check(st.status === 200 && st.data.updatedAt, 'change order state');
  check((await req('GET', '/order', null, tA)).data[0].state === 'shipping', 'state saved');
  check((await req('DELETE', '/admin/order/' + oid, null, admin)).status === 200, 'delete order');
  check((await req('DELETE', '/admin/user/' + uA.id, null, admin)).status === 200, 'delete user A');
  check((await req('DELETE', '/admin/user/' + uB.id, null, admin)).status === 200, 'delete user B');
  const h2 = await req('GET', '/hello'); check(h2.status === 200, 'server still alive');
  
})

test('input validation', async () => {
  const login = await req('POST', '/auth/login', { email: 'iansucode@mail.com', password: '0000' })
  const admin = login.data.accessToken
  const prods = await req('GET', '/product')
  // Query operators in the URL are ignored instead of reaching MongoDB
  const injected = await req('GET', '/product?price[$gt]=999999')
  assert.strictEqual(injected.data.length, prods.data.length)
  assert.strictEqual((await req('POST', '/cart', { productId: prods.data[0].id, count: 0 }, admin)).status, 400)
  assert.strictEqual((await req('POST', '/cart', { productId: prods.data[0].id, count: 'x' }, admin)).status, 400)
  assert.strictEqual((await req('POST', '/order', [], admin)).status, 400)
  assert.strictEqual((await req('PATCH', '/admin/order/change-state', { id: prods.data[0].id, state: 'lost' }, admin)).status, 400)
  assert.strictEqual((await req('PATCH', '/admin/user/active', { id: 'x' }, admin)).status, 400)
  assert.strictEqual((await req('GET', '/auth/user-info/' + 'a.b.c')).status, 401)
})
