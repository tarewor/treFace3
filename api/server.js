const express = require('express');
const crypto = require('crypto');
const cors = require('cors');

const app = express();
app.use(express.json());

app.use(cors({
  origin: true // demo local
}));

const products = new Map([
  ['p1', { id: 'p1', name: 'Camiseta basica', price: 45000 }],
  ['p2', { id: 'p2', name: 'Gorra', price: 35000 }],
  ['p3', { id: 'p3', name: 'Buzo', price: 89000 }]
]);

const orders = new Map();
const CHECKOUT_URL = 'http://localhost:8081/checkout';
const THANKYOU_URL = 'http://localhost:8080/gracias.html';
const TTL_MS = 15 * 60 * 1000;

function rand() {
  return crypto.randomBytes(24).toString('hex');
}

function parsePrice(value) {
  return parseInt(String(value || '0').replace(/[^\d]/g, ''), 10) || 0;
}

function publicOrder(o) {
  return {
    id: o.id,
    token: o.token,
    items: o.items,
    subtotal: o.subtotal,
    shipping: o.shipping || 0,
    total: o.total,
    status: o.status,
    customer: o.customer
  };
}

app.post('/api/checkout', function (req, res) {
  const body = req.body || {};
  // IMPORTANTE: acepta cart (tienda) o items (formato viejo)
  const raw = body.cart || body.items || [];

  console.log('[API] body keys:', Object.keys(body));
  console.log('[API] raw length:', Array.isArray(raw) ? raw.length : 0);

  if (!Array.isArray(raw) || raw.length === 0) {
    return res.status(400).json({ error: 'Carrito vacio' });
  }

  let subtotal = 0;
  const lineItems = [];

  for (let i = 0; i < raw.length; i++) {
    const it = raw[i] || {};

    // Formato catálogo opcional: { id: 'p1', qty: 1 }
    if (it.id && products.has(it.id)) {
      const p = products.get(it.id);
      const qty = Math.max(1, Math.min(99, parseInt(it.qty != null ? it.qty : it.quantity, 10) || 1));
      const lineTotal = p.price * qty;
      subtotal += lineTotal;
      lineItems.push({
        id: p.id,
        name: p.name,
        price: p.price,
        qty: qty,
        lineTotal: lineTotal,
        size: it.size || null,
        image: it.image || null
      });
      continue;
    }

    // Formato tienda: { title, price, quantity, size, image }
    const title = it.title || it.name;
    if (!title) {
      return res.status(400).json({ error: 'Producto sin nombre' });
    }

    const priceNum = parsePrice(it.price);
    const qty = Math.max(1, Math.min(99, parseInt(it.quantity != null ? it.quantity : it.qty, 10) || 1));
    const lineTotal = priceNum * qty;
    subtotal += lineTotal;

    lineItems.push({
      id: 'local_' + i + '_' + Date.now().toString(36),
      name: title,
      price: priceNum,
      qty: qty,
      lineTotal: lineTotal,
      size: it.size || 'Única',
      image: it.image || null
    });
  }

  if (!lineItems.length) {
    return res.status(400).json({ error: 'Carrito vacio' });
  }

  const token = rand();
  const order = {
    id: 'ord_' + Date.now().toString(36),
    token: token,
    items: lineItems,
    subtotal: subtotal,
    shipping: 0,
    total: subtotal,
    customer: null,
    status: 'pending',
    createdAt: Date.now(),
    paidAt: null,
    expiresAt: Date.now() + TTL_MS
  };
  orders.set(token, order);

  console.log('[API] Orden', order.id, '| items:', lineItems.length, '| total:', subtotal);

  res.json({
    orderId: order.id,
    token: token,
    checkoutUrl: CHECKOUT_URL + '?token=' + token
  });
});

app.get('/api/checkout/:token', function (req, res) {
  const o = orders.get(req.params.token);
  if (!o) return res.status(404).json({ error: 'Orden no encontrada' });
  if (o.status === 'pending' && Date.now() > o.expiresAt) o.status = 'expired';
  res.json(publicOrder(o));
});

app.post('/api/checkout/:token/pay', function (req, res) {
  const o = orders.get(req.params.token);
  if (!o) return res.status(404).json({ error: 'Orden no encontrada' });
  if (o.status === 'paid') {
    return res.status(409).json({
      error: 'Ya pagada',
      redirectUrl: THANKYOU_URL + '?token=' + o.token
    });
  }
  if (o.status === 'expired' || Date.now() > o.expiresAt) {
    o.status = 'expired';
    return res.status(410).json({ error: 'Sesion expirada' });
  }

  const body = req.body || {};
  const customer = body.customer;
  const simulate = body.simulate || 'success';

  if (!customer || !customer.name || !customer.email || !customer.address) {
    return res.status(400).json({ error: 'Faltan datos del cliente' });
  }
  if (simulate === 'fail') {
    return res.status(402).json({ error: 'Pago rechazado (simulado)' });
  }

  o.customer = customer;
  o.status = 'paid';
  o.paidAt = Date.now();

  res.json({
    status: 'paid',
    redirectUrl: THANKYOU_URL + '?token=' + o.token
  });
});

app.get('/api/orders/:token', function (req, res) {
  const o = orders.get(req.params.token);
  if (!o) return res.status(404).json({ error: 'Orden no encontrada' });
  res.json(publicOrder(o));
});

app.listen(3000, function () {
  console.log('API -> http://localhost:3000');
});