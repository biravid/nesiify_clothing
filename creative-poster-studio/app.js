/* ==========================================================================
   NESIIFY CREATIVE POSTER STUDIO — MODULAR APPLICATION
   Read-only data source: ../data/products.json
   ========================================================================== */

const PRODUCTS_URL = '../data/products.json';
const LOGO_SRC = '../assets/logo/nesiify_logo.png';

const state = {
  products: [],
  selectedProduct: null,
  selectedImageIndex: 0,
  imageMode: 'original', // 'original' | 'cutout'
  cutoutCache: {}, // key: `${productId}::${imgPath}` -> objectUrl
  cutoutMetaCache: {}, // key: `${productId}::${imgPath}` -> { transparentPercent, borderTransparentPercent, method }
  format: 'post', // 'post' | 'story' | 'carousel'
  activeIndex: 0, // 0..3 (variation or carousel slide)
  themePrompt:
    'Playful summer collection campaign with colourful stickers, fun typography and a cheerful background.',
  ad: {
    mainHeadline: '',
    subHeadline: '',
    productName: '',
    price: '',
    offer: '',
    ageGroup: '2–12 Years',
    cta: 'Order Now on WhatsApp',
    instagram: '@nesiify_clothing',
    whatsapp: '7200728383'
  },
  imgScale: 100,
  imgOffsetX: 0,
  imgOffsetY: 0,
  bgColor: '#FAF6EB',
  stickersEnabled: true,
  activeStickers: new Set(['stars', 'sun', 'heart', 'cloud', 'shapes'])
};

// DOM References
const dom = {
  productSelect: document.getElementById('productSelect'),
  productCountBadge: document.getElementById('productCountBadge'),
  selectedProductThumb: document.getElementById('selectedProductThumb'),
  selectedProductSku: document.getElementById('selectedProductSku'),
  selectedProductCategory: document.getElementById('selectedProductCategory'),
  selectedProductName: document.getElementById('selectedProductName'),
  selectedProductPrice: document.getElementById('selectedProductPrice'),
  photoThumbList: document.getElementById('photoThumbList'),
  removeBgBtn: document.getElementById('removeBgBtn'),
  bgRemovalStatus: document.getElementById('bgRemovalStatus'),
  useOriginalBtn: document.getElementById('useOriginalBtn'),
  useCutoutBtn: document.getElementById('useCutoutBtn'),
  cutoutActiveBadge: document.getElementById('cutoutActiveBadge'),
  cutoutPreviewStrip: document.getElementById('cutoutPreviewStrip'),
  cutoutPreviewImg: document.getElementById('cutoutPreviewImg'),
  cutoutAlphaMeta: document.getElementById('cutoutAlphaMeta'),
  previewImageModeBadge: document.getElementById('previewImageModeBadge'),
  themePrompt: document.getElementById('themePrompt'),
  generateVariationsBtn: document.getElementById('generateVariationsBtn'),
  adMainHeadline: document.getElementById('adMainHeadline'),
  adSubHeadline: document.getElementById('adSubHeadline'),
  adProductName: document.getElementById('adProductName'),
  adPrice: document.getElementById('adPrice'),
  adOffer: document.getElementById('adOffer'),
  adAgeGroup: document.getElementById('adAgeGroup'),
  adCta: document.getElementById('adCta'),
  adInstagram: document.getElementById('adInstagram'),
  adWhatsapp: document.getElementById('adWhatsapp'),
  imgScaleRange: document.getElementById('imgScaleRange'),
  imgScaleVal: document.getElementById('imgScaleVal'),
  imgOffsetXRange: document.getElementById('imgOffsetXRange'),
  imgOffsetXVal: document.getElementById('imgOffsetXVal'),
  imgOffsetYRange: document.getElementById('imgOffsetYRange'),
  imgOffsetYVal: document.getElementById('imgOffsetYVal'),
  customBgColor: document.getElementById('customBgColor'),
  bgSwatches: document.getElementById('bgSwatches'),
  stickersMasterToggle: document.getElementById('stickersMasterToggle'),
  stickerCheckboxes: document.getElementById('stickerCheckboxes'),
  variationsSectionTitle: document.getElementById('variationsSectionTitle'),
  activeDimensionsBadge: document.getElementById('activeDimensionsBadge'),
  variationsGrid: document.getElementById('variationsGrid'),
  previewTitle: document.getElementById('previewTitle'),
  mainPreviewHost: document.getElementById('mainPreviewHost'),
  downloadActiveBtn: document.getElementById('downloadActiveBtn'),
  downloadBatchBtn: document.getElementById('downloadBatchBtn'),
  previewDownloadBtn: document.getElementById('previewDownloadBtn'),
  resetAdjustmentsBtn: document.getElementById('resetAdjustmentsBtn'),
  exportStage: document.getElementById('exportStage')
};

// Utilities
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCurrentOriginalPath() {
  const p = state.selectedProduct;
  if (!p || !Array.isArray(p.images) || !p.images.length) return '../assets/logo/nesiify_logo.png';
  const rel = p.images[state.selectedImageIndex] || p.images[0];
  return `../${rel}`;
}

function getCutoutKey() {
  const p = state.selectedProduct;
  if (!p) return '';
  return `${p.id}::${getCurrentOriginalPath()}`;
}

function getActiveProductImageSrc() {
  const key = getCutoutKey();
  if (state.imageMode === 'cutout' && state.cutoutCache[key]) {
    return state.cutoutCache[key];
  }
  return getCurrentOriginalPath();
}

function computeOfferFromProduct(product) {
  if (!product) return '';
  if (product.originalPrice && product.originalPrice > product.price) {
    const pct = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
    return `MRP ₹${product.originalPrice} • Save ${pct}%`;
  }
  return '';
}

function deriveThemeMood(prompt) {
  const lower = (prompt || '').toLowerCase();
  if (lower.includes('editorial') || lower.includes('luxury') || lower.includes('minimal')) {
    return {
      kicker: 'LOOKBOOK EDITION',
      defaultHeadline: 'Effortless Everyday Style',
      defaultSub: 'Crafted for comfort, movement & timeless kids fashion.',
      accent: '#616438'
    };
  }
  if (lower.includes('cozy') || lower.includes('pyjama') || lower.includes('bedtime') || lower.includes('pastel')) {
    return {
      kicker: 'COZY COMFORT EDIT',
      defaultHeadline: 'Soft Dreams & Cozy Play',
      defaultSub: 'Breathable, gentle fabrics made for happy little moments.',
      accent: '#616438'
    };
  }
  if (lower.includes('festive') || lower.includes('party') || lower.includes('bold')) {
    return {
      kicker: 'SPECIAL COLLECTION',
      defaultHeadline: 'Bright Styles for Big Smiles',
      defaultSub: 'Standout prints & all-day comfort for ages 2–12.',
      accent: '#616438'
    };
  }
  return {
    kicker: 'SUMMER KIDS EDIT',
    defaultHeadline: 'Playful Days, Cozy Fits',
    defaultSub: 'Cheerful prints & breathable comfort for ages 2–12.',
    accent: '#616438'
  };
}

// Decorative SVG Stickers & Shapes
function buildDecorLayerMarkup() {
  if (!state.stickersEnabled) return '';
  const items = [];

  if (state.activeStickers.has('stars')) {
    items.push(`
      <svg class="decor-item" style="top:130px; left:48px; width:64px; height:64px; opacity:0.85;" viewBox="0 0 64 64">
        <path d="M32 4l7.5 18.5L59 24.5 44 37.5 48.5 57 32 46.5 15.5 57 20 37.5 5 24.5l19.5-2z" fill="#E8B44C"/>
      </svg>
      <svg class="decor-item" style="bottom:190px; right:54px; width:46px; height:46px; opacity:0.75;" viewBox="0 0 64 64">
        <path d="M32 4l7.5 18.5L59 24.5 44 37.5 48.5 57 32 46.5 15.5 57 20 37.5 5 24.5l19.5-2z" fill="#616438"/>
      </svg>
    `);
  }

  if (state.activeStickers.has('sun')) {
    items.push(`
      <svg class="decor-item" style="top:115px; right:52px; width:84px; height:84px; opacity:0.8;" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="18" fill="#F2C14E"/>
        <g stroke="#F2C14E" stroke-width="4" stroke-linecap="round">
          <line x1="40" y1="6" x2="40" y2="15"/><line x1="40" y1="65" x2="40" y2="74"/>
          <line x1="6" y1="40" x2="15" y2="40"/><line x1="65" y1="40" x2="74" y2="40"/>
          <line x1="16" y1="16" x2="22" y2="22"/><line x1="58" y1="58" x2="64" y2="64"/>
          <line x1="64" y1="16" x2="58" y2="22"/><line x1="22" y1="58" x2="16" y2="64"/>
        </g>
      </svg>
    `);
  }

  if (state.activeStickers.has('heart')) {
    items.push(`
      <svg class="decor-item" style="bottom:210px; left:46px; width:54px; height:54px; opacity:0.8;" viewBox="0 0 64 64">
        <path d="M32 56S8 40 8 22a13 13 0 0 1 24-7 13 13 0 0 1 24 7c0 18-24 34-24 34z" fill="#D97D6A"/>
      </svg>
    `);
  }

  if (state.activeStickers.has('cloud')) {
    items.push(`
      <svg class="decor-item" style="top:210px; left:24px; width:110px; height:64px; opacity:0.65;" viewBox="0 0 120 70">
        <path d="M28 58h66a18 18 0 0 0 3-35.7A24 24 0 0 0 50 18a20 20 0 0 0-22 20 14 14 0 0 0 0 20z" fill="#FFFFFF" stroke="#616438" stroke-width="2.5"/>
      </svg>
    `);
  }

  if (state.activeStickers.has('shapes')) {
    items.push(`
      <svg class="decor-item" style="top:48%; right:24px; width:48px; height:48px; opacity:0.55;" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="18" fill="none" stroke="#616438" stroke-width="5" stroke-dasharray="8 6"/>
      </svg>
      <svg class="decor-item" style="top:34%; left:20px; width:40px; height:40px; opacity:0.45;" viewBox="0 0 36 36">
        <rect x="6" y="6" width="24" height="24" rx="6" fill="none" stroke="#616438" stroke-width="4" transform="rotate(15 18 18)"/>
      </svg>
      <svg class="decor-item" style="top:170px; left:46%; width:120px; height:36px; opacity:0.5;" viewBox="0 0 120 36">
        <path d="M6 22 Q24 4, 42 22 T78 22 T114 22" fill="none" stroke="#E8B44C" stroke-width="6" stroke-linecap="round"/>
      </svg>
    `);
  }

  return `<div class="poster-decor-layer">${items.join('')}</div>`;
}

function buildProductImgTag(extraStyle = '') {
  const src = getActiveProductImageSrc();
  const isCutout = state.imageMode === 'cutout' && Boolean(state.cutoutCache[getCutoutKey()]);
  const scale = (state.imgScale / 100).toFixed(2);
  const transform = `translate(${state.imgOffsetX}px, ${state.imgOffsetY}px) scale(${scale})`;

  return `
    <img
      class="poster-product-img ${isCutout ? 'is-cutout' : ''}"
      src="${escapeHtml(src)}"
      alt="${escapeHtml(state.ad.productName)}"
      crossorigin="anonymous"
      style="transform: ${transform}; ${extraStyle}"
    />
  `;
}

function buildContactBarMarkup() {
  return `
    <div class="poster-contact-bar">
      <div class="poster-wa-pill">
        <span>WhatsApp: ${escapeHtml(state.ad.whatsapp)}</span>
      </div>
      <div class="poster-ig-pill">
        <span>${escapeHtml(state.ad.cta)} &bull; ${escapeHtml(state.ad.instagram)}</span>
      </div>
    </div>
  `;
}

// ==========================================================================
// 4 VARIATIONS + 4 CAROUSEL SLIDES RENDERERS
// ==========================================================================
const VARIATION_DEFS = [
  { id: 'editorial', label: 'Variation 1: Editorial Arch', desc: 'Fashion serif + arch frame' },
  { id: 'playful', label: 'Variation 2: Playful Collage', desc: 'Fun typography + sticker badge' },
  { id: 'lookbook', label: 'Variation 3: Lookbook Split', desc: 'Olive & cream asymmetric split' },
  { id: 'campaign', label: 'Variation 4: Bold Campaign', desc: 'Framed hero + high-impact card' }
];

const CAROUSEL_DEFS = [
  { id: 'slide1', label: 'Slide 1: Campaign Intro', desc: 'Attention-grabbing cover' },
  { id: 'slide2', label: 'Slide 2: Product Showcase', desc: 'Hero lookbook presentation' },
  { id: 'slide3', label: 'Slide 3: Details & Benefits', desc: 'Fabric, sizes & comfort' },
  { id: 'slide4', label: 'Slide 4: Purchase CTA', desc: 'WhatsApp & Instagram order' }
];

function renderPosterHtml(index, format) {
  const mood = deriveThemeMood(state.themePrompt);
  const formatClass = `format-${format}`;
  const bgStyle = `background-color: ${escapeHtml(state.bgColor)};`;
  const priceText = state.ad.price ? `₹${escapeHtml(state.ad.price)}` : '';
  const offerHtml = state.ad.offer
    ? `<span class="editorial-offer">${escapeHtml(state.ad.offer)}</span>`
    : '';

  // CAROUSEL MODE (4 coordinated 1080x1350 slides)
  if (format === 'carousel') {
    const p = state.selectedProduct || {};
    const details = Array.isArray(p.details) ? p.details.slice(0, 4) : [];
    const sizes = Array.isArray(p.sizes) ? p.sizes.join(' • ') : state.ad.ageGroup;
    const colors = Array.isArray(p.colors) ? p.colors.join(', ') : '';

    if (index === 0) {
      return `
        <div class="poster-canvas var-editorial ${formatClass}" style="${bgStyle}">
          <div class="editorial-bg-band"></div>
          <div class="editorial-watermark">NESIIFY</div>
          ${buildDecorLayerMarkup()}
          <div class="editorial-top">
            <div class="poster-brand-pill">
              <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
              <span>NESIIFY CLOTHING</span>
            </div>
            <div class="carousel-slide-badge">SWIPE &rarr; 1 / 4</div>
          </div>
          <div class="editorial-middle">
            <div class="editorial-copy">
              <span class="editorial-age-tag" style="align-self:flex-start;">${escapeHtml(mood.kicker)}</span>
              <div class="editorial-headline">${escapeHtml(state.ad.mainHeadline)}</div>
              <div class="editorial-sub">${escapeHtml(state.ad.subHeadline)}</div>
              <div class="editorial-product-name">${escapeHtml(state.ad.productName)}</div>
              <div class="editorial-price-wrap">
                <span class="editorial-price">${priceText}</span>
                ${offerHtml}
              </div>
            </div>
            <div class="editorial-arch poster-product-stage">
              ${buildProductImgTag()}
            </div>
          </div>
          ${buildContactBarMarkup()}
        </div>
      `;
    }

    if (index === 1) {
      return `
        <div class="poster-canvas var-lookbook ${formatClass}" style="${bgStyle}">
          <div class="lookbook-olive-panel"></div>
          <div class="lookbook-vertical-tag">LOOKBOOK &bull; AGES ${escapeHtml(state.ad.ageGroup)}</div>
          ${buildDecorLayerMarkup()}
          <div class="lookbook-inner">
            <div class="d-flex justify-content-between align-items-center">
              <div class="poster-brand-pill">
                <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
                <span>NESIIFY CLOTHING</span>
              </div>
              <div class="carousel-slide-badge">SHOWCASE &bull; 2 / 4</div>
            </div>
            <div class="lookbook-grid">
              <div class="lookbook-left-copy">
                <div class="lookbook-kicker">CLOSER LOOK</div>
                <div class="lookbook-headline">${escapeHtml(state.ad.productName)}</div>
                <div class="lookbook-sub">Designed for active kids aged ${escapeHtml(state.ad.ageGroup)} with breathable everyday comfort.</div>
                <div class="lookbook-price-box">
                  <span style="font-size:20px;font-weight:800;">SPECIAL PRICE</span>
                  <span class="big-price">${priceText}</span>
                  ${state.ad.offer ? `<span style="font-size:18px;font-weight:700;color:#65675E;">${escapeHtml(state.ad.offer)}</span>` : ''}
                </div>
              </div>
              <div class="lookbook-photo-card poster-product-stage">
                ${buildProductImgTag()}
              </div>
            </div>
            ${buildContactBarMarkup()}
          </div>
        </div>
      `;
    }

    if (index === 2) {
      return `
        <div class="poster-canvas var-playful ${formatClass}" style="${bgStyle}">
          <div class="playful-blob"></div>
          <div class="playful-blob-2"></div>
          ${buildDecorLayerMarkup()}
          <div class="playful-header">
            <div class="poster-brand-pill">
              <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
              <span>NESIIFY CLOTHING</span>
            </div>
            <div class="carousel-slide-badge">DETAILS &amp; FIT &bull; 3 / 4</div>
          </div>
          <div class="playful-headline-wrap">
            <div class="playful-headline">Why Parents Love It</div>
            <div class="playful-sub">Sizes: ${escapeHtml(sizes)}${colors ? ` &bull; ${escapeHtml(colors)}` : ''}</div>
          </div>
          <div class="row g-3 align-items-center my-2 position-relative" style="z-index:5; flex:1;">
            <div class="col-6 d-flex justify-content-center align-items-center" style="height:680px;">
              ${buildProductImgTag()}
            </div>
            <div class="col-6">
              <ul class="carousel-feature-list">
                ${details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
              </ul>
            </div>
          </div>
          ${buildContactBarMarkup()}
        </div>
      `;
    }

    return `
      <div class="poster-canvas var-campaign ${formatClass}" style="${bgStyle}">
        <div class="campaign-frame-border"></div>
        ${buildDecorLayerMarkup()}
        <div class="campaign-top">
          <div class="d-flex align-items-center gap-3">
            <div class="poster-brand-pill">
              <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
              <span>NESIIFY CLOTHING</span>
            </div>
            <div class="carousel-slide-badge">ORDER NOW &bull; 4 / 4</div>
          </div>
          <div class="campaign-headline">${escapeHtml(state.ad.cta)}</div>
          <div class="campaign-sub">Message us on WhatsApp or DM ${escapeHtml(state.ad.instagram)}</div>
        </div>
        <div class="campaign-hero-stage poster-product-stage">
          <div class="campaign-ring-dashed"></div>
          <div class="campaign-circle-backdrop"></div>
          ${buildProductImgTag()}
        </div>
        <div class="campaign-bottom-card">
          <div>
            <div class="campaign-prod-name">${escapeHtml(state.ad.productName)}</div>
            <div class="small fw-bold text-muted" style="font-size:22px;">Ages ${escapeHtml(state.ad.ageGroup)} &bull; ${escapeHtml(p.id || '')}</div>
          </div>
          <div class="text-end">
            <div class="campaign-price">${priceText}</div>
            ${state.ad.offer ? `<div style="font-size:18px;font-weight:700;color:#65675E;">${escapeHtml(state.ad.offer)}</div>` : ''}
          </div>
        </div>
        ${buildContactBarMarkup()}
      </div>
    `;
  }

  // STANDARD POST (4:5) OR STORY/REEL (9:16) — 4 DISTINCT VARIATIONS
  if (index === 0) {
    return `
      <div class="poster-canvas var-editorial ${formatClass}" style="${bgStyle}">
        <div class="editorial-bg-band"></div>
        <div class="editorial-watermark">NESIIFY</div>
        ${buildDecorLayerMarkup()}
        <div class="editorial-top">
          <div class="poster-brand-pill">
            <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
            <span>NESIIFY CLOTHING</span>
          </div>
          <div class="editorial-age-tag">Ages ${escapeHtml(state.ad.ageGroup)}</div>
        </div>
        <div class="editorial-middle">
          <div class="editorial-copy">
            <div class="editorial-headline">${escapeHtml(state.ad.mainHeadline)}</div>
            <div class="editorial-sub">${escapeHtml(state.ad.subHeadline)}</div>
            <div class="editorial-product-name">${escapeHtml(state.ad.productName)}</div>
            <div class="editorial-price-wrap">
              <span class="editorial-price">${priceText}</span>
              ${offerHtml}
            </div>
          </div>
          <div class="editorial-arch poster-product-stage">
            ${buildProductImgTag()}
          </div>
        </div>
        ${buildContactBarMarkup()}
      </div>
    `;
  }

  if (index === 1) {
    return `
      <div class="poster-canvas var-playful ${formatClass}" style="${bgStyle}">
        <div class="playful-blob"></div>
        <div class="playful-blob-2"></div>
        ${buildDecorLayerMarkup()}
        <div class="playful-header">
          <div class="poster-brand-pill">
            <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
            <span>NESIIFY CLOTHING</span>
          </div>
          <span class="editorial-age-tag" style="background:#616438;color:#FAF6EB;padding:10px 22px;border-radius:999px;font-weight:800;font-size:20px;">
            ${escapeHtml(mood.kicker)}
          </span>
        </div>
        <div class="playful-headline-wrap">
          <div class="playful-headline">${escapeHtml(state.ad.mainHeadline)}</div>
          <div class="playful-sub">${escapeHtml(state.ad.subHeadline)}</div>
        </div>
        <div class="playful-stage-card poster-product-stage">
          <div class="playful-stage-halo"></div>
          ${buildProductImgTag()}
          <div class="playful-price-sticker">
            <div class="price-num">${priceText}</div>
            ${state.ad.offer ? `<div class="offer-sm">${escapeHtml(state.ad.offer)}</div>` : ''}
          </div>
        </div>
        <div class="playful-bottom-meta">
          <div class="playful-prod-title">${escapeHtml(state.ad.productName)}</div>
          <div style="font-size:22px;font-weight:800;color:#616438;">Ages ${escapeHtml(state.ad.ageGroup)}</div>
        </div>
        ${buildContactBarMarkup()}
      </div>
    `;
  }

  if (index === 2) {
    return `
      <div class="poster-canvas var-lookbook ${formatClass}" style="${bgStyle}">
        <div class="lookbook-olive-panel"></div>
        <div class="lookbook-vertical-tag">DAILY COMFORT &bull; AGES ${escapeHtml(state.ad.ageGroup)}</div>
        ${buildDecorLayerMarkup()}
        <div class="lookbook-inner">
          <div class="d-flex justify-content-between align-items-center">
            <div class="poster-brand-pill">
              <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
              <span>NESIIFY CLOTHING</span>
            </div>
            <div class="editorial-age-tag" style="background:#1E2015;color:#FAF6EB;padding:10px 22px;border-radius:999px;font-weight:800;font-size:20px;">
              Ages ${escapeHtml(state.ad.ageGroup)}
            </div>
          </div>
          <div class="lookbook-grid">
            <div class="lookbook-left-copy">
              <div class="lookbook-kicker">${escapeHtml(mood.kicker)}</div>
              <div class="lookbook-headline">${escapeHtml(state.ad.mainHeadline)}</div>
              <div class="lookbook-sub">${escapeHtml(state.ad.subHeadline)}</div>
              <div class="lookbook-price-box">
                <span style="font-size:22px;font-weight:800;">${escapeHtml(state.ad.productName)}</span>
                <span class="big-price">${priceText}</span>
                ${state.ad.offer ? `<span style="font-size:18px;font-weight:700;color:#65675E;">${escapeHtml(state.ad.offer)}</span>` : ''}
              </div>
            </div>
            <div class="lookbook-photo-card poster-product-stage">
              ${buildProductImgTag()}
            </div>
          </div>
          ${buildContactBarMarkup()}
        </div>
      </div>
    `;
  }

  return `
    <div class="poster-canvas var-campaign ${formatClass}" style="${bgStyle}">
      <div class="campaign-frame-border"></div>
      ${buildDecorLayerMarkup()}
      <div class="campaign-top">
        <div class="poster-brand-pill">
          <img src="${LOGO_SRC}" alt="Nesiify" crossorigin="anonymous" />
          <span>NESIIFY CLOTHING &bull; AGES ${escapeHtml(state.ad.ageGroup)}</span>
        </div>
        <div class="campaign-headline">${escapeHtml(state.ad.mainHeadline)}</div>
        <div class="campaign-sub">${escapeHtml(state.ad.subHeadline)}</div>
      </div>
      <div class="campaign-hero-stage poster-product-stage">
        <div class="campaign-ring-dashed"></div>
        <div class="campaign-circle-backdrop"></div>
        ${buildProductImgTag()}
      </div>
      <div class="campaign-bottom-card">
        <div>
          <div class="campaign-prod-name">${escapeHtml(state.ad.productName)}</div>
          <div style="font-size:22px;font-weight:700;color:#65675E;">${escapeHtml(state.ad.offer || `Comfortable Everyday Kids Wear`)}</div>
        </div>
        <div class="campaign-price">${priceText}</div>
      </div>
      ${buildContactBarMarkup()}
    </div>
  `;
}

// ==========================================================================
// RENDERING UI & PREVIEWS
// ==========================================================================
function renderVariationsAndPreview() {
  const defs = state.format === 'carousel' ? CAROUSEL_DEFS : VARIATION_DEFS;
  const formatClass = `format-${state.format}`;

  dom.variationsSectionTitle.textContent =
    state.format === 'carousel'
      ? '4 Coordinated Instagram Carousel Slides'
      : '4 Generated Campaign Variations';

  dom.activeDimensionsBadge.textContent =
    state.format === 'story'
      ? '1080 × 1920 px (9:16 Story/Reel)'
      : state.format === 'carousel'
      ? '1080 × 1350 px per Slide (Carousel)'
      : '1080 × 1350 px (4:5 Post)';

  dom.downloadBatchBtn.textContent =
    state.format === 'carousel' ? 'Download All 4 Carousel Slides' : 'Download All 4 Variations';

  dom.variationsGrid.innerHTML = defs
    .map(
      (def, idx) => `
      <div class="col-6 col-md-3">
        <div class="variation-thumb-card ${idx === state.activeIndex ? 'active' : ''}" data-index="${idx}">
          <div class="variation-thumb-frame ${formatClass}">
            <div class="variation-thumb-scale">
              ${renderPosterHtml(idx, state.format)}
            </div>
          </div>
          <div>
            <div class="fw-bold" style="font-size: 0.78rem;">${escapeHtml(def.label)}</div>
            <div class="text-muted" style="font-size: 0.7rem;">${escapeHtml(def.desc)}</div>
          </div>
        </div>
      </div>
    `
    )
    .join('');

  dom.variationsGrid.querySelectorAll('.variation-thumb-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.activeIndex = Number(card.dataset.index);
      renderVariationsAndPreview();
    });
  });

  const activeDef = defs[state.activeIndex] || defs[0];
  dom.previewTitle.textContent = `Poster Preview — ${activeDef.label}`;
  dom.mainPreviewHost.innerHTML = `
    <div class="main-preview-frame ${formatClass}">
      <div class="main-preview-scale">
        ${renderPosterHtml(state.activeIndex, state.format)}
      </div>
    </div>
  `;
}

function populateProductPanel() {
  const p = state.selectedProduct;
  if (!p) return;

  const currentOrig = getCurrentOriginalPath();
  dom.selectedProductThumb.src = currentOrig;
  dom.selectedProductThumb.alt = p.name;
  dom.selectedProductSku.textContent = p.id;
  dom.selectedProductCategory.textContent = p.category || 'Kidswear';
  dom.selectedProductName.textContent = p.name;
  dom.selectedProductPrice.textContent =
    p.originalPrice && p.originalPrice > p.price
      ? `₹${p.price} (MRP ₹${p.originalPrice})`
      : `₹${p.price}`;

  // Photo thumbnails
  const images = Array.isArray(p.images) ? p.images : [];
  dom.photoThumbList.innerHTML = images
    .map(
      (imgPath, idx) => `
      <button type="button" class="photo-thumb-btn ${idx === state.selectedImageIndex ? 'active' : ''}" data-idx="${idx}" title="Photo ${idx + 1}">
        <img src="../${escapeHtml(imgPath)}" alt="${escapeHtml(p.name)} ${idx + 1}" />
      </button>
    `
    )
    .join('');

  dom.photoThumbList.querySelectorAll('.photo-thumb-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedImageIndex = Number(btn.dataset.idx);
      syncImageModeButtons();
      populateProductPanel();
      renderVariationsAndPreview();
    });
  });

  syncImageModeButtons();
}

function syncImageModeButtons() {
  const key = getCutoutKey();
  const hasCutout = Boolean(state.cutoutCache[key]);
  dom.useCutoutBtn.disabled = !hasCutout;
  if (!hasCutout && state.imageMode === 'cutout') {
    state.imageMode = 'original';
  }
  const isCutoutActive = hasCutout && state.imageMode === 'cutout';
  dom.useOriginalBtn.classList.toggle('active', !isCutoutActive);
  dom.useCutoutBtn.classList.toggle('active', isCutoutActive);

  if (dom.cutoutActiveBadge) {
    dom.cutoutActiveBadge.classList.toggle('d-none', !isCutoutActive);
  }

  if (dom.previewImageModeBadge) {
    dom.previewImageModeBadge.textContent = isCutoutActive
      ? 'Image: Transparent Cutout Active'
      : 'Image: Original Photo';
    dom.previewImageModeBadge.className = isCutoutActive
      ? 'badge bg-success text-white'
      : 'badge bg-secondary-subtle text-dark border';
  }

  if (dom.cutoutPreviewStrip) {
    if (hasCutout) {
      const meta = state.cutoutMetaCache[key] || {};
      dom.cutoutPreviewImg.src = state.cutoutCache[key];
      dom.cutoutAlphaMeta.textContent = `${meta.transparentPercent ?? 0}% transparent (${meta.method || 'Alpha PNG'})`;
      dom.cutoutPreviewStrip.classList.remove('d-none');
    } else {
      dom.cutoutPreviewStrip.classList.add('d-none');
    }
  }
}

function syncAdInputsFromProduct(product) {
  const mood = deriveThemeMood(state.themePrompt);
  state.ad.mainHeadline = mood.defaultHeadline;
  state.ad.subHeadline = mood.defaultSub;
  state.ad.productName = product.name || '';
  state.ad.price = String(product.price ?? '');
  state.ad.offer = computeOfferFromProduct(product);
  state.ad.ageGroup = product.ageRange || '2–12 Years';

  dom.adMainHeadline.value = state.ad.mainHeadline;
  dom.adSubHeadline.value = state.ad.subHeadline;
  dom.adProductName.value = state.ad.productName;
  dom.adPrice.value = state.ad.price;
  dom.adOffer.value = state.ad.offer;
  dom.adAgeGroup.value = state.ad.ageGroup;
  dom.adCta.value = state.ad.cta;
  dom.adInstagram.value = state.ad.instagram;
  dom.adWhatsapp.value = state.ad.whatsapp;
}

// ==========================================================================
// BROWSER-SIDE BACKGROUND REMOVAL
// ==========================================================================
async function removeBackgroundCanvasFallback(imgSrc) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Could not load image for cutout.'));
    img.src = imgSrc;
  });

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample 4 corner pixels to estimate background color
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  corners.forEach((idx) => {
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  });
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  // Edge-connected flood fill from borders so interior garment colors/prints stay untouched
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const tolerance = 42;

  const isBgLike = (pIdx) => {
    const o = pIdx * 4;
    const dr = data[o] - bgR;
    const dg = data[o + 1] - bgG;
    const db = data[o + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= tolerance;
  };

  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (!visited[top] && isBgLike(top)) { visited[top] = 1; queue[tail++] = top; }
    if (!visited[bot] && isBgLike(bot)) { visited[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 0; y < h; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (!visited[left] && isBgLike(left)) { visited[left] = 1; queue[tail++] = left; }
    if (!visited[right] && isBgLike(right)) { visited[right] = 1; queue[tail++] = right; }
  }

  while (head < tail) {
    const cur = queue[head++];
    data[cur * 4 + 3] = 0; // Transparent
    const cx = cur % w;
    const cy = (cur - cx) / w;

    if (cx > 0) {
      const n = cur - 1;
      if (!visited[n] && isBgLike(n)) { visited[n] = 1; queue[tail++] = n; }
    }
    if (cx < w - 1) {
      const n = cur + 1;
      if (!visited[n] && isBgLike(n)) { visited[n] = 1; queue[tail++] = n; }
    }
    if (cy > 0) {
      const n = cur - w;
      if (!visited[n] && isBgLike(n)) { visited[n] = 1; queue[tail++] = n; }
    }
    if (cy < h - 1) {
      const n = cur + w;
      if (!visited[n] && isBgLike(n)) { visited[n] = 1; queue[tail++] = n; }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG cutout.'));
    }, 'image/png');
  });
}

async function inspectAlphaTransparency(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Failed to decode PNG cutout for alpha inspection.'));
      img.src = url;
    });

    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const data = ctx.getImageData(0, 0, w, h).data;
    let transparentCount = 0;
    let borderTotal = 0;
    let borderTransparent = 0;
    const marginX = Math.max(2, Math.round(w * 0.06));
    const marginY = Math.max(2, Math.round(h * 0.06));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = data[(y * w + x) * 4 + 3];
        const isTransparent = alpha < 128;
        if (isTransparent) transparentCount++;

        const isBorder = x < marginX || x >= w - marginX || y < marginY || y >= h - marginY;
        if (isBorder) {
          borderTotal++;
          if (isTransparent) borderTransparent++;
        }
      }
    }

    const total = w * h;
    return {
      transparentPercent: Math.round((transparentCount / total) * 100),
      borderTransparentPercent: Math.round((borderTransparent / Math.max(1, borderTotal)) * 100)
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function runAiBackgroundRemoval(imgSrc) {
  const imgRes = await fetch(imgSrc);
  if (!imgRes.ok) {
    throw new Error(`HTTP ${imgRes.status} loading source image.`);
  }
  const sourceBlob = await imgRes.blob();

  const mod = await import('https://esm.sh/@imgly/background-removal@1.4.5');
  const removeBackground = mod.removeBackground || mod.default;
  if (typeof removeBackground !== 'function') {
    throw new Error('Background removal function unavailable.');
  }

  const publicPaths = [
    'https://unpkg.com/@imgly/background-removal-data@1.4.5/dist/',
    'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.4.5/dist/'
  ];

  let lastErr = null;
  for (const publicPath of publicPaths) {
    try {
      return await removeBackground(sourceBlob, {
        publicPath,
        output: { format: 'image/png' }
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('AI background removal model failed to load.');
}

async function handleRemoveBackground() {
  const key = getCutoutKey();
  if (state.cutoutCache[key]) {
    state.imageMode = 'cutout';
    syncImageModeButtons();
    renderVariationsAndPreview();
    return;
  }

  const imgSrc = getCurrentOriginalPath();
  dom.removeBgBtn.disabled = true;
  dom.removeBgBtn.textContent = 'Processing...';
  dom.bgRemovalStatus.className = 'small mb-2 text-olive fw-semibold';
  dom.bgRemovalStatus.textContent = 'Loading AI segmentation model & removing background...';
  dom.bgRemovalStatus.classList.remove('d-none');

  try {
    let blob = null;
    let method = 'AI Segmentation';
    try {
      blob = await runAiBackgroundRemoval(imgSrc);
    } catch (aiErr) {
      console.warn('AI cutout unavailable, trying edge-aware canvas cutout:', aiErr);
      dom.bgRemovalStatus.textContent = 'AI model unavailable; trying edge-aware canvas cutout...';
      method = 'Edge-Aware Fallback';
      blob = await removeBackgroundCanvasFallback(imgSrc);
    }

    const alphaStats = await inspectAlphaTransparency(blob);
    if (alphaStats.transparentPercent < 8 || alphaStats.borderTransparentPercent < 25) {
      throw new Error(
        `Background was not cleanly isolated (${alphaStats.transparentPercent}% transparent, ${alphaStats.borderTransparentPercent}% border transparent).`
      );
    }

    const cutoutUrl = URL.createObjectURL(blob);
    state.cutoutCache[key] = cutoutUrl;
    state.cutoutMetaCache[key] = { ...alphaStats, method };
    state.imageMode = 'cutout';

    dom.bgRemovalStatus.className = 'small mb-2 text-success fw-semibold';
    dom.bgRemovalStatus.textContent = `Transparent PNG cutout ready (${alphaStats.transparentPercent}% transparent via ${method}). Original photo untouched.`;
    syncImageModeButtons();
    renderVariationsAndPreview();
  } catch (err) {
    console.error('Background removal error:', err);
    state.imageMode = 'original';
    dom.bgRemovalStatus.className = 'small mb-2 text-danger fw-semibold';
    dom.bgRemovalStatus.textContent =
      `Background removal failed: ${err.message} Continuing with Original Photo.`;
    syncImageModeButtons();
    renderVariationsAndPreview();
  } finally {
    dom.removeBgBtn.disabled = false;
    dom.removeBgBtn.textContent = 'Remove Background';
  }
}

// ==========================================================================
// HIGH-RESOLUTION PNG EXPORT (html2canvas scale: 2)
// ==========================================================================
async function exportPosterIndex(index, triggerBtn) {
  const originalLabel = triggerBtn ? triggerBtn.textContent : '';
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Exporting PNG...';
  }

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const targetWidth = 1080;
    const targetHeight = state.format === 'story' ? 1920 : 1350;

    dom.exportStage.innerHTML = renderPosterHtml(index, state.format);
    const posterNode = dom.exportStage.querySelector('.poster-canvas');

    const imgs = Array.from(posterNode.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) {
          return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
        }
        return new Promise((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
      })
    );

    const canvas = await html2canvas(posterNode, {
      useCORS: true,
      scale: 2,
      width: targetWidth,
      height: targetHeight,
      windowWidth: targetWidth,
      windowHeight: targetHeight,
      backgroundColor: state.bgColor || '#FAF6EB',
      logging: false
    });

    dom.exportStage.innerHTML = '';

    const sku = state.selectedProduct ? state.selectedProduct.id : 'nesiify';
    const tag = state.format === 'carousel' ? `slide-${index + 1}` : `var-${index + 1}`;
    const filename = `${sku}_${state.format}_${tag}.png`;

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('Export failed:', err);
    alert(`PNG export failed: ${err.message}`);
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalLabel;
    }
  }
}

async function exportAllFour() {
  const btn = dom.downloadBatchBtn;
  const origText = btn.textContent;
  btn.disabled = true;

  for (let i = 0; i < 4; i++) {
    btn.textContent = `Exporting ${i + 1} / 4...`;
    await exportPosterIndex(i, null);
    await new Promise((r) => setTimeout(r, 300));
  }

  btn.disabled = false;
  btn.textContent = origText;
}

// ==========================================================================
// EVENT BINDINGS & INITIALIZATION
// ==========================================================================
function bindEvents() {
  dom.productSelect.addEventListener('change', () => {
    const id = dom.productSelect.value;
    const found = state.products.find((p) => p.id === id);
    if (!found) return;
    state.selectedProduct = found;
    state.selectedImageIndex = 0;
    state.imageMode = 'original';
    dom.bgRemovalStatus.classList.add('d-none');
    syncAdInputsFromProduct(found);
    populateProductPanel();
    renderVariationsAndPreview();
  });

  dom.useOriginalBtn.addEventListener('click', () => {
    state.imageMode = 'original';
    syncImageModeButtons();
    renderVariationsAndPreview();
  });

  dom.useCutoutBtn.addEventListener('click', () => {
    if (!state.cutoutCache[getCutoutKey()]) return;
    state.imageMode = 'cutout';
    syncImageModeButtons();
    renderVariationsAndPreview();
  });

  dom.removeBgBtn.addEventListener('click', handleRemoveBackground);

  // Format buttons
  document.querySelectorAll('.format-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.format-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.format = btn.dataset.format;
      renderVariationsAndPreview();
    });
  });

  // Theme presets & generate
  document.querySelectorAll('.theme-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.themePrompt.value = btn.dataset.theme;
      state.themePrompt = btn.dataset.theme;
      const mood = deriveThemeMood(state.themePrompt);
      state.ad.mainHeadline = mood.defaultHeadline;
      state.ad.subHeadline = mood.defaultSub;
      dom.adMainHeadline.value = state.ad.mainHeadline;
      dom.adSubHeadline.value = state.ad.subHeadline;
      renderVariationsAndPreview();
    });
  });

  dom.generateVariationsBtn.addEventListener('click', () => {
    state.themePrompt = dom.themePrompt.value;
    const mood = deriveThemeMood(state.themePrompt);
    state.ad.mainHeadline = mood.defaultHeadline;
    state.ad.subHeadline = mood.defaultSub;
    dom.adMainHeadline.value = state.ad.mainHeadline;
    dom.adSubHeadline.value = state.ad.subHeadline;
    renderVariationsAndPreview();
  });

  // Live ad text inputs
  const adBindings = [
    [dom.adMainHeadline, 'mainHeadline'],
    [dom.adSubHeadline, 'subHeadline'],
    [dom.adProductName, 'productName'],
    [dom.adPrice, 'price'],
    [dom.adOffer, 'offer'],
    [dom.adAgeGroup, 'ageGroup'],
    [dom.adCta, 'cta'],
    [dom.adInstagram, 'instagram'],
    [dom.adWhatsapp, 'whatsapp']
  ];

  adBindings.forEach(([inputEl, key]) => {
    inputEl.addEventListener('input', () => {
      state.ad[key] = inputEl.value;
      renderVariationsAndPreview();
    });
  });

  // Image scale & position sliders
  dom.imgScaleRange.addEventListener('input', () => {
    state.imgScale = Number(dom.imgScaleRange.value);
    dom.imgScaleVal.textContent = `${state.imgScale}%`;
    renderVariationsAndPreview();
  });

  dom.imgOffsetXRange.addEventListener('input', () => {
    state.imgOffsetX = Number(dom.imgOffsetXRange.value);
    dom.imgOffsetXVal.textContent = `${state.imgOffsetX}px`;
    renderVariationsAndPreview();
  });

  dom.imgOffsetYRange.addEventListener('input', () => {
    state.imgOffsetY = Number(dom.imgOffsetYRange.value);
    dom.imgOffsetYVal.textContent = `${state.imgOffsetY}px`;
    renderVariationsAndPreview();
  });

  dom.resetAdjustmentsBtn.addEventListener('click', () => {
    state.imgScale = 100;
    state.imgOffsetX = 0;
    state.imgOffsetY = 0;
    dom.imgScaleRange.value = 100;
    dom.imgOffsetXRange.value = 0;
    dom.imgOffsetYRange.value = 0;
    dom.imgScaleVal.textContent = '100%';
    dom.imgOffsetXVal.textContent = '0px';
    dom.imgOffsetYVal.textContent = '0px';
    renderVariationsAndPreview();
  });

  // Background color swatches + custom picker
  dom.bgSwatches.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.bgSwatches.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.bgColor = btn.dataset.color;
      dom.customBgColor.value = state.bgColor;
      renderVariationsAndPreview();
    });
  });

  dom.customBgColor.addEventListener('input', () => {
    dom.bgSwatches.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
    state.bgColor = dom.customBgColor.value;
    renderVariationsAndPreview();
  });

  // Stickers
  dom.stickersMasterToggle.addEventListener('change', () => {
    state.stickersEnabled = dom.stickersMasterToggle.checked;
    renderVariationsAndPreview();
  });

  dom.stickerCheckboxes.querySelectorAll('input[type="checkbox"]').forEach((chk) => {
    chk.addEventListener('change', () => {
      if (chk.checked) {
        state.activeStickers.add(chk.value);
      } else {
        state.activeStickers.delete(chk.value);
      }
      renderVariationsAndPreview();
    });
  });

  // Exports
  dom.downloadActiveBtn.addEventListener('click', () =>
    exportPosterIndex(state.activeIndex, dom.downloadActiveBtn)
  );
  dom.previewDownloadBtn.addEventListener('click', () =>
    exportPosterIndex(state.activeIndex, dom.previewDownloadBtn)
  );
  dom.downloadBatchBtn.addEventListener('click', exportAllFour);
}

async function init() {
  bindEvents();

  try {
    const res = await fetch(PRODUCTS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${PRODUCTS_URL}`);
    const products = await res.json();
    state.products = products;
    dom.productCountBadge.textContent = `${products.length} Products`;

    dom.productSelect.innerHTML = products
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.id)} — ${escapeHtml(p.name)} (₹${escapeHtml(p.price)})</option>`)
      .join('');

    if (products.length > 0) {
      state.selectedProduct = products[0];
      syncAdInputsFromProduct(products[0]);
      populateProductPanel();
      renderVariationsAndPreview();
    }
  } catch (err) {
    console.error('Failed to load products:', err);
    dom.productCountBadge.textContent = 'Load Error';
    dom.mainPreviewHost.innerHTML = `
      <div class="alert alert-danger m-3">
        Could not load <code>${PRODUCTS_URL}</code>. Please serve the project over HTTP (e.g. <code>node server.js</code>).<br/>
        ${escapeHtml(err.message)}
      </div>
    `;
  }
}

init();
