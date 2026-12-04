(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    kids.flat().forEach((k) => n.append(k));
    return n;
  };
  const money = (n) => new Intl.NumberFormat('en-US').format(n) + ' BHD';
  const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const digits = (s) => String(s).replace(/[^\d]/g, '');

  async function api(path, init = {}) {
    const r = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    if (r.status === 401 && path !== '/api/admin/login') { showLogin(); throw new Error('auth'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Request failed');
    return data;
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
  function showApp() { $('#login').hidden = true; $('#app').hidden = false; refresh(); }

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#loginError').textContent = '';
    try {
      await api('/api/admin/login', { method: 'POST', body: { password: $('#pw').value } });
      $('#pw').value = '';
      showApp();
    } catch (err) {
      $('#loginError').textContent = err.message === 'auth' ? 'Wrong password' : err.message;
    }
  });
  $('#logout').addEventListener('click', async () => {
    await api('/api/admin/logout', { method: 'POST', body: {} }).catch(() => {});
    showLogin();
  });

  /* tabs */
  $$('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      ['orders', 'enquiries', 'products'].forEach((t) => ($('#tab-' + t).hidden = t !== b.dataset.tab));
    })
  );

  /* stats */
  async function loadStats() {
    const s = await api('/api/admin/stats');
    const by = s.byStatus;
    const cards = [
      [by.new || 0, 'New orders'],
      [by.confirmed || 0, 'Confirmed'],
      [by.delivered || 0, 'Delivered'],
      [money(s.revenue), 'Confirmed value'],
      [s.openEnquiries, 'Open enquiries'],
    ];
    $('#stats').replaceChildren(...cards.map(([v, l]) => el('div', { className: 'stat' }, el('b', { textContent: String(v) }), el('span', { textContent: l }))));
    const badge = $('#enqBadge');
    badge.textContent = s.openEnquiries; badge.hidden = !s.openEnquiries;
  }

  /* orders */
  let statuses = [];
  async function loadOrders() {
    const f = $('#statusFilter').value;
    const { orders, statuses: st } = await api('/api/admin/orders' + (f ? `?status=${encodeURIComponent(f)}` : ''));
    if (!statuses.length) {
      statuses = st;
      st.forEach((s) => $('#statusFilter').append(el('option', { value: s, textContent: s[0].toUpperCase() + s.slice(1) })));
    }
    const tbody = $('#ordersTable tbody');
    tbody.replaceChildren(...orders.map((o) => {
      const sel = el('select', { className: 'status' }, statuses.map((s) => el('option', { value: s, textContent: s[0].toUpperCase() + s.slice(1), selected: s === o.status })));
      sel.dataset.s = o.status;
      sel.setAttribute('aria-label', `Status for order ${o.ref}`);
      sel.addEventListener('change', async () => {
        try {
          await api(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: { status: sel.value } });
          sel.dataset.s = sel.value; toast(`${o.ref} → ${sel.value}`); loadStats();
        } catch (err) { toast(err.message); }
      });
      const wa = el('a', { href: `https://wa.me/${digits(o.phone)}`, target: '_blank', rel: 'noopener', textContent: o.phone });
      return el('tr', {},
        el('td', {}, el('span', { className: 'ref', textContent: o.ref || `#${o.id}` }), el('small', { textContent: when(o.created_at) })),
        el('td', {}, el('strong', { textContent: o.name }), el('small', {}, wa), o.email ? el('small', { textContent: o.email }) : ''),
        el('td', {}, el('span', { textContent: o.address }), el('small', { textContent: o.city }), o.notes ? el('small', { textContent: 'Note: ' + o.notes }) : ''),
        el('td', {}, el('strong', { textContent: o.product_name }), el('small', { textContent: money(o.price_bhd) })),
        el('td', { textContent: ({ whatsapp_confirm: 'WhatsApp confirm', bank_transfer: 'Bank transfer', cash_on_delivery: 'On delivery' })[o.payment_method] || o.payment_method }),
        el('td', {}, sel));
    }));
    $('#ordersEmpty').hidden = orders.length > 0;
  }
  $('#statusFilter').addEventListener('change', loadOrders);

  /* enquiries */
  async function loadEnquiries() {
    const { enquiries } = await api('/api/admin/enquiries');
    $('#enquiryList').replaceChildren(...enquiries.map((q) => {
      const done = el('input', { type: 'checkbox', checked: !!q.handled });
      const card = el('article', { className: 'card' + (q.handled ? ' handled' : '') },
        el('h3', { textContent: q.name }),
        el('div', { className: 'meta' }, when(q.created_at) + ' · ',
          q.phone ? el('a', { href: `https://wa.me/${digits(q.phone)}`, target: '_blank', rel: 'noopener', textContent: q.phone }) : '',
          q.phone && q.email ? ' · ' : '',
          q.email ? el('a', { href: `mailto:${q.email}`, textContent: q.email }) : ''),
        el('p', { textContent: q.message }),
        el('label', {}, done, ' Handled'));
      done.addEventListener('change', async () => {
        try {
          await api(`/api/admin/enquiries/${q.id}`, { method: 'PATCH', body: { handled: done.checked } });
          card.classList.toggle('handled', done.checked); loadStats();
        } catch (err) { toast(err.message); done.checked = !done.checked; }
      });
      return card;
    }));
    $('#enquiriesEmpty').hidden = enquiries.length > 0;
  }

  /* products */
  async function loadProducts() {
    const { products } = await api('/api/admin/products');
    $('#productList').replaceChildren(...products.map((p) => {
      const name = el('input', { type: 'text', value: p.name, maxLength: 60 });
      const price = el('input', { type: 'number', value: p.price, min: 0, max: 100000, step: 1 });
      const badge = el('input', { type: 'text', value: p.badge, maxLength: 30 });
      const active = el('input', { type: 'checkbox', checked: p.active });
      const save = el('button', { className: 'btn', type: 'button', textContent: 'Save' });
      save.addEventListener('click', async () => {
        try {
          await api(`/api/admin/products/${p.id}`, { method: 'PATCH', body: { name: name.value, price: Number(price.value), badge: badge.value, active: active.checked } });
          toast(`${name.value} saved`);
        } catch (err) { toast(err.message); }
      });
      return el('article', { className: 'card' },
        el('h3', { textContent: p.id }),
        el('div', { className: 'row' },
          el('label', {}, 'Name', name), el('label', {}, 'Price (BHD)', price), el('label', {}, 'Badge', badge),
          el('label', {}, 'Shown on site', active), save));
    }));
  }

  function refresh() { Promise.all([loadStats(), loadOrders(), loadEnquiries(), loadProducts()]).catch(() => {}); }

  api('/api/admin/me').then((m) => (m.admin ? showApp() : showLogin())).catch(showLogin);
})();
