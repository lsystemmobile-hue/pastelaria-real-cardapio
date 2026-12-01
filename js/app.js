const CART_KEY = 'pastelaria-real-preview-v1';
const CUSTOMER_KEY = 'pastelaria-real-customer-v1';

const $ = id => document.getElementById(id);
const ms = (name, cls = '') => `<span class="ms${cls ? ' ' + cls : ''}" aria-hidden="true">${name}</span>`;
const brl = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n / 100);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const categories = [...new Set(PRODUCTS.map(p => p.cat))];
let active = categories[0];
let cart = [];
let customerData = {
  mode: 'Delivery',
  customer: '',
  phone: '',
  street: '',
  number: '',
  district: '',
  reference: '',
  payment: '',
  change: '',
  ordernote: ''
};

try {
  const stored = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  cart = Array.isArray(stored)
    ? stored
        .filter(x => PRODUCTS.some(p => p.id === x.id) && Number.isInteger(x.qty) && x.qty > 0)
        .map(x => ({ id: x.id, qty: x.qty, note: String(x.note || '') }))
    : [];
} catch {}

try {
  const savedCustomer = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}');
  if (savedCustomer && typeof savedCustomer === 'object') {
    customerData = { ...customerData, ...savedCustomer };
  }
} catch {}

const PRODUCT_MAP = new Map(PRODUCTS.map(p => [p.id, p]));
const product = id => PRODUCT_MAP.get(id);
const subtotal = () => cart.reduce((sum, x) => sum + product(x.id).price * x.qty, 0);
const qtyTotal = () => cart.reduce((sum, x) => sum + x.qty, 0);
const qtyOfProduct = id => cart.reduce((sum, x) => (x.id === id ? sum + x.qty : sum), 0);

function saveCustomer() {
  try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customerData)); } catch {}
}

function formatPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length === 12 && digits.startsWith('0')) digits = digits.slice(1);
  digits = digits.slice(0, 11);
  if (digits.length <= 2) return digits ? '(' + digits : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function syncCardEl(card, qty) {
  card.classList.toggle('in-cart', qty > 0);
  let pill = card.querySelector('.qty-pill');
  if (qty > 0) {
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'qty-pill';
      card.querySelector('.photo')?.appendChild(pill);
    }
    const label = `${qty}x`;
    if (pill.textContent !== label) pill.textContent = label;
    pill.setAttribute('aria-label', `${qty} no carrinho`);
  } else if (pill) {
    pill.remove();
  }
}

function syncCardsInCart(changedId = null) {
  if (changedId !== null) {
    const card = $('catalog').querySelector(`[data-product="${changedId}"]`);
    if (card) syncCardEl(card, qtyOfProduct(changedId));
    return;
  }
  const totalsById = new Map();
  for (const x of cart) totalsById.set(x.id, (totalsById.get(x.id) || 0) + x.qty);
  $('catalog').querySelectorAll('[data-product]').forEach(card => {
    const id = +card.dataset.product;
    syncCardEl(card, totalsById.get(id) || 0);
  });
}

function save(pulse = false, changedId = null) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
  updateCart(pulse);
  syncCardsInCart(changedId);
}

function updateCart(pulse = false) {
  const totalQty = qtyTotal();
  const btn = $('openCart');
  $('badge').textContent = totalQty;
  $('cartcount').textContent = totalQty
    ? `${totalQty} ${totalQty === 1 ? 'item' : 'itens'} no carrinho`
    : 'Seu carrinho está vazio';
  $('carttotal').textContent = brl(subtotal());
  btn.classList.toggle('is-empty', totalQty === 0);
  if (pulse) {
    btn.classList.remove('bump');
    void btn.offsetWidth;
    btn.classList.add('bump');
  }
}

function addToCart(id, qty = 1, note = '') {
  const cleanNote = note.trim();
  const same = cart.find(x => x.id === id && x.note === cleanNote);
  if (same) same.qty += qty;
  else cart.push({ id, qty, note: cleanNote });
  save(true, id);
}

const placeholderIcon = p => ms(
  CAT_ICONS[p.cat] || 'restaurant',
  `placeholder-icon${['Salgados', 'Encomendas'].includes(p.cat) ? ' outlined' : ''}`
);

function photo(p) {
  return `<div class="no-photo" aria-hidden="true"><span class="placeholder-disc">${placeholderIcon(p)}</span></div>`;
}

function initNav() {
  $('nav').innerHTML = categories
    .map((c, i) => `<button type="button" data-cat="${i}">${ms(CAT_ICONS[c] || 'restaurant', ['Salgados', 'Encomendas'].includes(c) ? 'sm outlined' : 'sm')}<span>${esc(c)}</span></button>`)
    .join('');
}

function syncNav() {
  $('nav').querySelectorAll('[data-cat]').forEach(btn => {
    btn.classList.toggle('active', categories[+btn.dataset.cat] === active);
  });
}

function render() {
  syncNav();

  const filtered = PRODUCTS.filter(p => p.cat === active);
  $('heading').textContent = active;
  $('count').textContent = `${filtered.length} ${filtered.length === 1 ? 'opção' : 'opções'}`;

  const groups = [...new Set(filtered.map(p => p.group))];
  const totalsById = new Map();
  for (const x of cart) totalsById.set(x.id, (totalsById.get(x.id) || 0) + x.qty);

  $('catalog').innerHTML = groups
    .map(g => {
      const items = filtered
        .filter(p => p.group === g)
        .map(p => {
          const inCartQty = totalsById.get(p.id) || 0;
          return `<article class="product${inCartQty ? ' in-cart' : ''}" role="button" tabindex="0" data-product="${p.id}" aria-label="Ver ${esc(p.name)}, ${brl(p.price)}">
            <div class="photo">
              ${photo(p)}
              ${inCartQty ? `<span class="qty-pill" aria-label="${inCartQty} no carrinho">${inCartQty}x</span>` : ''}
            </div>
            <div class="product-body">
              <h4>${esc(p.name)}</h4>
              ${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}
              <div class="price-row">
                <span class="price">${brl(p.price)}</span>
                <button type="button" class="add" aria-label="Adicionar 1 ${esc(p.name)} ao carrinho" title="Adicionar rapidamente" data-add="${p.id}">${ms('add', 'sm')}</button>
              </div>
            </div>
          </article>`;
        })
        .join('');
      return `<section class="group">${g ? `<h3>${esc(g)}</h3>` : ''}<div class="products">${items}</div></section>`;
    })
    .join('');
}

function resetCatalogScroll(tabBtn) {
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  const nav = $('nav');
  if (!tabBtn || !nav) return;
  const targetLeft = tabBtn.offsetLeft - (nav.clientWidth - tabBtn.offsetWidth) / 2;
  nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
}

$('nav').addEventListener('click', e => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  active = categories[+b.dataset.cat];
  render();
  resetCatalogScroll(b);
});

function openModal(title, html) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop = 0;
}

$('close').onclick = () => $('modal').close();
$('modal').addEventListener('click', e => {
  if (e.target === $('modal')) $('modal').close();
});

let toastTimer;
function toast(text) {
  $('toast').innerHTML = `${ms('check', 'sm')}<span>${esc(text)}</span>`;
  $('toast').classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 1900);
}

function detail(id) {
  const p = product(id);
  let qty = 1;
  openModal(
    'Detalhes do produto',
    `<div class="detailphoto photo">${photo(p)}</div>
    <h3 class="detailname">${esc(p.name)}</h3>
    <p class="muted">${esc(p.cat)}${p.desc ? ' · ' + esc(p.desc) : ''}</p>
    <strong class="price">${brl(p.price)}</strong>
    <div class="form-stack">
      <div class="input-wrap input-wrap-area">
        ${ms('edit_note')}
        <textarea id="itemnote" maxlength="250" placeholder="Observações para este item (opcional) — ex.: sem cebola" aria-label="Observações para este item (opcional)"></textarea>
      </div>
    </div>
    <div class="actions">
      <div class="stepper">
        <button type="button" id="minus" aria-label="Diminuir quantidade">${ms('remove', 'sm')}</button>
        <span id="detailqty">1</span>
        <button type="button" id="plus" aria-label="Aumentar quantidade">${ms('add', 'sm')}</button>
      </div>
      <button type="button" class="primary" id="addconfirm">${ms('add', 'sm')}<span>Adicionar · ${brl(p.price)}</span></button>
    </div>`
  );

  function update() {
    $('detailqty').textContent = qty;
    $('minus').disabled = qty === 1;
    $('addconfirm').innerHTML = `${ms('add', 'sm')}<span>Adicionar · ${brl(qty * p.price)}</span>`;
  }

  $('minus').onclick = () => { qty = Math.max(1, qty - 1); update(); };
  $('plus').onclick = () => { qty++; update(); };
  update();

  $('addconfirm').onclick = () => {
    addToCart(id, qty, $('itemnote').value);
    $('modal').close();
    toast(`${p.name} adicionado ao carrinho`);
  };
}

$('catalog').addEventListener('click', e => {
  const addBtn = e.target.closest('[data-add]');
  if (addBtn) {
    e.stopPropagation();
    const id = +addBtn.dataset.add;
    const p = product(id);
    addToCart(id, 1, '');
    toast(`${p.name} adicionado`);
    return;
  }
  const item = e.target.closest('[data-product]');
  if (item) detail(+item.dataset.product);
});

$('catalog').addEventListener('keydown', e => {
  if (e.target.matches('[data-product]') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    detail(+e.target.dataset.product);
  }
});

function cartView() {
  if (!cart.length) {
    openModal(
      'Meu pedido',
      `<div class="empty">
        ${ms('shopping_bag', 'xl')}
        <h3>Seu carrinho está vazio</h3>
        <p>Escolha seus produtos favoritos no cardápio.</p>
      </div>
      <button type="button" id="backmenu" class="primary">Ver cardápio</button>`
    );
    $('backmenu').onclick = () => $('modal').close();
    return;
  }

  const hasDrink = cart.some(x => product(x.id).cat === 'Bebidas');
  const hasFood = cart.some(x => product(x.id).cat !== 'Bebidas');
  const upsellDrinks = CONFIG.upsellDrinkIds.map(product).filter(Boolean);

  const upsellHtml = hasFood && !hasDrink && upsellDrinks.length
    ? `<div class="upsell">
        <div class="upsell-head">
          <span class="upsell-title">${ms('local_bar', 'sm')} Vai uma bebida gelada?</span>
          <button type="button" class="upsell-link" id="goDrinks">Ver todas</button>
        </div>
        <div class="upsell-chips">
          ${upsellDrinks
            .map(d => `<button type="button" class="upsell-chip" data-quick-drink="${d.id}">${ms('add', 'xs')}<span>${esc(d.name)}</span><strong>${brl(d.price)}</strong></button>`)
            .join('')}
        </div>
      </div>`
    : '';

  openModal(
    'Meu pedido',
    cart
      .map((x, i) => {
        const p = product(x.id);
        const thumb = `<div class="cartimg cartimg-placeholder" aria-hidden="true">${placeholderIcon(p)}</div>`;
        return `<div class="cartline">
          ${thumb}
          <div class="main">
            <h4>${esc(p.name)}</h4>
            <div class="muted">${esc(p.cat)}${x.note ? ' · ' + esc(x.note) : ''}</div>
            <div class="stepper">
              <button type="button" data-change="${i},-1" aria-label="Diminuir">${ms('remove', 'xs')}</button>
              <span>${x.qty}</span>
              <button type="button" data-change="${i},1" aria-label="Aumentar">${ms('add', 'xs')}</button>
            </div>
          </div>
          <div class="cartline-right">
            <strong>${brl(p.price * x.qty)}</strong><br>
            <button type="button" class="remove" data-remove="${i}">${ms('delete', 'xs')} Remover</button>
          </div>
        </div>`;
      })
      .join('') +
    upsellHtml +
    `<div class="totals">
      <div><span>Subtotal</span><strong>${brl(subtotal())}</strong></div>
      <div><span>Frete no delivery</span><span>${brl(CONFIG.deliveryFee)}</span></div>
      <div><span>Pedido mínimo no delivery</span><span>${brl(CONFIG.minimumDeliveryOrder)}</span></div>
    </div>
    <div class="btn-stack">
      <button type="button" class="primary" id="checkout"><span>Continuar pedido</span>${ms('chevron_right', 'sm')}</button>
      <button type="button" class="secondary" id="more">Adicionar mais produtos</button>
    </div>`
  );

  $('modalBody').querySelectorAll('[data-change]').forEach(b => {
    b.onclick = () => {
      const [i, d] = b.dataset.change.split(',').map(Number);
      cart[i].qty += d;
      if (cart[i].qty <= 0) cart.splice(i, 1);
      save();
      cartView();
    };
  });

  $('modalBody').querySelectorAll('[data-remove]').forEach(b => {
    b.onclick = () => {
      cart.splice(+b.dataset.remove, 1);
      save();
      cartView();
    };
  });

  $('modalBody').querySelectorAll('[data-quick-drink]').forEach(b => {
    b.onclick = () => {
      const d = product(+b.dataset.quickDrink);
      addToCart(d.id, 1, '');
      toast(`${d.name} adicionada`);
      cartView();
    };
  });

  const goDrinks = $('goDrinks');
  if (goDrinks) {
    goDrinks.onclick = () => {
      $('modal').close();
      active = 'Bebidas';
      render();
      resetCatalogScroll($('nav').querySelector('.active'));
    };
  }

  $('checkout').onclick = checkout;
  $('more').onclick = () => $('modal').close();
}

$('openCart').onclick = cartView;

function checkout() {
  const isDelivery = customerData.mode !== 'Retirada';
  const payOpts = [
    { label: 'Pix', icon: 'qr_code_2' },
    { label: 'Dinheiro', icon: 'payments' },
    { label: 'Débito', icon: 'credit_card' },
    { label: 'Crédito', icon: 'credit_card' }
  ];
  const selectedPay = payOpts.find(o => o.label === customerData.payment);

  openModal(
    'Finalizar pedido',
    `<form id="orderform">
      <div class="choice" role="radiogroup" aria-label="Modalidade de entrega">
        <label class="choice-card">
          <input type="radio" name="mode" value="Delivery"${isDelivery ? ' checked' : ''}>
          ${ms('delivery_dining', 'sm')}
          <span>Delivery</span>
        </label>
        <label class="choice-card">
          <input type="radio" name="mode" value="Retirada"${!isDelivery ? ' checked' : ''}>
          ${ms('storefront', 'sm')}
          <span>Retirada</span>
        </label>
      </div>

      <div class="form-stack">
        <div class="input-wrap">
          ${ms('person')}
          <input id="customer" required maxlength="100" autocomplete="name"
                 placeholder="Seu nome completo" aria-label="Seu nome completo"
                 value="${esc(customerData.customer)}">
        </div>

        <div class="input-wrap">
          ${ms('call')}
          <input id="phone" required type="tel" inputmode="tel" autocomplete="tel" maxlength="20"
                 placeholder="Telefone / WhatsApp — (15) 99999-9999" aria-label="Telefone ou WhatsApp"
                 value="${esc(customerData.phone)}">
        </div>

        <div id="addressfields" class="form-stack" style="margin-top:0">
          <div class="form-row-addr">
            <div class="input-wrap">
              ${ms('home')}
              <input id="street" required autocomplete="street-address"
                     placeholder="Rua / Avenida" aria-label="Rua ou Avenida"
                     value="${esc(customerData.street)}">
            </div>
            <div class="input-wrap">
              ${ms('tag')}
              <input id="number" required type="text" inputmode="numeric" pattern="[0-9]*" maxlength="15"
                     placeholder="Nº" aria-label="Número da residência"
                     value="${esc(String(customerData.number || '').replace(/\D/g, ''))}">
            </div>
          </div>
          <div class="form-row">
            <div class="input-wrap">
              ${ms('map')}
              <input id="district" required
                     placeholder="Bairro" aria-label="Bairro"
                     value="${esc(customerData.district)}">
            </div>
            <div class="input-wrap">
              ${ms('edit_location_alt')}
              <input id="reference"
                     placeholder="Complemento / ref. (opcional)" aria-label="Complemento ou referência (opcional)"
                     value="${esc(customerData.reference)}">
            </div>
          </div>
        </div>

        <div class="custom-select" id="paySelect">
          <input type="hidden" id="payment" value="${esc(customerData.payment)}">
          <button type="button" class="select-btn${selectedPay ? '' : ' is-placeholder'}" id="payBtn"
                  aria-haspopup="listbox" aria-expanded="false" aria-label="Forma de pagamento">
            ${ms(selectedPay ? selectedPay.icon : 'payments')}
            <span id="payLabel">${selectedPay ? esc(selectedPay.label) : 'Forma de pagamento'}</span>
            ${ms('expand_more', 'select-arrow')}
          </button>
          <div class="select-menu hidden" id="payMenu" role="listbox" aria-label="Opções de pagamento">
            ${payOpts
              .map(opt => `<button type="button" class="select-opt${customerData.payment === opt.label ? ' is-selected' : ''}" role="option" aria-selected="${customerData.payment === opt.label}" data-pay="${opt.label}" data-ico="${opt.icon}">${ms(opt.icon)}<span>${opt.label}</span>${ms('check', 'opt-check')}</button>`)
              .join('')}
          </div>
          <span class="field-error hidden" id="payError">Selecione uma forma de pagamento.</span>
        </div>

        <div class="input-wrap${customerData.payment === 'Dinheiro' ? '' : ' hidden'}" id="changefield">
          ${ms('attach_money')}
          <input id="change" inputmode="decimal"
                 placeholder="Troco para quanto? (opcional — ex.: R$ 50,00)" aria-label="Troco para (opcional)"
                 value="${esc(customerData.change)}">
        </div>

        <div class="input-wrap input-wrap-area">
          ${ms('edit_note')}
          <textarea id="ordernote" maxlength="400"
                    placeholder="Observações gerais do pedido (opcional)" aria-label="Observações gerais do pedido (opcional)">${esc(customerData.ordernote)}</textarea>
        </div>
      </div>

      <div class="totals" id="checkouttotal"></div>

      <div class="btn-stack">
        <button class="primary" id="sendorder" type="submit">${ms('send', 'sm')}<span>Enviar pedido pelo WhatsApp</span></button>
        <button class="secondary" type="button" id="backcart">${ms('arrow_back', 'sm')}<span>Voltar ao carrinho</span></button>
      </div>
    </form>`
  );

  const getMode = () => $('orderform').querySelector('[name=mode]:checked').value;

  function syncCustomer() {
    customerData.mode = getMode();
    customerData.customer = $('customer').value;
    customerData.phone = $('phone').value;
    customerData.street = $('street').value;
    customerData.number = $('number').value;
    customerData.district = $('district').value;
    customerData.reference = $('reference').value;
    customerData.payment = $('payment').value;
    customerData.change = $('change').value;
    customerData.ordernote = $('ordernote').value;
    saveCustomer();
  }

  function refresh() {
    const delivery = getMode() === 'Delivery';
    const currentSubtotal = subtotal();
    const belowDeliveryMinimum = delivery && currentSubtotal < CONFIG.minimumDeliveryOrder;
    $('addressfields').classList.toggle('hidden', !delivery);
    $('street').required = delivery;
    $('number').required = delivery;
    $('district').required = delivery;
    $('checkouttotal').innerHTML = `
      <div><span>Subtotal</span><strong>${brl(subtotal())}</strong></div>
      <div><span>Taxa de entrega</span><span>${delivery ? (CONFIG.deliveryFee === null ? 'A confirmar' : brl(CONFIG.deliveryFee)) : 'Grátis (retirada)'}</span></div>
      ${belowDeliveryMinimum ? `<div class="delivery-minimum-note" role="status">Pedido mínimo para delivery: ${brl(CONFIG.minimumDeliveryOrder)}. Adicione mais ${brl(CONFIG.minimumDeliveryOrder - currentSubtotal)} em produtos.</div>` : ''}
      <div class="sum"><span>${delivery && CONFIG.deliveryFee === null ? 'Subtotal do pedido' : 'Total'}</span><strong>${brl(subtotal() + (delivery ? (CONFIG.deliveryFee || 0) : 0))}</strong></div>
    `;
    $('sendorder').disabled = belowDeliveryMinimum;
  }

  $('phone').addEventListener('input', e => {
    e.target.value = formatPhone(e.target.value);
    syncCustomer();
  });

  $('orderform').addEventListener('input', e => {
    if (e.target.id === 'number') e.target.value = e.target.value.replace(/\D/g, '');
    if (e.target.id !== 'phone') syncCustomer();
  });

  $('orderform').querySelectorAll('[name=mode]').forEach(r => {
    r.onchange = () => {
      syncCustomer();
      refresh();
    };
  });

  function togglePayMenu(force) {
    const open = force !== undefined ? force : $('payMenu').classList.contains('hidden');
    $('payMenu').classList.toggle('hidden', !open);
    $('paySelect').classList.toggle('is-open', open);
    $('payBtn').setAttribute('aria-expanded', String(open));
  }

  $('payBtn').onclick = () => togglePayMenu();

  $('payMenu').addEventListener('click', e => {
    const opt = e.target.closest('[data-pay]');
    if (!opt) return;
    const val = opt.dataset.pay;
    const ico = opt.dataset.ico;
    $('payment').value = val;
    $('payLabel').textContent = val;
    $('payBtn').classList.remove('is-placeholder', 'is-invalid');
    $('payError').classList.add('hidden');
    $('payBtn').querySelector('.ms').textContent = ico;
    $('payMenu').querySelectorAll('[data-pay]').forEach(b => {
      const activeOpt = b.dataset.pay === val;
      b.classList.toggle('is-selected', activeOpt);
      b.setAttribute('aria-selected', String(activeOpt));
    });
    $('changefield').classList.toggle('hidden', val !== 'Dinheiro');
    togglePayMenu(false);
    syncCustomer();
  });

  $('orderform').addEventListener('click', e => {
    if (!e.target.closest('#paySelect')) togglePayMenu(false);
  });

  $('orderform').addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('paySelect').classList.contains('is-open')) {
      e.preventDefault();
      e.stopPropagation();
      togglePayMenu(false);
      $('payBtn').focus();
    }
  });

  $('backcart').onclick = () => {
    syncCustomer();
    cartView();
  };

  refresh();

  $('orderform').onsubmit = e => {
    e.preventDefault();
    const delivery = getMode() === 'Delivery';
    if (delivery && subtotal() < CONFIG.minimumDeliveryOrder) {
      toast(`Pedido mínimo para delivery: ${brl(CONFIG.minimumDeliveryOrder)}.`);
      return;
    }
    if (!$('payment').value) {
      $('payBtn').classList.add('is-invalid');
      $('payError').classList.remove('hidden');
      togglePayMenu(true);
      $('payBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    syncCustomer();
    const lines = [
      `*PEDIDO - ${delivery ? 'DELIVERY' : 'RETIRADA'}*`,
      '',
      `*Cliente:* ${$('customer').value.trim()}`,
      `*Telefone:* ${$('phone').value.trim()}`,
      ...(delivery
        ? [
            `*Endereço:* ${$('street').value.trim()}, ${$('number').value.trim()}`,
            `*Bairro:* ${$('district').value.trim()}`,
            ...($('reference').value.trim() ? [`*Referência:* ${$('reference').value.trim()}`] : [])
          ]
        : []),
      `*Pagamento:* ${$('payment').value}`,
      ...($('payment').value === 'Dinheiro' && $('change').value.trim() ? [`*Troco para:* ${$('change').value.trim()}`] : []),
      ...($('ordernote').value.trim() ? [`*Observações:* ${$('ordernote').value.trim()}`] : []),
      '',
      '*Itens do pedido*',
      ...cart.flatMap(x => {
        const p = product(x.id);
        return [
          `- ${x.qty}x ${p.name} - ${brl(p.price * x.qty)}`,
          ...(x.note ? [`  Obs.: ${x.note}`] : [])
        ];
      }),
      '',
      `Subtotal: ${brl(subtotal())}`,
      `Entrega: ${delivery ? (CONFIG.deliveryFee === null ? 'A confirmar' : brl(CONFIG.deliveryFee)) : 'Retirada no balcão'}`,
      `${delivery && CONFIG.deliveryFee === null ? 'Total parcial' : 'Total'}: ${brl(subtotal() + (delivery ? (CONFIG.deliveryFee || 0) : 0))}`
    ];
    const msg = lines.join('\n');
    const waUrl = 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(msg);
    $('modal').close();
    toast('Abrindo WhatsApp com seu pedido...');
    const win = window.open(waUrl, '_blank');
    if (win) win.opener = null;
    else window.location.href = waUrl;
  };
}

function fmtRange(h) {
  const pad = n => String(n).padStart(2, '0') + ':00';
  return `${pad(h.open)}–${pad(h.close)}`;
}

function updateOpenStatus() {
  const now = new Date();
  const todayIdx = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = OPENING_HOURS.find(h => h.day === todayIdx);
  const badge = $('openStatus');
  const text = $('openStatusText');
  if (!badge || !text || !today) return;
  const isOpen = mins >= today.open * 60 && mins < today.close * 60;
  badge.classList.toggle('is-open', isOpen);
  badge.classList.toggle('is-closed', !isOpen);
  if (isOpen) {
    text.textContent = `Aberto agora · Hoje ${fmtRange(today)}`;
  } else if (mins < today.open * 60) {
    text.textContent = `Fechado · Abre hoje às ${String(today.open).padStart(2, '0')}:00`;
  } else {
    const tomorrow = OPENING_HOURS.find(h => h.day === (todayIdx + 1) % 7);
    text.textContent = `Fechado · Abre amanhã às ${String(tomorrow.open).padStart(2, '0')}:00`;
  }
}

$('info').onclick = () => {
  const todayIdx = new Date().getDay();
  const groupedHours = [];
  OPENING_HOURS.forEach(h => {
    const lastGroup = groupedHours[groupedHours.length - 1];
    if (lastGroup && lastGroup.open === h.open && lastGroup.close === h.close) {
      lastGroup.days.push(h);
    } else {
      groupedHours.push({ open: h.open, close: h.close, days: [h] });
    }
  });
  const hoursRows = groupedHours.map(group => {
    const firstDay = group.days[0].label.replace(/-feira$/, '');
    const lastDay = group.days[group.days.length - 1].label.replace(/-feira$/, '').toLowerCase();
    const label = group.days.length > 1 ? `${firstDay} a ${lastDay}` : group.days[0].label;
    const isToday = group.days.some(h => h.day === todayIdx);
    return `<div class="hours-row${isToday ? ' is-today' : ''}"><span>${esc(label)}</span><span>${fmtRange(group)}</span></div>`;
  }).join('');
  openModal(
    'Sobre a Pastelaria Real',
    `<div class="info-list">
      <div class="info-item">
        <div class="info-ico">${ms('location_on', 'sm')}</div>
        <div><strong>Endereço</strong><span>${esc(CONFIG.storeAddress)}</span></div>
      </div>
      <div class="info-item">
        <div class="info-ico">${ms('delivery_dining', 'sm')}</div>
        <div><strong>Atendimento</strong><span>Delivery e retirada no balcão</span></div>
      </div>
      <div class="info-item">
        <div class="info-ico">${ms('call', 'sm')}</div>
        <div><strong>WhatsApp</strong><span>(15) 99604-9918<br>(15) 99830-6852</span></div>
      </div>
      <div class="info-item">
        <div class="info-ico">${ms('payments', 'sm')}</div>
        <div><strong>Pagamento</strong><span>Pix, dinheiro, débito e crédito (planejado)</span></div>
      </div>
      <div class="info-item">
        <div class="info-ico">${ms('schedule', 'sm')}</div>
        <div class="info-item-wide"><strong>Horário de funcionamento</strong><div class="hours-list">${hoursRows}</div></div>
      </div>
    </div>`
  );
};

updateOpenStatus();
setInterval(updateOpenStatus, 60000);
initNav();
render();
updateCart();
