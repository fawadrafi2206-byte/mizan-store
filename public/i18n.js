/* Arabic (default) and English. The page markup holds the Arabic text; this file holds the English
   and swaps text in place. Everything here is static text written by us, never visitor input. */
(() => {
  'use strict';
  const KEY = 'mz-lang';

  /* English for elements marked data-i="key" (Arabic is whatever the HTML already contains). */
  const EN = {
    nav_who: 'Who is Mizan', nav_why: 'Why Mizan', nav_shop: 'Shop', nav_contact: 'Contact',
    cta_order: 'Order now', menu_open: 'Menu', menu_close: 'Close',

    hero_eyebrow: 'Now in Bahrain &amp; the GCC',
    hero_title:
      '<span class="line" style="--i:0"><span>Premium <em>foldable</em> pilates reformer</span></span><span class="line" style="--i:1"><span>for your home</span></span>',
    hero_btn: 'Shop the foldable reformer',
    offer_badge: 'Early Bird Sale · Pre-Order',
    offer_gift: 'Plus a FREE Pilates ring worth 25 BHD',
    offer_note: 'Limited time pre-order offer, for the first 10 customers only.',

    who_eyebrow: '01 — Who is Mizan',
    who_title: 'Who is Mizan?',
    who_lead: 'From the heart of Bahrain to the GCC.',
    who_p1: 'We bring movement and balance into your home and space, redefining fitness one piece of equipment at a time.',
    who_p2: 'Quality, craftsmanship, and care.<br>Reintroducing movement to the Gulf.',
    who_p3: 'Mizan…your balance starts here.',

    why_eyebrow: '04 — Why Mizan',
    why_title: 'Why Mizan?',
    why1_t: 'Designed for your space.',
    why1_p: 'Thoughtfully designed to bring movement into your home, without compromising the space around you.',
    why2_t: 'Movement, made personal.',
    why2_p: 'A natural part of your daily rhythm. Designed to fit the way you live.',
    why3_t: 'Refined in every detail.',
    why3_p: 'Considered materials. Precise details. A balance of form and function.',

    shop_eyebrow: '02 — The foldable reformer',
    shop_title: 'Premium <em>foldable</em> pilates reformer',
    prod_name: 'Foldable Reformer',
    btn_order: 'Order now',
    colour_label: 'Colour', colour_val: 'Natural wood · chocolate leather',
    feat_title: 'Highlights',

    back: 'Back',
    f_name: 'Full name', f_phone: 'Phone / WhatsApp', f_email: 'Email', f_optional: '(optional)',
    f_address: 'Delivery address', f_city: 'City / area', f_pay: 'Payment', f_notes: 'Notes', f_optional2: '(optional)',
    pay_wa: 'Confirm by WhatsApp first', pay_bank: 'Bank transfer', pay_cod: 'Pay on delivery',
    btn_place: 'Place order',
    order_fine: 'No payment is taken on this page. We confirm your order, delivery date and payment with you directly.',
    done_title: 'thank you.', done_wa: 'Confirm on WhatsApp', done_again: 'Place another order',

    spec_eyebrow: '03 — Details',
    hl_1: 'Studio grade',
    hl_2: 'High quality',
    hl_3: 'Foldable design',
    hl_4: 'Fits your home\'s interiors',
    hl_5: 'Unlimited access to Pilates',
    pt_1: '<b>FREE</b> Pilates ring',
    pt_2: '<b>FREE</b> delivery',
    pt_3: '<b>FREE</b> setup',
    pt_4: '1-year springs warranty',
    pt_5: '14-day returns',
    pt_6: 'Frame: solid wood, hand-finished',
    pt_7: 'Resistance: 6 springs · up to 63 tension combinations',
    pt_8: 'Storage: folds upright, on wheels',
    box_k: 'In the box',
    box_v: 'Foldable reformer · six springs · two loop straps (two sizes) · two shoulder pads · one box · one jumpboard · care kit · tools and manual',

    contact_eyebrow: 'Contact',
    contact_title: 'questions<br>before you commit? <em>ask us.</em>',
    wa_btn: 'WhatsApp +973 3720 1010',
    e_name: 'Your name', e_phone: 'Phone', e_email: 'Email', e_msg: 'Message', e_send: 'Send message',
    meta_1: '© 2026 Mizan Pilates',
  };

  /* Attributes (alt, aria-label, placeholder): [arabic, english]. */
  const ATTR = {
    logo_label: ['ميزان من تارانتولا', 'Mizan by Tarantula'],
    nav_main: ['القائمة الرئيسية', 'Main'],
    nav_mobile: ['القائمة', 'Mobile'],
    hero_label: ['ميزان', 'Mizan foldable reformer'],
    hero_alt: ['ريفورمر ميزان في صالة مضيئة', 'The Mizan reformer set up in a bright living room with cream sofas'],
    hero_title_aria: ['ريفورمر بيلاتس فاخر قابل للطي لبيتك', 'Premium foldable pilates reformer for your home'],
    who_alt: ['مساند الكتف الجلدية من الأعلى', 'Top-down view of the leather shoulder rests and headrest'],
    why1_alt: ['الريفورمر مطوي وواقف في صالة بين كنبتين', 'The folded reformer standing upright in a living room between two sofas'],
    why2_alt: ['قدم على ذراع القدمين أثناء التمرين', 'A foot on the footbar during a workout'],
    why3_alt: ['منظر منخفض على السكة ومساند الكتف', 'Low view along the rails towards the shoulder rests'],
    gallery_group: ['صور المنتج', 'Product photos'],
    g_prev: ['الصورة السابقة', 'Previous photo'],
    g_next: ['الصورة التالية', 'Next photo'],
    g_zoom: ['تكبير الصورة', 'Enlarge photo'],
    lb_close: ['إغلاق', 'Close'],
    ph_address: ['المبنى، الطريق، المجمّع', 'Building, road, block'],
  };

  /* Strings used by scripts: [arabic, english]. */
  const JS = {
    gallery: [
      ['المجموعة كاملة', 'The full set'],
      ['مطويّ في الصالة', 'Folded in the room'],
      ['مطويّ مع النوابض', 'Folded, springs stored'],
      ['مطويّ من الأسفل', 'Folded, from below'],
      ['مساند الكتف', 'Shoulder rests'],
      ['ضبط ذراع القدمين', 'Footbar adjustment'],
      ['الأحزمة ومساند الكتف', 'Straps and shoulder rests'],
      ['تغيير النابض', 'Changing a spring'],
      ['ذراع القدمين', 'Footbar'],
      ['أثناء الاستخدام', 'In use'],
      ['من الأعلى', 'From above'],
    ],
    summary_free: ['توصيل وتركيب مجاني', 'FREE delivery and setup'],
    sending_order: ['جاري إرسال الطلب…', 'Sending your order…'],
    sending: ['جاري الإرسال…', 'Sending…'],
    err_generic: ['حدث خطأ. حاول مرة أخرى.', 'Something went wrong. Please try again.'],
    err_many: ['طلبات كثيرة. حاول لاحقاً.', 'Too many requests. Please try later.'],
    err_net: ['تعذّر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.', 'We could not reach the server. Please check your connection and try again.'],
    err_enq_net: ['تعذّر الإرسال. حاول مرة أخرى أو راسلنا على واتساب.', 'We could not send that. Please try again, or WhatsApp us.'],
    wa_order: ['مرحباً ميزان، أودّ طلب {product} ({total}) بعرض الحجز المبكر مع حلقة بيلاتس المجانية.', 'Hello Mizan, I would like to order the {product} ({total}) with the early bird offer and the FREE Pilates ring.'],
    wa_enq: ['مرحباً ميزان،', 'Hello Mizan,'],
    wa_name: ['الاسم', 'Name'], wa_phone: ['الجوال', 'Phone'], wa_email: ['البريد', 'Email'],
    wa_address: ['العنوان', 'Address'], wa_city: ['المدينة', 'City'], wa_pay: ['الدفع', 'Payment'], wa_notes: ['ملاحظات', 'Notes'],
    done_text_wa: [
      'بقيت خطوة واحدة: اضغط الزر لإرسال طلبك إلينا على واتساب. سنؤكد معك التوصيل والدفع هناك.',
      'One step left: press the button to send your order to us on WhatsApp. We will confirm delivery and payment there.',
    ],
    enq_wa: ['فتحنا واتساب برسالتك. اضغط إرسال هناك.', 'WhatsApp opened with your message. Press send there.'],
    enq_ok: ['شكراً لك. سنرد عليك في أقرب وقت.', 'Thank you. We will reply as soon as we can.'],
    no_price: [
      'السعر غير متاح حالياً. تواصل معنا عبر واتساب على +973 3720 1010 للطلب.',
      'The price is unavailable right now. Please WhatsApp us on +973 3720 1010 to order.',
    ],
    done_text: [
      'استلمنا طلبك {ref}: {product} ({total}). سنتواصل معك عبر واتساب أو الهاتف لتأكيد التوصيل والدفع.',
      'Your order {ref} for the {product} ({total}) has been received. We will contact you on WhatsApp or by phone to confirm delivery and payment.',
    ],
    prod_name: ['ريفورمر قابل للطي', 'Foldable Reformer'],
    title: ['ميزان — ريفورمر بيلاتس فاخر قابل للطي', 'Mizan — Premium Foldable Pilates Reformer'],
    desc: [
      'ريفورمر بيلاتس فاخر قابل للطي، من الخشب الطبيعي والجلد البني، مصمّم لبيتك. توصيل وتركيب مجاني في البحرين.',
      'A premium foldable Pilates reformer in natural wood and chocolate leather, made for your home. FREE delivery and setup in Bahrain.',
    ],
    ogdesc: [
      'الآن في البحرين والخليج. توصيل وتركيب مجاني وحلقة بيلاتس هدية.',
      'Now in Bahrain & the GCC. FREE delivery, FREE setup and a FREE Pilates ring.',
    ],
  };

  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const listeners = [];
  let lang = 'ar';
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'ar') lang = saved;
  } catch { /* storage blocked: stay Arabic */ }

  const idx = () => (lang === 'en' ? 1 : 0);
  const t = (key) => {
    const v = JS[key];
    return Array.isArray(v) && typeof v[0] === 'string' ? v[idx()] : '';
  };

  /* Remember the Arabic text that ships in the markup. */
  $$('[data-i]').forEach((el) => { el.dataset.ar = el.innerHTML; });
  $$('[data-ia]').forEach((el) => {
    el._ia = el.dataset.ia.split(';').map((p) => p.split('='));
  });

  function apply(next, persist) {
    lang = next === 'en' ? 'en' : 'ar';
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i]').forEach((el) => {
      const k = el.dataset.i;
      el.innerHTML = lang === 'en' && EN[k] !== undefined ? EN[k] : el.dataset.ar;
    });
    $$('[data-ia]').forEach((el) => {
      el._ia.forEach(([attr, key]) => {
        const pair = ATTR[key];
        if (pair) el.setAttribute(attr, pair[idx()]);
      });
    });
    $$('[data-lang-toggle]').forEach((b) => {
      b.textContent = lang === 'ar' ? 'English' : 'العربية';
      b.lang = lang === 'ar' ? 'en' : 'ar';
      b.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
    });
    document.title = t('title');
    const d = document.querySelector('meta[name="description"]'); if (d) d.content = t('desc');
    const ot = document.querySelector('meta[property="og:title"]'); if (ot) ot.content = t('title');
    const od = document.querySelector('meta[property="og:description"]'); if (od) od.content = t('ogdesc');
    if (persist) { try { localStorage.setItem(KEY, lang); } catch { /* ignore */ } }
    listeners.forEach((fn) => fn(lang));
  }

  window.MZ = {
    lang: () => lang,
    t,
    list: (key) => (JS[key] || []).map((p) => p[idx()]),
    money: (n) => (lang === 'en' ? `${new Intl.NumberFormat('en-US').format(n)} BHD` : `${new Intl.NumberFormat('en-US').format(n)} د.ب`),
    onChange: (fn) => listeners.push(fn),
    set: (l) => apply(l, true),
  };

  $$('[data-lang-toggle]').forEach((b) => b.addEventListener('click', () => apply(lang === 'ar' ? 'en' : 'ar', true)));
  if (lang === 'en') apply('en', false); // Arabic is already in the markup
  else apply('ar', false);
})();
