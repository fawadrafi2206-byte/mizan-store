(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MZ = window.MZ;
  const CFG = window.MZ_CONFIG || {};
  const WA_MODE = CFG.orders === 'whatsapp';
  const waUrl = (text) => `https://wa.me/${CFG.whatsapp || '97337201010'}?text=${encodeURIComponent(text)}`;
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    kids.flat().forEach((k) => n.append(k));
    return n;
  };

  /* ---------- header: solid cream, hides on scroll-down, returns on scroll-up ---------- */
  const header = $('#siteHeader');
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (Math.abs(y - lastY) < 4) return;
    const down = y > lastY;
    lastY = y;
    header.className = 'site-header is-' + (y < 60 ? 'top' : down ? 'hidden' : 'solid');
  }, { passive: true });

  /* ---------- mobile menu ---------- */
  const menu = $('#mobileMenu'), menuBtn = $('#menuBtn');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    menu.toggleAttribute('inert', !open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('#menuClose').focus(); else menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener('click', () => setMenu(true));
  $('#menuClose').addEventListener('click', () => setMenu(false));
  $$('#mobileMenu nav a').forEach((a) => a.addEventListener('click', () => { menu.classList.remove('open'); menu.setAttribute('inert', ''); menuBtn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; }));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); });

  /* ---------- scroll reveals ---------- */
  const revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((n) => io.observe(n));
  } else {
    revealEls.forEach((n) => n.classList.add('in'));
  }

  /* ---------- hero slideshow and progress ---------- */
  const slides = $$('.hero-slide');
  const bars = $$('#heroProgress i');
  let tick = 0;
  function setBar(i) {
    bars.forEach((b, k) => { b.classList.remove('on'); if (k === i) { void b.offsetWidth; b.classList.add('on'); } });
  }
  function step() {
    tick += 1;
    if (tick % 3 === 0 && slides.length > 1) {
      const cur = slides.findIndex((s) => s.classList.contains('is-active'));
      const next = (cur + 1) % slides.length;
      slides[cur].classList.remove('is-active');
      slides[next].classList.add('is-active');
      setBar(next);
    }
  }
  if (reduce) bars.forEach((b) => b.classList.remove('on'));
  else setInterval(() => { if (!document.hidden) step(); }, 2400);

  /* ---------- buy: gallery (large photo, arrows, enlarge, thumbnail row) ---------- */
  const gImgs = $$('#galleryStage > img');
  const thumbs = $('#thumbs');
  const lb = $('#lightbox'), lbImg = $('#lbImg');
  let shot = 0;
  gImgs.forEach((im, i) => {
    const t = el('button', { className: 'thumb', type: 'button' });
    t.append(el('img', { src: im.getAttribute('src').replace('.jpg', '-sm.jpg'), alt: '', loading: 'lazy', draggable: false }));
    t.addEventListener('click', () => go(i));
    thumbs.append(t);
  });
  function showShot() {
    const labels = MZ.list('gallery');
    gImgs.forEach((im, k) => { im.classList.toggle('is-active', k === shot); im.alt = labels[k] || ''; });
    const tb = $$('.thumb', thumbs);
    tb.forEach((t, k) => {
      t.setAttribute('aria-pressed', String(k === shot));
      t.setAttribute('aria-label', labels[k] || '');
    });
    if (tb[shot]) tb[shot].scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
    if (!lb.hidden) { lbImg.src = gImgs[shot].getAttribute('src'); lbImg.alt = labels[shot] || ''; }
  }
  function go(i) {
    shot = (i + gImgs.length) % gImgs.length;
    showShot();
  }
  $('#gPrev').addEventListener('click', () => go(shot - 1));
  $('#gNext').addEventListener('click', () => go(shot + 1));
  $('#lbPrev').addEventListener('click', () => go(shot - 1));
  $('#lbNext').addEventListener('click', () => go(shot + 1));
  function openLightbox() {
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    showShot();
    $('#lbClose').focus();
  }
  function closeLightbox() {
    lb.hidden = true;
    document.body.style.overflow = '';
    $('#gZoom').focus({ preventScroll: true });
  }
  $('#gZoom').addEventListener('click', openLightbox);
  $('#galleryStage').addEventListener('click', (e) => { if (e.target.tagName === 'IMG') openLightbox(); });
  $('#lbClose').addEventListener('click', closeLightbox);
  lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
  addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') go(shot + (rtl ? -1 : 1));
    if (e.key === 'ArrowLeft') go(shot + (rtl ? 1 : -1));
  });
  /* swipe on touch screens */
  let sx = null;
  const stage = $('#galleryStage');
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    sx = null;
    if (Math.abs(dx) < 45) return;
    const rtl = document.documentElement.dir === 'rtl';
    go(shot + ((dx < 0) !== rtl ? 1 : -1));
  }, { passive: true });
  showShot();

  /* ---------- buy: the one product, then checkout ---------- */
  let product = null;
  let priceFailed = false;
  const stepChoose = $('#stepChoose'), orderForm = $('#orderForm'), orderDone = $('#orderDone');

  function renderProduct() {
    $('#total').textContent = product ? MZ.money(product.price) : '—';
    const offer = $('#offer');
    offer.hidden = !(product && product.was);
    if (!offer.hidden) { $('#wasPrice').textContent = MZ.money(product.was); $('#nowPrice').textContent = MZ.money(product.price); }
    $('#toCheckout').disabled = !product;
    if (product && !orderForm.hidden) $('#orderSummary').textContent = summaryText();
  }
  const summaryText = () => `${MZ.t('prod_name')} · ${MZ.money(product.price)} · ${MZ.t('summary_free')}`;
  async function loadProducts() {
    try {
      const r = await fetch(CFG.productsUrl || '/api/products');
      if (!r.ok) throw new Error();
      product = (await r.json()).products[0] || null;
      if (!product) throw new Error();
      renderProduct();
    } catch {
      product = null;
      priceFailed = true;
      renderProduct();
      $('#priceNote').textContent = MZ.t('no_price');
    }
  }
  loadProducts();

  $('#toCheckout').addEventListener('click', () => {
    if (!product) return;
    $('#orderSummary').textContent = summaryText();
    stepChoose.hidden = true; orderForm.hidden = false;
    $('#o-name').focus({ preventScroll: true });
    $('#buy').scrollIntoView({ block: 'start' });
  });
  $('#backToChoose').addEventListener('click', () => { orderForm.hidden = true; stepChoose.hidden = false; });
  $('#newOrder').addEventListener('click', () => { orderDone.hidden = true; stepChoose.hidden = false; orderForm.reset(); });

  async function postJson(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, lang: MZ.lang() }) });
    let data = {};
    try { data = await r.json(); } catch { /* empty */ }
    return { ok: r.ok, status: r.status, data };
  }
  const setStatus = (node, msg, err) => { node.textContent = msg; node.classList.toggle('is-error', !!err); };
  const failText = (status, data) => (status === 429 ? MZ.t('err_many') : MZ.lang() === 'en' && data.error ? data.error : MZ.t('err_generic'));

  orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = $('#orderStatus'), btn = $('#orderSubmit');
    if (!orderForm.checkValidity()) { orderForm.reportValidity(); return; }
    const body = Object.fromEntries(new FormData(orderForm));
    body.product_id = product.id;
    if (WA_MODE) {
      const payEl = $('#o-pay');
      const lines = [
        MZ.t('wa_order').replace('{product}', MZ.t('prod_name')).replace('{total}', MZ.money(product.price)),
        `${MZ.t('wa_name')}: ${body.name}`,
        `${MZ.t('wa_phone')}: ${body.phone}`,
        body.email ? `${MZ.t('wa_email')}: ${body.email}` : '',
        `${MZ.t('wa_address')}: ${body.address}`,
        `${MZ.t('wa_city')}: ${body.city}`,
        `${MZ.t('wa_pay')}: ${payEl.options[payEl.selectedIndex].text}`,
        body.notes ? `${MZ.t('wa_notes')}: ${body.notes}` : '',
      ].filter(Boolean);
      const url = waUrl(lines.join('\n'));
      setStatus(status, '');
      $('#doneText').textContent = MZ.t('done_text_wa');
      $('#doneWhatsapp').href = url;
      orderForm.hidden = true; orderDone.hidden = false; orderDone.focus();
      window.open(url, '_blank', 'noopener');
      return;
    }
    btn.disabled = true; setStatus(status, MZ.t('sending_order'));
    try {
      const { ok, status: code, data } = await postJson('/api/orders', body);
      if (!ok) { setStatus(status, failText(code, data), true); return; }
      setStatus(status, '');
      $('#doneText').textContent = MZ.t('done_text')
        .replace('{ref}', data.ref)
        .replace('{product}', MZ.t('prod_name'))
        .replace('{total}', MZ.money(data.total));
      $('#doneWhatsapp').href = data.whatsappUrl;
      orderForm.hidden = true; orderDone.hidden = false; orderDone.focus();
    } catch {
      setStatus(status, MZ.t('err_net'), true);
    } finally {
      btn.disabled = false;
    }
  });

  $('#enquiryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget, status = $('#enqStatus'), btn = $('button[type="submit"]', f);
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (WA_MODE) {
      const d = Object.fromEntries(new FormData(f));
      const text = [MZ.t('wa_enq'), d.message, `${MZ.t('wa_name')}: ${d.name}`, d.phone ? `${MZ.t('wa_phone')}: ${d.phone}` : '', d.email ? `${MZ.t('wa_email')}: ${d.email}` : ''].filter(Boolean).join('\n');
      setStatus(status, MZ.t('enq_wa'));
      window.open(waUrl(text), '_blank', 'noopener');
      f.reset();
      return;
    }
    btn.disabled = true; setStatus(status, MZ.t('sending'));
    try {
      const { ok, status: code, data } = await postJson('/api/enquiries', Object.fromEntries(new FormData(f)));
      if (!ok) { setStatus(status, failText(code, data), true); return; }
      setStatus(status, MZ.t('enq_ok'));
      f.reset();
    } catch {
      setStatus(status, MZ.t('err_enq_net'), true);
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- language switch: refresh text that scripts own ---------- */
  MZ.onChange(() => {
    showShot();
    renderProduct();
    if (priceFailed) $('#priceNote').textContent = MZ.t('no_price');
    setStatus($('#orderStatus'), '');
    setStatus($('#enqStatus'), '');
  });
})();
