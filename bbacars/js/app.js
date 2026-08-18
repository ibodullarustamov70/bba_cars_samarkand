/**
 * BBA CARS Samarqand — Main Interactive Application Logic
 */

let currentLang = localStorage.getItem('bba_cars_lang') || 'uz';
let compareList = JSON.parse(localStorage.getItem('bba_cars_compare') || '[]');
let activeCategoryFilter = 'all';
let activeBrandFilter = 'all';
let activeEngineFilter = 'all';
let currentSort = 'default';
let searchQuery = '';

function t(key) {
  if (!I18N[currentLang]) return key;
  return I18N[currentLang][key] || (I18N['uz'] ? I18N['uz'][key] : key);
}

function fmtPrice(amount) {
  if (amount === null || amount === undefined) return t('ask_manager');
  return '$' + Number(amount).toLocaleString('en-US');
}

function getLocalizedField(car, fieldName) {
  const langKey = `${fieldName}_${currentLang}`;
  if (car[langKey]) return car[langKey];
  if (car[`${fieldName}_uz`]) return car[`${fieldName}_uz`];
  return car[fieldName] || '';
}

// --------------------------------------------------------------------------
// I18N & RENDER ENGINE
// --------------------------------------------------------------------------

function applyTranslations() {
  document.documentElement.lang = currentLang;

  // Text contents
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.innerHTML = t(key);
  });

  // Placeholders
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(key));
  });

  // Update active state in language switchers
  document.querySelectorAll('.lang-switch button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === currentLang);
  });

  // Re-render components with translated contents
  renderPopularCars();
  renderCatalog();
  updateCalculator();
  updateCompareCounter();
  populateCarSelects();
}

function setLanguage(lang) {
  if (!I18N[lang]) return;
  currentLang = lang;
  localStorage.setItem('bba_cars_lang', lang);
  applyTranslations();
}

// --------------------------------------------------------------------------
// CAR CARD GENERATOR
// --------------------------------------------------------------------------

function createCarCardHTML(car) {
  const isCompared = compareList.includes(car.slug);
  const badgeText = getLocalizedField(car, 'badge');
  const engineText = getLocalizedField(car, 'engine');

  return `
    <div class="car-card" data-slug="${car.slug}">
      <div class="car-card-media">
        <div class="car-card-tags">
          <span class="tag-badge emerald">${engineText}</span>
          ${badgeText ? `<span class="tag-badge cyan">${badgeText}</span>` : ''}
        </div>
        <button class="car-compare-btn ${isCompared ? 'active' : ''}" 
                onclick="toggleCompare('${car.slug}')" 
                title="${isCompared ? t('cta_compare_remove') : t('cta_compare_add')}"
                aria-label="Compare">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>
          </svg>
        </button>
        <img src="${car.image}" alt="${car.name}" loading="lazy">
      </div>

      <div class="car-card-body">
        <div class="car-card-header">
          <div>
            <span class="car-card-brand">${car.brand}</span>
            <h3>${car.name}</h3>
          </div>
        </div>

        <div class="car-card-specs">
          <div class="card-spec-item">
            <span>${t('spec_range')}</span>
            <b>${car.range_km} km</b>
          </div>
          <div class="card-spec-item">
            <span>${t('spec_accel')}</span>
            <b>${car.accel}</b>
          </div>
          <div class="card-spec-item">
            <span>${t('spec_seats')}</span>
            <b>${car.seats} ${currentLang === 'ru' ? 'мест' : (currentLang === 'en' ? 'seats' : 'o\'rin')}</b>
          </div>
        </div>

        <div class="car-card-price-row">
          <div>
            <div class="car-price-main">${fmtPrice(car.price)}</div>
          </div>
          <div class="car-price-monthly">
            <span>${t('car_monthly_badge')}</span>
            <b>${fmtPrice(car.monthlyFrom)}/${t('fin_months')}</b>
          </div>
        </div>

        <div class="car-card-actions">
          <button class="btn btn-outline btn-sm" onclick="openCarModal('${car.slug}')">
            ${t('cta_details')}
          </button>
          <button class="btn btn-gold btn-sm" onclick="applyForCar('${car.slug}')">
            ${t('cta_consult')}
          </button>
        </div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// CATALOG & POPULAR RENDERING
// --------------------------------------------------------------------------

function renderPopularCars() {
  const popularGrid = document.getElementById('popularGrid');
  if (!popularGrid) return;
  // Render the most in-demand popular cars
  const featured = CARS.filter(c => c.isPopular);
  popularGrid.innerHTML = (featured.length > 0 ? featured : CARS).map(createCarCardHTML).join('');
}

function renderCatalog() {
  const catalogGrid = document.getElementById('catalogGrid');
  if (!catalogGrid) return;

  let filtered = CARS.filter(car => {
    // Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = car.name.toLowerCase().includes(q);
      const matchBrand = car.brand.toLowerCase().includes(q);
      if (!matchName && !matchBrand) return false;
    }
    // Category / Quick pill filter
    if (activeCategoryFilter !== 'all') {
      if (activeCategoryFilter === 'popular' && !car.isPopular) return false;
      if (activeCategoryFilter === 'ev' && car.engineType !== 'ev') return false;
      if (activeCategoryFilter === 'erev' && car.engineType !== 'erev') return false;
      if (activeCategoryFilter === 'phev' && car.engineType !== 'phev') return false;
      if (activeCategoryFilter === 'suv' && car.category !== 'suv' && car.category !== 'crossover') return false;
      if (activeCategoryFilter === 'sedan' && car.category !== 'sedan') return false;
    }
    // Brand filter
    if (activeBrandFilter !== 'all' && car.brand.toLowerCase() !== activeBrandFilter.toLowerCase()) {
      return false;
    }
    // Engine type filter dropdown
    if (activeEngineFilter !== 'all' && car.engineType !== activeEngineFilter) {
      return false;
    }
    return true;
  });

  // Sort
  if (currentSort === 'price_asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (currentSort === 'price_desc') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (currentSort === 'power_desc') {
    filtered.sort((a, b) => b.power_hp - a.power_hp);
  } else if (currentSort === 'range_desc') {
    filtered.sort((a, b) => b.range_km - a.range_km);
  }

  if (filtered.length === 0) {
    catalogGrid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding: 60px 20px; background:var(--bg-card); border-radius:var(--radius-md); border:1px solid var(--line);">
        <p style="color:var(--text-muted); font-size:16px; margin-bottom:16px;">${t('no_cars_found')}</p>
        <button class="btn btn-outline btn-sm" onclick="resetFilters()">${t('cta_clear_filters')}</button>
      </div>
    `;
    return;
  }

  catalogGrid.innerHTML = filtered.map(createCarCardHTML).join('');
}

function resetFilters() {
  activeCategoryFilter = 'all';
  activeBrandFilter = 'all';
  activeEngineFilter = 'all';
  currentSort = 'default';
  searchQuery = '';
  
  const searchInput = document.getElementById('catalogSearch');
  if (searchInput) searchInput.value = '';
  const brandSelect = document.getElementById('filterBrand');
  if (brandSelect) brandSelect.value = 'all';
  const engineSelect = document.getElementById('filterEngine');
  if (engineSelect) engineSelect.value = 'all';
  const sortSelect = document.getElementById('filterSort');
  if (sortSelect) sortSelect.value = 'default';

  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.filter === 'all');
  });

  renderCatalog();
}

// --------------------------------------------------------------------------
// CAR MODAL / QUICK VIEW
// --------------------------------------------------------------------------

function openCarModal(slug) {
  const car = CARS.find(c => c.slug === slug);
  if (!car) return;

  const modal = document.getElementById('carModal');
  const modalContent = document.getElementById('modalCarDetails');
  if (!modal || !modalContent) return;

  const features = getLocalizedField(car, 'features') || [];
  const engineText = getLocalizedField(car, 'engine');
  const driveText = getLocalizedField(car, 'drive');
  const consumptionText = getLocalizedField(car, 'consumption');
  const chargingText = getLocalizedField(car, 'charging');
  const descText = getLocalizedField(car, 'desc');

  modalContent.innerHTML = `
    <div class="modal-car-grid">
      <div class="modal-car-image">
        <img src="${car.image}" alt="${car.name}">
      </div>
      <div>
        <span class="eyebrow">${car.brand}</span>
        <h2 style="margin: 8px 0 10px; font-size: clamp(24px, 3vw, 34px);">${car.name}</h2>
        <div class="car-price-main" style="margin-bottom: 14px;">${fmtPrice(car.price)}</div>
        <p style="color:var(--text-muted); font-size:14px; line-height:1.6;">${descText}</p>
        
        <div style="margin-top:20px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-gold" onclick="applyForCar('${car.slug}'); closeModal();">
            ${t('cta_consult')}
          </button>
          <button class="btn btn-outline" onclick="selectCarForCalculator('${car.slug}'); closeModal();">
            ${t('cta_calc')}
          </button>
        </div>
      </div>
    </div>

    <div style="margin-top: 32px;">
      <h4 style="font-size:16px; margin-bottom:14px;">${t('modal_specs_title')}</h4>
      <div class="modal-specs-table">
        <div class="modal-spec-row"><span>${t('spec_engine')}</span><b>${engineText}</b></div>
        <div class="modal-spec-row"><span>${t('spec_range')}</span><b>${car.range_km} km</b></div>
        <div class="modal-spec-row"><span>${t('spec_electric_range')}</span><b>${car.electric_range} km</b></div>
        <div class="modal-spec-row"><span>${t('spec_power')}</span><b>${car.power_hp} hp (${car.torque_nm} N·m)</b></div>
        <div class="modal-spec-row"><span>${t('spec_accel')}</span><b>${car.accel}</b></div>
        <div class="modal-spec-row"><span>${t('spec_battery')}</span><b>${car.battery_kwh} kWh</b></div>
        <div class="modal-spec-row"><span>${t('spec_drive')}</span><b>${driveText}</b></div>
        <div class="modal-spec-row"><span>${t('spec_charging')}</span><b>${chargingText}</b></div>
        <div class="modal-spec-row"><span>${t('spec_consumption')}</span><b>${consumptionText}</b></div>
        <div class="modal-spec-row"><span>${t('spec_dimensions')}</span><b>${car.dimensions}</b></div>
      </div>
    </div>

    ${features.length > 0 ? `
      <div style="margin-top: 24px;">
        <h4 style="font-size:16px; margin-bottom:12px;">${t('modal_features_title')}</h4>
        <div class="features-chips">
          ${features.map(f => `<span class="feature-chip">${f}</span>`).join('')}
        </div>
      </div>
    ` : ''}
  `;

  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
  document.body.style.overflow = '';
}

// --------------------------------------------------------------------------
// CAR COMPARISON ENGINE
// --------------------------------------------------------------------------

function toggleCompare(slug) {
  const index = compareList.indexOf(slug);
  if (index > -1) {
    compareList.splice(index, 1);
  } else {
    if (compareList.length >= 3) {
      alert(currentLang === 'uz' ? 'Maksimal 3 ta avtomobil taqqoslanishi mumkin!' : (currentLang === 'ru' ? 'Можно сравнивать не более 3 автомобилей!' : 'Maximum 3 vehicles can be compared!'));
      return;
    }
    compareList.push(slug);
  }
  localStorage.setItem('bba_cars_compare', JSON.stringify(compareList));
  updateCompareCounter();
  renderCatalog();
  renderPopularCars();
  if (document.getElementById('compareModal').classList.contains('open')) {
    renderCompareModal();
  }
}

function updateCompareCounter() {
  const badge = document.getElementById('compareCount');
  if (badge) {
    badge.textContent = compareList.length;
    badge.style.display = compareList.length > 0 ? 'inline-flex' : 'none';
  }
}

function openCompareModal() {
  const modal = document.getElementById('compareModal');
  if (!modal) return;
  renderCompareModal();
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function renderCompareModal() {
  const wrap = document.getElementById('compareModalContent');
  if (!wrap) return;

  if (compareList.length === 0) {
    wrap.innerHTML = `
      <div style="text-align:center; padding: 40px 20px;">
        <p style="color:var(--text-muted); font-size:15px; margin-bottom:20px;">${t('compare_empty')}</p>
        <button class="btn btn-gold btn-sm" onclick="closeModal(); scrollToSection('catalog');">${t('cta_catalog')}</button>
      </div>
    `;
    return;
  }

  const comparedCars = CARS.filter(c => compareList.includes(c.slug));

  let tableHtml = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
      <h3 style="font-size:18px;">${t('compare_title')}</h3>
      <button class="btn btn-outline btn-sm" onclick="clearCompare()">${t('compare_clear_all')}</button>
    </div>
    <div style="overflow-x:auto;">
      <table class="compare-matrix-table">
        <thead>
          <tr>
            <th></th>
            ${comparedCars.map(c => `
              <th>
                <div style="margin-bottom:8px;">
                  <img src="${c.image}" alt="${c.name}" style="height:70px; width:auto; margin:0 auto; object-fit:contain; border-radius:4px;">
                </div>
                <b>${c.name}</b>
                <div style="font-size:11px; color:var(--gold-light); margin-top:4px;">${fmtPrice(c.price)}</div>
                <button class="btn btn-outline btn-sm" style="margin-top:8px; padding:4px 8px; font-size:10px;" onclick="toggleCompare('${c.slug}')">${t('cta_compare_remove')}</button>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${t('spec_engine')}</td>
            ${comparedCars.map(c => `<td>${getLocalizedField(c, 'engine')}</td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_range')}</td>
            ${comparedCars.map(c => `<td><b>${c.range_km} km</b></td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_electric_range')}</td>
            ${comparedCars.map(c => `<td>${c.electric_range} km</td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_power')}</td>
            ${comparedCars.map(c => `<td><b>${c.power_hp} hp</b></td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_accel')}</td>
            ${comparedCars.map(c => `<td><b>${c.accel}</b></td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_battery')}</td>
            ${comparedCars.map(c => `<td>${c.battery_kwh} kWh</td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_seats')}</td>
            ${comparedCars.map(c => `<td>${c.seats}</td>`).join('')}
          </tr>
          <tr>
            <td>${t('spec_drive')}</td>
            ${comparedCars.map(c => `<td>${getLocalizedField(c, 'drive')}</td>`).join('')}
          </tr>
          <tr>
            <td>${t('car_monthly_badge')}</td>
            ${comparedCars.map(c => `<td><b style="color:var(--gold-light)">${fmtPrice(c.monthlyFrom)}/${t('fin_months')}</b></td>`).join('')}
          </tr>
          <tr>
            <td></td>
            ${comparedCars.map(c => `
              <td>
                <button class="btn btn-gold btn-sm" style="width:100%;" onclick="applyForCar('${c.slug}'); closeModal();">
                  ${t('cta_consult')}
                </button>
              </td>
            `).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;

  wrap.innerHTML = tableHtml;
}

function clearCompare() {
  compareList = [];
  localStorage.setItem('bba_cars_compare', JSON.stringify([]));
  updateCompareCounter();
  renderCompareModal();
  renderCatalog();
  renderPopularCars();
}

// --------------------------------------------------------------------------
// INSTALLMENT CALCULATOR
// --------------------------------------------------------------------------

let calcCarPrice = 32000;
let calcDownPct = 30;
let calcTermMonths = 12;

function populateCarSelects() {
  const calcSelect = document.getElementById('calcCarSelect');
  const leadSelect = document.getElementById('leadCarSelect');

  const optionsHtml = CARS.map(c => `<option value="${c.slug}">${c.name} — ${fmtPrice(c.price)}</option>`).join('');

  if (calcSelect) {
    calcSelect.innerHTML = `<option value="custom">${t('fin_custom_car')}</option>` + optionsHtml;
  }
  if (leadSelect) {
    leadSelect.innerHTML = `<option value="general">${currentLang==='uz' ? 'Umumiy konsultatsiya' : (currentLang==='ru' ? 'Общая консультация' : 'General Advisory')}</option>` + optionsHtml;
  }
}

function selectCarForCalculator(slug) {
  const car = CARS.find(c => c.slug === slug);
  if (!car) return;

  const calcSelect = document.getElementById('calcCarSelect');
  if (calcSelect) calcSelect.value = slug;

  const priceInput = document.getElementById('calcPriceInput');
  if (priceInput) priceInput.value = car.price;

  calcCarPrice = car.price;
  updateCalculator();
  scrollToSection('financing');
}

function updateCalculator() {
  const priceInput = document.getElementById('calcPriceInput');
  const downSlider = document.getElementById('calcDownSlider');
  const downPctOut = document.getElementById('calcDownPctOut');
  const priceOut = document.getElementById('calcPriceOut');

  if (priceInput) calcCarPrice = Math.max(5000, Number(priceInput.value) || 0);
  if (downSlider) calcDownPct = Number(downSlider.value) || 30;

  if (downPctOut) downPctOut.textContent = `${calcDownPct}%`;
  if (priceOut) priceOut.textContent = fmtPrice(calcCarPrice);

  const downAmount = Math.round((calcCarPrice * calcDownPct) / 100);
  const remaining = calcCarPrice - downAmount;
  const monthly = calcTermMonths > 0 ? Math.round(remaining / calcTermMonths) : 0;

  const resDown = document.getElementById('resDownAmount');
  const resRemain = document.getElementById('resRemainAmount');
  const resMonthly = document.getElementById('resMonthlyPayment');
  const resTerm = document.getElementById('resTermMonths');

  if (resDown) resDown.textContent = fmtPrice(downAmount);
  if (resRemain) resRemain.textContent = fmtPrice(remaining);
  if (resMonthly) resMonthly.textContent = fmtPrice(monthly);
  if (resTerm) resTerm.textContent = `${calcTermMonths} ${t('fin_months')}`;
}

// --------------------------------------------------------------------------
// LEAD CAPTURE, GOOGLE SHEETS & TELEGRAM DISPATCH
// --------------------------------------------------------------------------

// ⚠️ ЗАМЕНИТЕ эту ссылку на вашу после деплоя Google Apps Script
const GOOGLE_SHEETS_URL = 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';

function sendToGoogleSheets(data) {
  if (!GOOGLE_SHEETS_URL || GOOGLE_SHEETS_URL.includes('PASTE_YOUR')) {
    console.warn('BBA CARS: Google Sheets URL не настроен. Пропуск отправки данных.');
    return;
  }

  fetch(GOOGLE_SHEETS_URL, {
    method: 'POST',
    mode: 'no-cors',  // Apps Script требует no-cors режим
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  .then(() => {
    console.log('BBA CARS: Данные успешно отправлены в Google Sheets ✅');
  })
  .catch(err => {
    console.error('BBA CARS: Ошибка отправки в Google Sheets:', err);
  });
}

function applyForCar(slug) {
  const leadSelect = document.getElementById('leadCarSelect');
  if (leadSelect) leadSelect.value = slug;
  scrollToSection('lead');
}

function submitLeadForm(event) {
  event.preventDefault();

  const name = document.getElementById('leadName').value.trim();
  const phone = document.getElementById('leadPhone').value.trim();
  const carSlug = document.getElementById('leadCarSelect').value;
  const paymentType = document.querySelector('input[name="leadPayment"]:checked')?.value || 'installment';
  const contactMethod = document.querySelector('input[name="leadMethod"]:checked')?.value || 'phone';

  if (!name || !phone) return;

  const car = CARS.find(c => c.slug === carSlug);
  const carName = car ? car.name : (currentLang==='uz'?'Umumiy konsultatsiya':'Консультация');

  // Отправка данных в Google Sheets
  sendToGoogleSheets({
    name: name,
    phone: phone,
    car: carName,
    paymentType: paymentType === 'installment'
      ? 'Muddatli to\'lov (Rassrochka)'
      : 'Naqd / To\'liq to\'lov',
    contactMethod: contactMethod === 'telegram'
      ? 'Telegram'
      : (contactMethod === 'whatsapp' ? 'WhatsApp' : 'Telefon qo\'ng\'irog\'i')
  });

  // Format message for Telegram direct opening if preferred
  const telegramText = encodeURIComponent(
    `Assalomu alaykum BBA CARS!\n` +
    `Mening ismim: ${name}\n` +
    `Telefon: ${phone}\n` +
    `Qiziqtirgan avtomobil: ${carName}\n` +
    `To'lov shakli: ${paymentType === 'installment' ? 'Muddatli to\'lov (Rassrochka)' : 'Naqd/To\'liq to\'lov'}`
  );

  // Show Success UI
  const formEl = document.getElementById('leadForm');
  const successEl = document.getElementById('leadSuccess');
  if (formEl && successEl) {
    formEl.style.display = 'none';
    successEl.classList.add('show');
  }

  // If user selected Telegram or WhatsApp, provide direct link
  if (contactMethod === 'telegram') {
    window.open(`https://t.me/bba_cars_samarqand?text=${telegramText}`, '_blank');
  }
}

// --------------------------------------------------------------------------
// SCROLL & UI HELPERS
// --------------------------------------------------------------------------

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const offset = 80;
  const top = el.getBoundingClientRect().top + window.pageYOffset - offset;
  window.scrollTo({ top, behavior: 'smooth' });
}

// --------------------------------------------------------------------------
// INITIALIZATION
// --------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  // Chargebar scroll progress & Header backdrop
  const header = document.getElementById('siteHeader');
  const chargebar = document.getElementById('chargebar');

  window.addEventListener('scroll', () => {
    if (header) {
      header.classList.toggle('scrolled', window.scrollY > 40);
    }
    if (chargebar) {
      const scrollTotal = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollTotal > 0 ? Math.min(100, (window.scrollY / scrollTotal) * 100) : 0;
      chargebar.style.width = progress + '%';
    }
  }, { passive: true });

  // Mobile Menu
  const mobileMenu = document.getElementById('mobileMenu');
  const hamburger = document.getElementById('hamburgerBtn');
  const closeMenu = document.getElementById('closeMenuBtn');

  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => mobileMenu.classList.add('open'));
  }
  if (closeMenu && mobileMenu) {
    closeMenu.addEventListener('click', () => mobileMenu.classList.remove('open'));
  }
  document.querySelectorAll('#mobileMenu a').forEach(a => {
    a.addEventListener('click', () => {
      if (mobileMenu) mobileMenu.classList.remove('open');
    });
  });

  // Language Switcher buttons
  document.querySelectorAll('.lang-switch button').forEach(btn => {
    btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
  });

  // Hero Quick Filters
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeCategoryFilter = pill.dataset.filter;
      renderCatalog();
      scrollToSection('catalog');
    });
  });

  // Catalog search input
  const catalogSearch = document.getElementById('catalogSearch');
  if (catalogSearch) {
    catalogSearch.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderCatalog();
    });
  }

  // Catalog Brand filter
  const filterBrand = document.getElementById('filterBrand');
  if (filterBrand) {
    filterBrand.addEventListener('change', (e) => {
      activeBrandFilter = e.target.value;
      renderCatalog();
    });
  }

  // Catalog Engine filter
  const filterEngine = document.getElementById('filterEngine');
  if (filterEngine) {
    filterEngine.addEventListener('change', (e) => {
      activeEngineFilter = e.target.value;
      renderCatalog();
    });
  }

  // Catalog Sort filter
  const filterSort = document.getElementById('filterSort');
  if (filterSort) {
    filterSort.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderCatalog();
    });
  }

  // Calculator inputs
  const calcSelect = document.getElementById('calcCarSelect');
  if (calcSelect) {
    calcSelect.addEventListener('change', (e) => {
      const slug = e.target.value;
      if (slug !== 'custom') {
        const car = CARS.find(c => c.slug === slug);
        if (car) {
          const priceInput = document.getElementById('calcPriceInput');
          if (priceInput) priceInput.value = car.price;
        }
      }
      updateCalculator();
    });
  }

  const calcPriceInput = document.getElementById('calcPriceInput');
  if (calcPriceInput) {
    calcPriceInput.addEventListener('input', updateCalculator);
  }

  const calcDownSlider = document.getElementById('calcDownSlider');
  if (calcDownSlider) {
    calcDownSlider.addEventListener('input', updateCalculator);
  }

  // Term options
  document.querySelectorAll('.term-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.term-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      calcTermMonths = Number(btn.dataset.term) || 12;
      updateCalculator();
    });
  });

  // Modal backdrop click close
  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  });

  // Lead Form submit
  const leadForm = document.getElementById('leadForm');
  if (leadForm) {
    leadForm.addEventListener('submit', submitLeadForm);
  }

  // Phone input formatting mask
  const phoneInput = document.getElementById('leadPhone');
  if (phoneInput) {
    phoneInput.addEventListener('focus', () => {
      if (!phoneInput.value) phoneInput.value = '+998 ';
    });
  }

  // Initialize
  applyTranslations();

  // Scroll Reveal Observer
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
});
