(() => {
  const STORAGE_CART_KEY = "n3d_store_cart_v1";

  const state = {
    shop: null,
    products: [],
    categories: [],
    selectedCategory: "ทั้งหมด",
    searchQuery: "",
    cart: loadCart(),
    drawerView: "cart", // 'cart' | 'checkout' | 'success'
    uploadedSlipUrl: "",
    checkoutDraft: {
      name: "",
      phone: "",
      contact: "",
      address: "",
      note: "",
    },
    lastOrderResult: null,
    activeProduct: null,
    selectedColor: "",
    selectedQty: 1,
    activeImageIndex: 0,
    clickerLetters: "AUN",
    clickerStyle: "linked",
    clickerAddStrap: false,
    clickerStrapColor: "ดำ",
    clickerExploded: false,
    clickerActiveSlot: 0,
    clickerSingleBaseColor: "แดง",
    clickerKeySpecs: [],
    clickerColorTab: "preset",   // 'preset' | 'custom'
    clickerPresetId: "rainbow",
    clickerEmojiCat: "all",
    clickerEmojiTarget: -1,      // -1 = append, >= 0 = replace slot
  };

  const EMOJI_CATS = [
    { id: "all", label: "แนะนำ" },
    { id: "heart", label: "หัวใจ" },
    { id: "sky", label: "ดาวและจันทร์" },
    { id: "flower", label: "ดอกไม้" },
    { id: "animal", label: "สัตว์" },
    { id: "food", label: "อาหาร" },
    { id: "fun", label: "กีฬา & อื่นๆ" },
  ];

  const COLOR_PRESETS = [
    { id: "rainbow", name: "สีรุ้ง", bases: ["แดง", "เหลือง", "เขียว", "ฟ้า", "ชมพู", "ม่วง"], cap: "ขาว", letter: "ดำ", singleBase: "แดง" },
    { id: "pastel", name: "พาสเทล", bases: ["ชมพู", "เหลือง", "ฟ้า", "ม่วง"], cap: "ขาว", letter: "ดำ", singleBase: "ชมพู" },
    { id: "classic", name: "ขาว-ดำ", bases: ["ดำ"], cap: "ขาว", letter: "ดำ", singleBase: "ดำ" },
    { id: "berry", name: "แดง-ชมพู", bases: ["แดง", "ชมพู"], cap: "ขาว", letter: "ดำ", singleBase: "แดง" },
    { id: "ocean", name: "ฟ้าโอเชียน", bases: ["ฟ้า"], cap: "ขาว", letter: "ดำ", singleBase: "ฟ้า" },
    { id: "forest", name: "เขียว-เหลือง", bases: ["เขียว", "เหลือง"], cap: "ขาว", letter: "ดำ", singleBase: "เขียว" },
  ];

  const CLICKER_STYLES = {
    linked: {
      title: "1. ชื่อต่อกันฐานจีบทีละตัว",
      desc: "ต่อเรียงแต่ละตัวอักษรแยกฐาน",
    },
    single_base: {
      title: "2. หลายปุ่ม + ฐานชื่อบนฐานเดียว",
      desc: "รวมทุกปุ่มอยู่บนฐานเดียวแข็งแรง",
    },
  };

  const STOCK_LABELS = {
    ready: { text: "พร้อมส่ง", cls: "badge-ready" },
    made_to_order: { text: "สั่งผลิต 1-3 วัน", cls: "badge-made_to_order" },
    out_of_stock: { text: "สินค้าหมดชั่วคราว", cls: "badge-out_of_stock" },
  };

  const ORDER_STEPS = [
    { key: "pending", label: "รอตรวจสอบสลิป" },
    { key: "printing", label: "กำลังปริ้น 3D" },
    { key: "packed", label: "แพ็คของแล้ว" },
    { key: "shipped", label: "จัดส่งแล้ว" },
  ];

  // Elements
  const elAnnouncement = document.getElementById("announcement-bar");
  const elNavShopName = document.getElementById("nav-shop-name");
  const elFooterShopName = document.getElementById("footer-shop-name");
  const elFooterLinks = document.getElementById("footer-links");
  const elHeroTagline = document.getElementById("hero-tagline");
  const elCategoryPills = document.getElementById("category-pills");
  const elSearchInput = document.getElementById("search-input");
  const elProductGrid = document.getElementById("product-grid");
  const elEmptyCatalog = document.getElementById("empty-catalog");
  const elCartBadge = document.getElementById("cart-count-badge");

  const elProductBackdrop = document.getElementById("product-modal-backdrop");
  const elProductModalTitle = document.getElementById("modal-product-title");
  const elProductModalBody = document.getElementById("product-modal-body");
  const elCatalogView = document.getElementById("catalog-view");
  const elStudioView = document.getElementById("product-studio-view");

  const elTrackBackdrop = document.getElementById("track-modal-backdrop");
  const elTrackForm = document.getElementById("track-form");
  const elTrackQuery = document.getElementById("track-query-input");
  const elTrackResults = document.getElementById("track-results");

  const elCartBackdrop = document.getElementById("cart-drawer-backdrop");
  const elDrawerTitle = document.getElementById("drawer-title");
  const elDrawerBody = document.getElementById("drawer-body");
  const elDrawerFooter = document.getElementById("drawer-footer");

  const elLightbox = document.getElementById("lightbox");
  const elLightboxImg = document.getElementById("lightbox-img");
  const elToast = document.getElementById("toast");

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(state.cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    const count = state.cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    elCartBadge.textContent = String(count);
  }

  function formatTHB(value) {
    return `฿${Number(value || 0).toLocaleString("th-TH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove("show"), 2800);
  }

  async function copyText(text, successMsg = "คัดลอกเรียบร้อย") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      showToast("ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดคัดลอกด้วยตนเอง");
    }
  }

  const xmasBgm = {
    audio: null,
    muted: localStorage.getItem("n3d_xmas_bgm") === "off",
    ensureAudio() {
      if (this.audio) return this.audio;
      const a = new Audio("/api/xmas-audio");
      a.loop = true;
      a.volume = 0.25;
      a.preload = "auto";
      this.audio = a;
      return a;
    },
    start() {
      if (this.muted) return;
      const a = this.ensureAudio();
      if (!a.paused) return;
      a.play().then(() => this.updateBtn()).catch(() => {});
    },
    stop() {
      if (this.audio && !this.audio.paused) {
        this.audio.pause();
      }
      this.updateBtn();
    },
    toggle() {
      this.muted = !this.muted;
      localStorage.setItem("n3d_xmas_bgm", this.muted ? "off" : "on");
      if (this.muted) this.stop();
      else this.start();
    },
    updateBtn() {
      const btn = document.getElementById("xmas-bgm-btn");
      if (!btn) return;
      btn.textContent = this.muted ? "🔇 เพลงคริสต์มาส" : "🎵 เพลงคริสต์มาส";
      btn.classList.toggle("muted", this.muted);
    },
  };

  function unlockXmasBgm() {
    if (document.documentElement.dataset.christmas === "on" && !xmasBgm.muted) {
      xmasBgm.start();
    }
  }
  document.addEventListener("pointerdown", unlockXmasBgm, { passive: true });
  document.addEventListener("keydown", unlockXmasBgm, { passive: true });

  function syncChristmasEffects(enabled) {
    const on = Boolean(enabled);
    document.documentElement.dataset.christmas = on ? "on" : "off";

    const existingSnow = document.getElementById("christmas-snow-layer");
    const existingGarland = document.getElementById("christmas-garland");
    const existingCorners = document.getElementById("christmas-decor-corners");
    const existingBgmBtn = document.getElementById("xmas-bgm-btn");

    if (!on) {
      xmasBgm.stop();
      if (existingBgmBtn) existingBgmBtn.remove();
      if (existingSnow) existingSnow.remove();
      if (existingGarland) existingGarland.remove();
      if (existingCorners) existingCorners.remove();
      return;
    }

    if (!existingBgmBtn) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "xmas-bgm-btn";
      btn.className = "xmas-bgm-btn";
      btn.title = "เปิด/ปิดเพลงคริสต์มาส";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        xmasBgm.toggle();
      });
      document.body.appendChild(btn);
      xmasBgm.updateBtn();
    }

    const navbar = document.querySelector(".store-navbar");
    if (navbar && !existingGarland) {
      const garland = document.createElement("div");
      garland.id = "christmas-garland";
      garland.className = "christmas-garland";
      garland.setAttribute("aria-hidden", "true");
      const bulbColors = ["red", "gold", "green", "ice"];
      const bulbsHtml = Array.from({ length: 26 }, (_, idx) => {
        const cls = bulbColors[idx % bulbColors.length];
        return `<span class="xmas-bulb ${cls}"></span>`;
      }).join("");
      garland.innerHTML = `<div class="christmas-garland-wire"></div><div class="christmas-garland-bulbs">${bulbsHtml}</div>`;
      navbar.appendChild(garland);
    }

    if (!existingCorners) {
      const corners = document.createElement("div");
      corners.id = "christmas-decor-corners";
      corners.className = "christmas-decor-corners";
      corners.setAttribute("aria-hidden", "true");
      const treeSvg = `
        <svg viewBox="0 0 140 180" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="61" y="148" width="18" height="32" rx="3" fill="#6b3e26"/>
          <polygon points="70,12 36,64 104,64" fill="#166534"/>
          <polygon points="70,42 24,104 116,104" fill="#15803d"/>
          <polygon points="70,76 14,150 126,150" fill="#14532d"/>
          <polygon points="70,4 73,13 82,13 75,18 77,27 70,22 63,27 65,18 58,13 67,13" fill="#facc15"/>
          <circle cx="56" cy="54" r="5" fill="#ef4444"/>
          <circle cx="82" cy="84" r="5.5" fill="#facc15"/>
          <circle cx="48" cy="118" r="6" fill="#38bdf8"/>
          <circle cx="88" cy="126" r="6" fill="#ef4444"/>
          <circle cx="68" cy="96" r="4.5" fill="#f8fafc"/>
          <rect x="20" y="156" width="24" height="20" rx="3" fill="#dc2626"/>
          <rect x="30" y="156" width="4" height="20" fill="#facc15"/>
          <rect x="20" y="164" width="24" height="4" fill="#facc15"/>
        </svg>`;
      corners.innerHTML = `
        <div class="xmas-corner-tree left">${treeSvg}</div>
        <div class="xmas-corner-tree right">${treeSvg}</div>
      `;
      document.body.appendChild(corners);
    }

    if (!existingSnow) {
      const snowLayer = document.createElement("div");
      snowLayer.id = "christmas-snow-layer";
      snowLayer.className = "christmas-snow-layer";
      snowLayer.setAttribute("aria-hidden", "true");
      const totalFlakes = 34;
      for (let i = 0; i < totalFlakes; i++) {
        const flake = document.createElement("span");
        const isGlyph = i % 3 === 0;
        const size = isGlyph ? 11 + ((i * 3) % 9) : 5 + ((i * 2) % 6);
        const leftPct = ((i * 29 + 7) % 98) + 1;
        const dur = 8.5 + ((i * 17) % 7);
        const delay = -((i * 1.37) % dur);
        const sway = (i % 2 === 0 ? 1 : -1) * (16 + ((i * 7) % 28));
        const opacity = isGlyph ? 0.85 : 0.65 + ((i % 4) * 0.08);

        flake.className = isGlyph ? "xmas-flake" : "xmas-flake xmas-flake-dot";
        flake.style.left = `${leftPct}vw`;
        flake.style.setProperty("--fall-dur", `${dur.toFixed(1)}s`);
        flake.style.setProperty("--fall-delay", `${delay.toFixed(2)}s`);
        flake.style.setProperty("--sway-x", `${sway}px`);
        flake.style.setProperty("--flake-opacity", `${opacity.toFixed(2)}`);

        if (isGlyph) {
          flake.textContent = i % 6 === 0 ? "❄" : "❅";
          flake.style.fontSize = `${size}px`;
        } else {
          flake.style.width = `${size}px`;
          flake.style.height = `${size}px`;
        }
        snowLayer.appendChild(flake);
      }
      document.body.appendChild(snowLayer);
    }
  }

  async function fetchShop() {
    const res = await fetch("/api/shop");
    if (!res.ok) return;
    state.shop = await res.json();
    document.documentElement.dataset.theme = state.shop.default_theme === "light" ? "light" : "dark";
    syncChristmasEffects(state.shop.christmas_theme !== false);

    if (state.shop.shop_name) {
      elNavShopName.textContent = state.shop.shop_name;
      elFooterShopName.textContent = state.shop.shop_name;
      document.title = `${state.shop.shop_name} | ร้านสินค้า 3D Print`;
    }
    if (state.shop.tagline) {
      elHeroTagline.textContent = state.shop.tagline;
    }
    if (state.shop.announcement) {
      elAnnouncement.textContent = state.shop.announcement;
      elAnnouncement.hidden = false;
    } else {
      elAnnouncement.hidden = true;
    }

    const socialLinks = [];
    if (state.shop.line_oa_id) {
      const cleanId = state.shop.line_oa_id.trim();
      const lineHref = cleanId.startsWith("http")
        ? cleanId
        : cleanId.startsWith("@")
        ? `https://line.me/R/ti/p/${encodeURIComponent(cleanId)}`
        : `https://line.me/ti/p/~${encodeURIComponent(cleanId)}`;
      socialLinks.push(
        `<a href="${escapeHtml(lineHref)}" target="_blank" rel="noopener" style="color:var(--accent-line);">LINE (${escapeHtml(cleanId)})</a>`
      );
    }
    if (state.shop.facebook_url) {
      socialLinks.push(
        `<a href="${escapeHtml(state.shop.facebook_url)}" target="_blank" rel="noopener">Facebook</a>`
      );
    }
    if (state.shop.instagram_url) {
      socialLinks.push(
        `<a href="${escapeHtml(state.shop.instagram_url)}" target="_blank" rel="noopener">Instagram</a>`
      );
    }
    socialLinks.push(`<a href="/admin" style="color:var(--text-muted); font-size:0.82rem;">สำหรับแอดมินร้าน</a>`);
    elFooterLinks.innerHTML = socialLinks.join("");
  }

  async function fetchProducts() {
    const params = new URLSearchParams();
    if (state.selectedCategory && state.selectedCategory !== "ทั้งหมด") {
      params.set("category", state.selectedCategory);
    }
    if (state.searchQuery.trim()) {
      params.set("q", state.searchQuery.trim());
    }
    const res = await fetch(`/api/products?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    state.products = data.products || [];
    state.categories = data.categories || [];
    renderCategories();
    renderProducts();
  }

  function renderCategories() {
    const cats = ["ทั้งหมด", ...state.categories];
    elCategoryPills.innerHTML = cats
      .map(
        (cat) => `
        <button type="button" class="pill-btn ${cat === state.selectedCategory ? "active" : ""}" data-category="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>`
      )
      .join("");
  }

  function renderProducts() {
    if (!state.products.length) {
      elProductGrid.innerHTML = "";
      elEmptyCatalog.style.display = "block";
      return;
    }
    elEmptyCatalog.style.display = "none";

    // Pure unobstructed image inside .bento-photo-box + clean white Bento card layout
    const useFeatured = state.products.length >= 2;
    elProductGrid.innerHTML = state.products
      .map((product, idx) => {
        const isFeatured = useFeatured && idx === 0;
        const imgHtml = product.cover_url
          ? `<img src="${escapeHtml(product.cover_url)}" alt="${escapeHtml(product.name)}" loading="lazy" />`
          : `<div class="product-image-placeholder">ยังไม่มีรูปตัวอย่าง</div>`;
        const pricePrefix = product.product_type === "clicker_letters" ? "เริ่มต้น " : "";
        const descSnippet =
          isFeatured && product.description
            ? `<p class="bento-desc">${escapeHtml(product.description)}</p>`
            : "";

        return `
          <article class="bento-card ${isFeatured ? "bento-featured" : ""}" data-product-id="${product.id}" tabindex="0" role="button" aria-label="${escapeHtml(product.name)}">
            <div class="bento-photo-box">
              ${imgHtml}
            </div>
            <div class="bento-meta">
              <div class="bento-text-col">
                <h3 class="bento-title">${escapeHtml(product.name)}</h3>
                ${descSnippet}
                <div class="bento-price">${pricePrefix}${formatTHB(product.price)}</div>
              </div>
              <span class="bento-arrow-btn" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
              </span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function pickAvailableColor(options, preferredList, fallbackIdx = 0) {
    if (!options || !options.length) return preferredList[0] || "แดง";
    for (const pref of preferredList) {
      const found = options.find((o) => o.toLowerCase().includes(pref.toLowerCase()));
      if (found) return found;
    }
    return options[fallbackIdx % options.length];
  }

  function syncClickerKeySpecs(product) {
    const letters = clickerChars(state.clickerLetters);
    const opts = product.color_options || [];
    const preset = COLOR_PRESETS.find((p) => p.id === state.clickerPresetId) || COLOR_PRESETS[0];
    const defaultLetter = pickAvailableColor(opts, [preset.letter, "ดำ", "black"], 0);
    const defaultCap = pickAvailableColor(opts, [preset.cap, "ขาว", "white"], 0);

    const nextSpecs = [];
    for (let i = 0; i < letters.length; i++) {
      const prev = state.clickerKeySpecs[i];
      if (prev) {
        nextSpecs.push({
          letter: letters[i],
          letter_color: prev.letter_color,
          cap_color: prev.cap_color,
          base_color: prev.base_color,
        });
      } else {
        const basePref = preset.bases[i % preset.bases.length];
        nextSpecs.push({
          letter: letters[i],
          letter_color: defaultLetter,
          cap_color: defaultCap,
          base_color: pickAvailableColor(opts, [basePref], i),
        });
      }
    }
    state.clickerKeySpecs = nextSpecs;
    if (state.clickerActiveSlot >= nextSpecs.length) {
      state.clickerActiveSlot = Math.max(0, nextSpecs.length - 1);
    }
  }

  function applyColorPreset(product, presetId) {
    const preset = COLOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    state.clickerPresetId = presetId;
    const opts = product.color_options || [];
    const letterCol = pickAvailableColor(opts, [preset.letter, "ดำ", "black"], 0);
    const capCol = pickAvailableColor(opts, [preset.cap, "ขาว", "white"], 0);
    state.clickerSingleBaseColor = pickAvailableColor(opts, [preset.singleBase, ...preset.bases], 0);
    state.clickerKeySpecs = state.clickerKeySpecs.map((sp, i) => ({
      letter: sp.letter,
      letter_color: letterCol,
      cap_color: capCol,
      base_color: pickAvailableColor(opts, [preset.bases[i % preset.bases.length]], i),
    }));
  }

  function openProductModal(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    state.activeProduct = product;
    state.activeImageIndex = 0;
    state.selectedQty = 1;
    state.selectedColor = product.color_options?.[0] || "";
    state.clickerLetters = "AUN";
    state.clickerStyle = "linked";
    state.clickerAddStrap = false;
    state.clickerStrapColor = "ดำ";
    state.clickerExploded = false;
    state.clickerActiveSlot = 0;
    state.clickerKeySpecs = [];
    state.clickerColorTab = "preset";
    state.clickerPresetId = "rainbow";
    state.clickerSingleBaseColor = pickAvailableColor(product.color_options || [], ["แดง", "red", "ส้ม"], 0);
    syncClickerKeySpecs(product);
    applyColorPreset(product, state.clickerPresetId);

    elCatalogView.style.display = "none";
    elStudioView.style.display = "block";
    document.body.classList.add("studio-active");
    renderProductModal();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeProductStudio() {
    if (window.N3DClicker3D) {
      window.N3DClicker3D.dispose();
    }
    state.activeProduct = null;
    document.body.classList.remove("studio-active");
    elStudioView.style.display = "none";
    elCatalogView.style.display = "block";
  }

  function getEmojiSet() {
    return new Set((window.N3D_EMOJIS || []).map((e) => e.ch));
  }

  function clickerChars(raw) {
    const emojiSet = getEmojiSet();
    const out = [];
    for (const ch of Array.from(String(raw || ""))) {
      if (/[a-zA-Z]/.test(ch)) out.push(ch.toUpperCase());
      else if (emojiSet.has(ch)) out.push(ch);
      if (out.length >= 12) break;
    }
    return out;
  }

  function sanitizeAZ(raw) {
    return clickerChars(raw).join("");
  }

  function computeClickerUnitPrice(product) {
    const letters = clickerChars(state.clickerLetters);
    if (!letters.length) return Number(product.price || 0);
    const firstPrice = Number(product.price || 0);
    const extraPrice = Number(product.extra_letter_price ?? 10);
    const strapPrice = state.clickerAddStrap ? Number(product.strap_price ?? 10) : 0;
    return firstPrice + (letters.length - 1) * extraPrice + strapPrice;
  }

  const COLOR_PALETTES = [
    { keys: ["แดง", "red"], swatch: "#DC2626", top: "#EF4444", left: "#DC2626", right: "#B91C1C", cavity: "#7F1D1D" },
    { keys: ["ดำ", "black"], swatch: "#1E293B", top: "#334155", left: "#1E293B", right: "#0F172A", cavity: "#020617" },
    { keys: ["ขาว", "white"], swatch: "#F8FAFC", top: "#FFFFFF", left: "#E2E8F0", right: "#CBD5E1", cavity: "#64748B" },
    { keys: ["ชมพู", "pink"], swatch: "#EC4899", top: "#F472B6", left: "#EC4899", right: "#BE185D", cavity: "#831843" },
    { keys: ["ฟ้า", "น้ำเงิน", "blue", "cyan"], swatch: "#0284C7", top: "#38BDF8", left: "#0284C7", right: "#0369A1", cavity: "#0C4A6E" },
    { keys: ["ม่วง", "purple", "violet"], swatch: "#9333EA", top: "#C084FC", left: "#9333EA", right: "#7E22CE", cavity: "#581C87" },
    { keys: ["เขียว", "green"], swatch: "#16A34A", top: "#4ADE80", left: "#16A34A", right: "#15803D", cavity: "#14532D" },
    { keys: ["เหลือง", "yellow"], swatch: "#EAB308", top: "#FACC15", left: "#EAB308", right: "#CA8A04", cavity: "#713F12" },
    { keys: ["ส้ม", "orange"], swatch: "#F97316", top: "#FB923C", left: "#EA580C", right: "#C2410C", cavity: "#7C2D12" },
  ];

  function resolveColorPalette(colorName) {
    const raw = String(colorName || "").toLowerCase();
    for (const pal of COLOR_PALETTES) {
      if (pal.keys.some((k) => raw.includes(k))) return pal;
    }
    return COLOR_PALETTES[8];
  }

  function isoPt(u, v, z = 0) {
    const COS30 = 0.8660254;
    const SIN30 = 0.5;
    return [
      Number(((u + v) * COS30).toFixed(2)),
      Number(((u - v) * SIN30 - z).toFixed(2)),
    ];
  }

  function ptsAttr(pts) {
    return pts.map((p) => `${p[0]},${p[1]}`).join(" ");
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const clamp = Math.max(0, Math.min(1, t));
    const r = Math.round(a[0] + (b[0] - a[0]) * clamp);
    const g = Math.round(a[1] + (b[1] - a[1]) * clamp);
    const bl = Math.round(a[2] + (b[2] - a[2]) * clamp);
    return `rgb(${r},${g},${bl})`;
  }

  function makeRoundedRectPts(u0, u1, v0, v1, radius, cornerSteps = 5) {
    const r = Math.min(radius, (u1 - u0) / 2, (v1 - v0) / 2);
    const corners = [
      { cu: u1 - r, cv: v1 - r, a0: 0, a1: Math.PI / 2 },
      { cu: u0 + r, cv: v1 - r, a0: Math.PI / 2, a1: Math.PI },
      { cu: u0 + r, cv: v0 + r, a0: Math.PI, a1: 1.5 * Math.PI },
      { cu: u1 - r, cv: v0 + r, a0: 1.5 * Math.PI, a1: 2 * Math.PI },
    ];
    const pts = [];
    for (const c of corners) {
      for (let i = 0; i <= cornerSteps; i++) {
        const ang = c.a0 + ((c.a1 - c.a0) * i) / cornerSteps;
        pts.push([c.cu + r * Math.cos(ang), c.cv + r * Math.sin(ang)]);
      }
    }
    return pts;
  }

  function resampleClosedPoly(pts, count) {
    const segLens = [];
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segLens.push(len);
      total += len;
    }
    const out = [];
    let segIdx = 0;
    let acc = 0;
    for (let k = 0; k < count; k++) {
      const target = (total * k) / count;
      while (segIdx < segLens.length - 1 && acc + segLens[segIdx] < target) {
        acc += segLens[segIdx];
        segIdx++;
      }
      const a = pts[segIdx];
      const b = pts[(segIdx + 1) % pts.length];
      const segL = segLens[segIdx] || 1;
      const frac = Math.max(0, Math.min(1, (target - acc) / segL));
      out.push([a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac]);
    }
    return out;
  }

  function makeScallopedRectPts(u0, u1, v0, v1, radius = 6, totalBumps = 28, bumpAmp = 2.2) {
    const basePoly = makeRoundedRectPts(u0, u1, v0, v1, radius, 6);
    const samples = totalBumps * 6;
    const uniform = resampleClosedPoly(basePoly, samples);
    const out = [];
    for (let i = 0; i < samples; i++) {
      const prev = uniform[(i - 1 + samples) % samples];
      const next = uniform[(i + 1) % samples];
      const tu = next[0] - prev[0];
      const tv = next[1] - prev[1];
      const tLen = Math.hypot(tu, tv) || 1;
      // Outward normal for CCW loop
      const nu = tv / tLen;
      const nv = -tu / tLen;
      const phase = (i / samples) * totalBumps * Math.PI;
      const offset = bumpAmp * Math.abs(Math.sin(phase));
      out.push([uniform[i][0] + nu * offset, uniform[i][1] + nv * offset]);
    }
    return out;
  }

  function drawExtrudedShape(pts2d, z0, z1, colors) {
    const n = pts2d.length;
    const quads = [];
    for (let i = 0; i < n; i++) {
      const a = pts2d[i];
      const b = pts2d[(i + 1) % n];
      const du = b[0] - a[0];
      const dv = b[1] - a[1];
      const len = Math.hypot(du, dv);
      if (len < 1e-4) continue;
      const nu = dv / len;
      const nv = -du / len;
      // Viewer looks from (+u, -v), so visible front faces satisfy (nu - nv) > -0.08
      const viewDot = (nu - nv) / 1.4142;
      if (viewDot <= -0.08) continue;

      const midU = (a[0] + b[0]) / 2;
      const midV = (a[1] + b[1]) / 2;
      // Studio light from front-left (-u, -v) vs shaded right (+u)
      const shadeT = Math.max(0, Math.min(1, 0.5 + 0.45 * nu + 0.35 * nv));
      const fill = mixHex(colors.left, colors.right, shadeT);

      const pTopA = isoPt(a[0], a[1], z1);
      const pTopB = isoPt(b[0], b[1], z1);
      const pBotB = isoPt(b[0], b[1], z0);
      const pBotA = isoPt(a[0], a[1], z0);
      quads.push({
        depth: midU - midV,
        svg: `<polygon points="${ptsAttr([pTopA, pTopB, pBotB, pBotA])}" fill="${fill}" stroke="${fill}" stroke-width="0.45" stroke-linejoin="round" />`,
      });
    }

    quads.sort((x, y) => x.depth - y.depth);
    const topPts = pts2d.map((p) => isoPt(p[0], p[1], z1));
    return `
      ${quads.map((q) => q.svg).join("")}
      <polygon points="${ptsAttr(topPts)}" fill="${colors.top}" stroke="${colors.left}" stroke-width="0.7" stroke-linejoin="round" />
    `;
  }

  function drawIsoKeycap(uCenter, vCenter, zBase, spec, idx, isSelectedSlot) {
    const half = 19.5;
    const u0 = uCenter - half;
    const u1 = uCenter + half;
    const v0 = vCenter - half;
    const v1 = vCenter + half;
    const zTop = zBase + 15;

    const capPal = resolveColorPalette(spec.cap_color);
    const letterPal = resolveColorPalette(spec.letter_color);
    const keyColors = {
      top: capPal.top,
      left: capPal.left,
      right: capPal.right,
    };

    const keyPoly = makeRoundedRectPts(u0, u1, v0, v1, 5.5, 4);
    const centerTop = isoPt(uCenter, vCenter, zTop);
    const centerSide = isoPt(uCenter, vCenter, zTop - 2.3);
    const letterFace = letterPal.swatch === "#F8FAFC" ? "#FFFFFF" : letterPal.swatch;
    const letterSide = letterPal.right;
    const letterOutline = letterPal.swatch === "#F8FAFC" ? 'stroke="#94A3B8" stroke-width="0.8"' : "";

    const ringPts = makeRoundedRectPts(u0 - 1.5, u1 + 1.5, v0 - 1.5, v1 + 1.5, 6.2, 3).map((p) =>
      isoPt(p[0], p[1], zTop + 0.5)
    );
    const activeRing = isSelectedSlot
      ? `<polygon points="${ptsAttr(ringPts)}" fill="none" stroke="#FF7A00" stroke-width="1.6" stroke-dasharray="3 2" />`
      : "";

    return `
      <g class="iso-keycap-group" data-preview-key="${idx}">
        ${drawExtrudedShape(keyPoly, zBase, zTop, keyColors)}
        ${activeRing}
        <g transform="matrix(0.8660254, 0.5, -0.8660254, 0.5, ${centerSide[0]}, ${centerSide[1]})">
          <text x="0" y="0" text-anchor="middle" dominant-baseline="central"
            font-family="Plus Jakarta Sans, Arial Black, sans-serif" font-weight="900" font-size="25" fill="${letterSide}">${escapeHtml(spec.letter)}</text>
        </g>
        <g transform="matrix(0.8660254, 0.5, -0.8660254, 0.5, ${centerTop[0]}, ${centerTop[1]})">
          <text x="0" y="0" text-anchor="middle" dominant-baseline="central"
            font-family="Plus Jakarta Sans, Arial Black, sans-serif" font-weight="900" font-size="25" fill="${letterFace}" ${letterOutline}>${escapeHtml(spec.letter)}</text>
        </g>
      </g>
    `;
  }

  function drawHorizontalLanyard(centerX, topY) {
    return `
      <g transform="translate(${centerX - 54}, ${topY})">
        <!-- Drop shadow on slicer plate -->
        <g transform="translate(0, 4)" opacity="0.16">
          <path d="M 22 14 C 10 8, 2 9, 2 14 C 2 19, 10 20, 22 14" fill="none" stroke="#0F172A" stroke-width="5" stroke-linecap="round" />
          <rect x="20" y="7" width="22" height="14" rx="5" fill="#0F172A" />
          <path d="M 41 11 C 68 4, 106 3, 106 14 C 106 25, 68 24, 41 17" fill="none" stroke="#0F172A" stroke-width="5.5" stroke-linecap="round" />
        </g>
        <!-- Small end loop -->
        <path d="M 22 14 C 10 7, 2 9, 2 14 C 2 19, 10 21, 22 14"
          fill="none" stroke="#DC2626" stroke-width="4.2" stroke-linecap="round" />
        <!-- Main horizontal strap loop -->
        <path d="M 41 11 C 68 4, 106 3, 106 14 C 106 25, 68 24, 41 17"
          fill="none" stroke="#EF4444" stroke-width="4.8" stroke-linecap="round" />
        <!-- Knotted coil -->
        <rect x="20" y="7" width="22" height="14" rx="5" fill="#DC2626" stroke="#991B1B" stroke-width="1" />
        <line x1="25" y1="7" x2="25" y2="21" stroke="#991B1B" stroke-width="1.2" />
        <line x1="30" y1="7" x2="30" y2="21" stroke="#991B1B" stroke-width="1.2" />
        <line x1="35" y1="7" x2="35" y2="21" stroke="#991B1B" stroke-width="1.2" />
      </g>
    `;
  }

  function buildTopDownClickerPreviewMarkup() {
    const letters = clickerChars(state.clickerLetters);
    if (!letters.length) {
      return `<span style="color:#475569; font-size:0.9rem;">พิมพ์ตัวอักษร A-Z ในช่องด้านขวาเพื่อดูตัวอย่าง</span>`;
    }

    const n = letters.length;
    let svgBody = "";
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;

    if (state.clickerStyle === "single_base") {
      // Top-down horizontal unified rounded base
      const step = 52;
      const w = (n - 1) * step + 64;
      const h = 64;
      const x0 = -w / 2;
      const y0 = -h / 2;
      const pal = resolveColorPalette(state.clickerSingleBaseColor);

      // Left eyelet tab
      svgBody += `
        <circle cx="${x0 - 6}" cy="0" r="11" fill="${pal.left}" stroke="${pal.right}" stroke-width="1.4" />
        <circle cx="${x0 - 6}" cy="0" r="4.5" fill="#F5F7FA" />
      `;
      // Shadow + base + dark inner cavity
      svgBody += `<rect x="${x0}" y="${y0 + 5}" width="${w}" height="${h}" rx="15" fill="rgba(15,23,42,0.16)" />`;
      svgBody += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="15" fill="${pal.top}" stroke="${pal.right}" stroke-width="1.6" />`;
      svgBody += `<rect x="${x0 + 6}" y="${y0 + 6}" width="${w - 12}" height="${h - 12}" rx="11" fill="${pal.cavity}" />`;

      for (let i = 0; i < n; i++) {
        const cx = x0 + 32 + i * step;
        const spec = state.clickerKeySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
        const capPal = resolveColorPalette(spec.cap_color);
        const letPal = resolveColorPalette(spec.letter_color);
        const isActive = state.clickerColorTab === "custom" && i === state.clickerActiveSlot;
        const lFace = letPal.swatch === "#F8FAFC" ? "#FFFFFF" : letPal.swatch;
        const lStroke = letPal.swatch === "#F8FAFC" ? 'stroke="#94A3B8" stroke-width="0.9"' : "";

        svgBody += `
          <g class="iso-keycap-group" data-preview-key="${i}">
            <rect x="${cx - 21}" y="-19" width="42" height="42" rx="9" fill="${capPal.right}" />
            <rect x="${cx - 21}" y="-22" width="42" height="42" rx="9" fill="${capPal.top}" stroke="${capPal.left}" stroke-width="1.2" />
            ${isActive ? `<rect x="${cx - 23}" y="-24" width="46" height="46" rx="10" fill="none" stroke="#16A34A" stroke-width="2" stroke-dasharray="4 2" />` : ""}
            <text x="${cx}" y="0" text-anchor="middle" dominant-baseline="central"
              font-family="Plus Jakarta Sans, Arial Black, sans-serif" font-weight="900" font-size="25" fill="${lFace}" ${lStroke}>${escapeHtml(spec.letter)}</text>
          </g>
        `;
      }

      minX = x0 - 28;
      maxX = x0 + w + 24;
      minY = -50;
      maxY = 50;

      if (state.clickerAddStrap) {
        const strapY = 54;
        svgBody += drawHorizontalLanyard(0, strapY);
        maxY = strapY + 42;
      }
    } else {
      // Top-down vertical scalloped stack (matches reference screenshot!)
      const step = 62;
      const half = 27;
      for (let i = 0; i < n; i++) {
        const cy = i * step;
        const spec = state.clickerKeySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
        const pal = resolveColorPalette(spec.base_color);
        const capPal = resolveColorPalette(spec.cap_color);
        const letPal = resolveColorPalette(spec.letter_color);
        const isActive = state.clickerColorTab === "custom" && i === state.clickerActiveSlot;
        const lFace = letPal.swatch === "#F8FAFC" ? "#FFFFFF" : letPal.swatch;
        const lStroke = letPal.swatch === "#F8FAFC" ? 'stroke="#94A3B8" stroke-width="0.9"' : "";

        // Top keyring eyelet on first piece
        if (i === 0) {
          svgBody += `
            <circle cx="0" cy="${cy - half - 5}" r="10" fill="${pal.top}" stroke="${pal.right}" stroke-width="1.5" />
            <circle cx="0" cy="${cy - half - 5}" r="4.2" fill="#F5F7FA" />
          `;
        }

        const scalloped = makeScallopedRectPts(-half, half, cy - half, cy + half, 6, 28, 2.2);
        const shPts = scalloped.map((p) => `${p[0].toFixed(1)},${(p[1] + 4).toFixed(1)}`).join(" ");
        const topPts = scalloped.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

        svgBody += `<polygon points="${shPts}" fill="rgba(15,23,42,0.16)" />`;
        svgBody += `<polygon points="${topPts}" fill="${pal.top}" stroke="${pal.right}" stroke-width="1.5" stroke-linejoin="round" />`;
        svgBody += `<rect x="-22" y="${cy - 22}" width="44" height="44" rx="9" fill="${pal.cavity}" />`;
        svgBody += `
          <g class="iso-keycap-group" data-preview-key="${i}">
            <rect x="-19" y="${cy - 17}" width="38" height="38" rx="8" fill="${capPal.right}" />
            <rect x="-19" y="${cy - 20}" width="38" height="38" rx="8" fill="${capPal.top}" stroke="${capPal.left}" stroke-width="1.2" />
            ${isActive ? `<rect x="-21" y="${cy - 22}" width="42" height="42" rx="9" fill="none" stroke="#16A34A" stroke-width="2" stroke-dasharray="4 2" />` : ""}
            <text x="0" y="${cy - 1}" text-anchor="middle" dominant-baseline="central"
              font-family="Plus Jakarta Sans, Arial Black, sans-serif" font-weight="900" font-size="24" fill="${lFace}" ${lStroke}>${escapeHtml(spec.letter)}</text>
          </g>
        `;
      }

      minX = -52;
      maxX = 52;
      minY = -half - 22;
      maxY = (n - 1) * step + half + 18;

      if (state.clickerAddStrap) {
        // Vertical knotted lanyard alongside stack + horizontal note fallback
        const lx = 54;
        const totalH = Math.max(120, (n - 1) * step + 30);
        const lyTop = -14;
        const lyBot = lyTop + totalH;
        const knotY = lyTop + totalH * 0.58;
        svgBody += `
          <g>
            <path d="M ${lx + 14} ${knotY} C ${lx - 4} ${lyTop + 10}, ${lx + 2} ${lyTop - 16}, ${lx + 18} ${lyTop - 16} C ${lx + 34} ${lyTop - 16}, ${lx + 40} ${lyTop + 10}, ${lx + 22} ${knotY}"
              fill="none" stroke="rgba(15,23,42,0.14)" stroke-width="7.5" stroke-linecap="round" transform="translate(3,4)" />
            <path d="M ${lx + 14} ${knotY} C ${lx - 4} ${lyTop + 10}, ${lx + 2} ${lyTop - 16}, ${lx + 18} ${lyTop - 16} C ${lx + 34} ${lyTop - 16}, ${lx + 40} ${lyTop + 10}, ${lx + 22} ${knotY}"
              fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round" />
            <circle cx="${lx + 18}" cy="${lyBot - 4}" r="11" fill="none" stroke="#CBD5E1" stroke-width="3.5" />
            <path d="M ${lx + 14} ${knotY + 20} C ${lx + 8} ${lyBot - 16}, ${lx + 28} ${lyBot - 16}, ${lx + 22} ${knotY + 20}"
              fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" />
            <rect x="${lx + 10}" y="${knotY - 2}" width="16" height="24" rx="5" fill="#DC2626" stroke="#991B1B" stroke-width="1.2" />
            <line x1="${lx + 10}" y1="${knotY + 4}" x2="${lx + 26}" y2="${knotY + 4}" stroke="#991B1B" stroke-width="1.2" />
            <line x1="${lx + 10}" y1="${knotY + 10}" x2="${lx + 26}" y2="${knotY + 10}" stroke="#991B1B" stroke-width="1.2" />
            <line x1="${lx + 10}" y1="${knotY + 16}" x2="${lx + 26}" y2="${knotY + 16}" stroke="#991B1B" stroke-width="1.2" />
          </g>
        `;
        maxX = lx + 56;
        maxY = Math.max(maxY, lyBot + 18);
      }
    }

    const vbW = maxX - minX;
    const vbH = maxY - minY;
    return `
      <svg class="clicker-iso-svg" viewBox="${minX} ${minY} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet">
        ${svgBody}
      </svg>
      <span class="clicker-preview-hint">คลิกที่ปุ่มตัวอักษรเพื่อทดสอบกด</span>
    `;
  }

  function buildClickerPreviewMarkup() {
    if (state.clickerViewMode === "iso3d") {
      return buildIso3DClickerPreviewMarkup();
    }
    return buildTopDownClickerPreviewMarkup();
  }

  function buildIso3DClickerPreviewMarkup() {
    const letters = clickerChars(state.clickerLetters);
    if (!letters.length) {
      return `<span style="color:#475569; font-size:0.86rem;">พิมพ์ตัวอักษร A-Z ในช่องด้านล่างเพื่อดูพรีวิว 3D</span>`;
    }

    const STEP = 54;
    const BASE_H = 30;
    const n = letters.length;
    const allPts = [];

    let modelSvg = "";
    if (state.clickerStyle === "single_base") {
      const u0 = -32;
      const u1 = (n - 1) * STEP + 32;
      const v0 = -31;
      const v1 = 31;
      const pal = resolveColorPalette(state.clickerSingleBaseColor);
      const basePoly = makeRoundedRectPts(u0, u1, v0, v1, 9, 5);
      const pocketPoly = makeRoundedRectPts(u0 + 6, u1 - 6, v0 + 6, v1 - 6, 5, 3);

      const sh = basePoly.map((p) => isoPt(p[0], p[1], 0));
      modelSvg += `<polygon points="${ptsAttr(sh)}" fill="rgba(15,23,42,0.18)" transform="translate(0,5)" />`;
      modelSvg += drawExtrudedShape(basePoly, 0, BASE_H, pal);
      modelSvg += `<polygon points="${ptsAttr(pocketPoly.map((p) => isoPt(p[0], p[1], BASE_H + 0.3)))}" fill="${pal.cavity}" />`;
      allPts.push(...sh, isoPt(u0, v1, BASE_H + 18), isoPt(u1, v0, BASE_H + 18));

      for (let i = 0; i < n; i++) {
        const uc = i * STEP;
        const spec = state.clickerKeySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
        modelSvg += drawIsoKeycap(uc, 0, BASE_H - 2, spec, i, i === state.clickerActiveSlot);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const uc = i * STEP;
        const u0 = uc - 25.5;
        const u1 = uc + 25.5;
        const v0 = -25.5;
        const v1 = 25.5;
        const spec = state.clickerKeySpecs[i] || { letter: letters[i], letter_color: "ดำ", cap_color: "ขาว", base_color: "แดง" };
        const pal = resolveColorPalette(spec.base_color);
        const scallopedPoly = makeScallopedRectPts(u0, u1, v0, v1, 6, 28, 2.2);
        const pocketPoly = makeRoundedRectPts(u0 + 4.5, u1 - 4.5, v0 + 4.5, v1 - 4.5, 4.5, 3);

        const sh = scallopedPoly.map((p) => isoPt(p[0], p[1], 0));
        modelSvg += `<polygon points="${ptsAttr(sh)}" fill="rgba(15,23,42,0.16)" transform="translate(0,5)" />`;
        modelSvg += drawExtrudedShape(scallopedPoly, 0, BASE_H, pal);
        modelSvg += `<polygon points="${ptsAttr(pocketPoly.map((p) => isoPt(p[0], p[1], BASE_H + 0.3)))}" fill="${pal.cavity}" />`;
        modelSvg += drawIsoKeycap(uc, 0, BASE_H - 2, spec, i, i === state.clickerActiveSlot);
        allPts.push(...sh, isoPt(u0 - 2.5, v1 + 2.5, BASE_H + 18), isoPt(u1 + 2.5, v0 - 2.5, BASE_H + 18));
      }
    }

    if (state.clickerAddStrap) {
      const mXs = allPts.map((p) => p[0]);
      const mYs = allPts.map((p) => p[1]);
      const centerX = (Math.min(...mXs) + Math.max(...mXs)) / 2;
      const strapTopY = Math.max(...mYs) + 14;
      modelSvg += drawHorizontalLanyard(centerX, strapTopY);
      allPts.push([centerX - 58, strapTopY], [centerX + 58, strapTopY + 34]);
    }

    const xs = allPts.map((p) => p[0]);
    const ys = allPts.map((p) => p[1]);
    const minX = Math.min(...xs) - 24;
    const maxX = Math.max(...xs) + 24;
    const minY = Math.min(...ys) - 20;
    const maxY = Math.max(...ys) + 26;
    const vbW = maxX - minX;
    const vbH = maxY - minY;

    let gridLines = "";
    const gridMin = -500;
    const gridMax = 1000;
    const gridStep = 24;
    for (let g = gridMin; g <= gridMax; g += gridStep) {
      const a1 = isoPt(g, -400, 0);
      const a2 = isoPt(g, 400, 0);
      gridLines += `<line x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}" stroke="#CBD5E1" stroke-width="0.65" />`;
      const b1 = isoPt(-300, g, 0);
      const b2 = isoPt(900, g, 0);
      gridLines += `<line x1="${b1[0]}" y1="${b1[1]}" x2="${b2[0]}" y2="${b2[1]}" stroke="#CBD5E1" stroke-width="0.65" />`;
    }

    return `
      <svg class="clicker-iso-svg" viewBox="${minX} ${minY} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet">
        <g opacity="0.72">${gridLines}</g>
        ${modelSvg}
      </svg>
      <span class="clicker-preview-hint">คลิกที่ปุ่มตัวอักษรเพื่อเลือกแก้ไขสีหรือทดสอบกด</span>
    `;
  }

  function renderColorChipRow(options, selectedVal, dataAttr) {
    return options
      .map((col) => {
        const pal = resolveColorPalette(col);
        return `
          <button type="button" class="color-chip-inline ${col === selectedVal ? "selected" : ""}" ${dataAttr}="${escapeHtml(col)}">
            <span class="color-dot" style="background:${pal.swatch};"></span>
            ${escapeHtml(col)}
          </button>`;
      })
      .join("");
  }

  function buildClickerEmojiPickerMarkup() {
    const emojis = window.N3D_EMOJIS || [];
    const chars = clickerChars(state.clickerLetters);
    if (state.clickerEmojiTarget >= chars.length) state.clickerEmojiTarget = -1;
    const filtered = state.clickerEmojiCat === "all"
      ? emojis
      : emojis.filter((e) => e.cat === state.clickerEmojiCat);
    const targetLabel = state.clickerEmojiTarget >= 0
      ? `เปลี่ยนปุ่ม ${state.clickerEmojiTarget + 1}:${chars[state.clickerEmojiTarget]}`
      : "เพิ่มต่อท้าย";

    return `
      <div class="emoji-target-strip">
        <button type="button" class="emoji-target-pill ${state.clickerEmojiTarget === -1 ? "active" : ""}" data-emoji-target="-1">
          + เพิ่มต่อท้าย
        </button>
        ${chars
          .map(
            (ch, idx) => `
          <button type="button" class="emoji-target-pill ${state.clickerEmojiTarget === idx ? "active" : ""}" data-emoji-target="${idx}">
            ${idx + 1}:${escapeHtml(ch)}
          </button>`
          )
          .join("")}
      </div>
      <div class="emoji-cat-strip">
        ${EMOJI_CATS.map(
          (c) => `
          <button type="button" class="emoji-cat-pill ${state.clickerEmojiCat === c.id ? "active" : ""}" data-emoji-cat="${c.id}">
            ${escapeHtml(c.label)}
          </button>`
        ).join("")}
      </div>
      <div class="emoji-grid">
        <button type="button" class="emoji-tile-btn emoji-none-btn" data-emoji-remove="1" title="ลบปุ่มที่เลือก / ไม่ใส่">
          ไม่ใส่
        </button>
        ${filtered
          .map((e) => {
            const isSel = state.clickerEmojiTarget >= 0 && chars[state.clickerEmojiTarget] === e.ch;
            const pathsHtml = e.d.map((dStr) => `<path d="${dStr}" />`).join("");
            const holesHtml = (e.holes || []).map((hStr) => `<path d="${hStr}" fill="#f8fafc" />`).join("");
            return `
              <button type="button" class="emoji-tile-btn ${isSel ? "selected" : ""}" data-emoji-pick="${escapeHtml(e.ch)}" title="${escapeHtml(e.label)}">
                <svg viewBox="0 0 24 24" class="emoji-tile-svg" fill="currentColor" aria-hidden="true">
                  ${pathsHtml}${holesHtml}
                </svg>
              </button>`;
          })
          .join("")}
      </div>
      <div style="font-size:0.75rem; color:#64748b; margin-top:8px;">
        โหมด: <strong>${escapeHtml(targetLabel)}</strong> • ลายเส้นนูน 3D สีเดียวกับตัวอักษร
      </div>
    `;
  }

  function buildClickerColorEditorMarkup(product) {
    const letters = clickerChars(state.clickerLetters);
    if (!letters.length) return "";
    syncClickerKeySpecs(product);
    const opts = product.color_options?.length
      ? product.color_options
      : ["แดง", "ดำ", "ขาว", "ชมพู", "ฟ้า", "ม่วง", "เขียว", "เหลือง"];
    const slotIdx = Math.min(state.clickerActiveSlot, state.clickerKeySpecs.length - 1);
    const activeSpec = state.clickerKeySpecs[slotIdx];
    const isLinked = state.clickerStyle === "linked";

    const tabsHeader = `
      <div class="color-mode-tabs">
        <button type="button" class="color-mode-tab ${state.clickerColorTab === "preset" ? "active" : ""}" data-color-tab="preset">ชุดสีสำเร็จ</button>
        <button type="button" class="color-mode-tab ${state.clickerColorTab === "custom" ? "active" : ""}" data-color-tab="custom">แต่ละปุ่ม</button>
      </div>
    `;

    if (state.clickerColorTab === "preset") {
      const presetsHtml = COLOR_PRESETS.map((pr) => {
        const dots = [...pr.bases.slice(0, 4), pr.cap]
          .map((c) => `<span class="color-dot" style="background:${resolveColorPalette(c).swatch};"></span>`)
          .join("");
        return `
          <button type="button" class="preset-card ${state.clickerPresetId === pr.id ? "selected" : ""}" data-preset-id="${pr.id}">
            <div class="preset-dots">${dots}</div>
            <div class="preset-name">${escapeHtml(pr.name)}</div>
          </button>`;
      }).join("");
      return `${tabsHeader}<div class="preset-grid">${presetsHtml}</div>`;
    }

    const slotTabsHtml = state.clickerKeySpecs
      .map((sp, idx) => {
        const lPal = resolveColorPalette(sp.letter_color).swatch;
        const cPal = resolveColorPalette(sp.cap_color).swatch;
        const bPal = resolveColorPalette(isLinked ? sp.base_color : state.clickerSingleBaseColor).swatch;
        return `
          <button type="button" class="slot-tab-btn ${idx === slotIdx ? "active" : ""}" data-slot-idx="${idx}">
            <span>${idx + 1}:${escapeHtml(sp.letter)}</span>
            <span class="slot-dots">
              <span class="color-dot" style="background:${lPal};" title="สีอักษร"></span>
              <span class="color-dot" style="background:${cPal};" title="สีฐานบน"></span>
              <span class="color-dot" style="background:${bPal};" title="สีฐานล่าง"></span>
            </span>
          </button>`;
      })
      .join("");

    return `
      ${tabsHeader}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <span class="form-label" style="margin:0; font-size:0.8rem; color:#475569;">คลิกเลือกปุ่มที่ต้องการปรับสี</span>
        <button type="button" id="apply-colors-all-btn" class="btn btn-ghost btn-sm" style="padding:4px 10px; font-size:0.75rem;">
          ใช้สีตัวนี้กับทุกตัว
        </button>
      </div>
      <div class="slot-tabs">${slotTabsHtml}</div>

      <div class="color-section-box">
        <div style="margin-bottom:10px;">
          <span class="color-row-label">สีตัวอักษร (${slotIdx + 1}:${escapeHtml(activeSpec.letter)}) — ${escapeHtml(activeSpec.letter_color)}</span>
          <div class="color-options" style="margin-top:4px;">
            ${renderColorChipRow(opts, activeSpec.letter_color, "data-set-letter-color")}
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <span class="color-row-label">สีฐานบน / ตัวปุ่ม (${slotIdx + 1}:${escapeHtml(activeSpec.letter)}) — ${escapeHtml(activeSpec.cap_color)}</span>
          <div class="color-options" style="margin-top:4px;">
            ${renderColorChipRow(opts, activeSpec.cap_color, "data-set-cap-color")}
          </div>
        </div>

        <div>
          <span class="color-row-label">
            ${
              isLinked
                ? `สีฐานล่าง (${slotIdx + 1}:${escapeHtml(activeSpec.letter)}) — ${escapeHtml(activeSpec.base_color)}`
                : `สีฐานล่างรวม (ฐานเดียวทั้งชิ้น) — ${escapeHtml(state.clickerSingleBaseColor)}`
            }
          </span>
          <div class="color-options" style="margin-top:4px;">
            ${renderColorChipRow(
              opts,
              isLinked ? activeSpec.base_color : state.clickerSingleBaseColor,
              "data-set-base-color"
            )}
          </div>
        </div>
      </div>
    `;
  }

  function getClicker3DConfig() {
    return {
      letters: sanitizeAZ(state.clickerLetters),
      style: state.clickerStyle,
      addStrap: state.clickerAddStrap,
      strapColor: state.clickerStrapColor,
      exploded: state.clickerExploded,
      singleBaseColor: state.clickerSingleBaseColor,
      keySpecs: state.clickerKeySpecs,
      activeSlot: state.clickerActiveSlot,
      colorTab: state.clickerColorTab,
    };
  }

  function downloadPreviewPng() {
    if (window.N3DClicker3D) {
      const dataUrl = window.N3DClicker3D.capturePng();
      if (dataUrl) {
        const a = document.createElement("a");
        a.download = `N3D-Clicker-3D-${sanitizeAZ(state.clickerLetters) || "preview"}.png`;
        a.href = dataUrl;
        a.click();
        showToast("บันทึกรูปโมเดล 3D เรียบร้อย");
        return;
      }
    }
    showToast("ยังไม่มีโมเดลให้บันทึกครับ");
  }

  function renderProductModal() {
    const p = state.activeProduct;
    if (!p) return;

    const images = p.images && p.images.length ? p.images : [];
    const mainImgUrl = images[state.activeImageIndex]?.image_url || p.cover_url || "";
    const statusInfo = STOCK_LABELS[p.stock_status] || { text: p.stock_status, cls: "badge-pending" };
    const isOut = p.stock_status === "out_of_stock";
    const isClicker = p.product_type === "clicker_letters";
    const displayPrice = isClicker ? computeClickerUnitPrice(p) : Number(p.price);

    const lettersList = clickerChars(state.clickerLetters);
    const lettersClean = lettersList.join("");
    const extraCount = Math.max(0, lettersList.length - 1);
    const extraFee = Number(p.extra_letter_price ?? 10);
    const strapFee = Number(p.strap_price ?? 10);
    const strapColors = p.color_options?.length
      ? p.color_options
      : ["ดำ", "แดง", "ขาว", "ชมพู", "ฟ้า", "ม่วง", "เขียว", "เหลือง"];

    if (isClicker) {
      elStudioView.innerHTML = `
        <div class="studio-grid">
          <div class="studio-preview-col">
            <div class="studio-preview-card">
              <span class="studio-preview-badge">3D Live Preview</span>
              <div id="clicker-3d-stage" class="studio-3d-canvas-wrap"></div>
              <div class="studio-3d-hint">ลากเมาส์เพื่อหมุนดูรอบตัว 360° • ซูมเข้า-ออกได้ • คลิกปุ่มอักษรเพื่อกดเล่น</div>
              <div class="studio-preview-tools">
                <button type="button" id="toggle-explode-btn" class="studio-tool-pill ${state.clickerExploded ? "active" : ""}">แยกชิ้นดู</button>
                <button type="button" id="save-preview-png-btn" class="studio-tool-pill">เซฟรูป</button>
                <button type="button" id="reset-3d-cam-btn" class="studio-tool-pill">รีเซ็ตมุมมอง</button>
              </div>
            </div>

            <div class="studio-back-row">
              <button type="button" id="studio-back-btn" class="studio-back-btn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                ดูสินค้าทั้งหมด
              </button>
            </div>
          </div>

          <div class="studio-controls-col">
            <div>
              <h1 class="studio-heading">ออกแบบพวงกุญแจ ตัวอักษรของคุณเอง</h1>
              <p class="studio-subheading">${escapeHtml(p.name)} • ${escapeHtml(p.material || "PLA+")}</p>
            </div>

            <div class="step-card">
              <div class="step-card-head">
                <span class="step-badge-title"><span class="step-num">1</span> ชื่อ</span>
                <span id="clicker-count-label" style="font-family:var(--font-mono); font-size:0.8rem; color:#475569;">${lettersList.length}/12</span>
              </div>
              <div style="display:flex; gap:8px;">
                <input id="clicker-letters-input" class="form-control" type="text" maxlength="24"
                  value="${escapeHtml(lettersClean)}"
                  placeholder="พิมพ์ชื่อ A-Z หรือใส่อีโมจิ"
                  style="font-family:var(--font-mono); font-size:1.15rem; font-weight:700; letter-spacing:0.12em;" />
                <button type="button" id="clicker-clear-btn" class="btn btn-ghost btn-sm">ล้าง</button>
              </div>
              <div style="font-size:0.76rem; color:#64748b; margin-top:6px;">
                ตัวอักษร A-Z และอีโมจิ รวมสูงสุด 12 ปุ่ม • ตัวแรก ${formatTHB(p.price)} ตัวต่อไป +${formatTHB(extraFee)}/ตัว
              </div>
            </div>

            <div class="step-card">
              <div class="step-card-head">
                <span class="step-badge-title"><span class="step-num">2</span> อีโมจิ</span>
                <span style="font-size:0.76rem; color:#64748b;">เพิ่มต่อท้ายหรือเปลี่ยนปุ่ม</span>
              </div>
              <div id="clicker-emoji-picker-container">
                ${buildClickerEmojiPickerMarkup()}
              </div>
            </div>

            <div class="step-card">
              <div class="step-card-head">
                <span class="step-badge-title"><span class="step-num">3</span> แบบฐาน</span>
              </div>
              <div class="style-card-grid" style="margin-top:0;">
                ${Object.entries(CLICKER_STYLES)
                  .map(
                    ([key, info]) => `
                  <button type="button" class="style-option-card ${state.clickerStyle === key ? "selected" : ""}" data-clicker-style="${key}">
                    <strong>${escapeHtml(info.title)}</strong>
                    <span>${escapeHtml(info.desc)}</span>
                  </button>`
                  )
                  .join("")}
              </div>
            </div>

            <div class="step-card">
              <div class="step-card-head">
                <span class="step-badge-title"><span class="step-num">4</span> สี</span>
                <span style="font-size:0.76rem; color:#64748b;">สีปุ่มและสีฐาน เลือกได้ทุกปุ่ม</span>
              </div>
              <div id="clicker-color-editor-container">
                ${buildClickerColorEditorMarkup(p)}
              </div>
            </div>

            <div class="step-card">
              <div class="step-card-head">
                <span class="step-badge-title"><span class="step-num">5</span> เชือก</span>
                <span id="strap-status-label" style="font-size:0.78rem; color:#64748b;">${state.clickerAddStrap ? `ใส่เชือกสี${escapeHtml(state.clickerStrapColor)} (+${formatTHB(strapFee)})` : "ไม่ใส่เชือก"}</span>
              </div>
              <div class="strap-choice-grid">
                <button type="button" class="strap-choice-btn ${!state.clickerAddStrap ? "active" : ""}" data-strap-choice="false">
                  ไม่ใส่เชือก
                </button>
                <button type="button" class="strap-choice-btn ${state.clickerAddStrap ? "active" : ""}" data-strap-choice="true">
                  ใส่เชือก (+${formatTHB(strapFee)})
                </button>
              </div>
              <div id="strap-color-picker-wrap" style="display:${state.clickerAddStrap ? "block" : "none"};">
                <div class="strap-color-dots">
                  ${strapColors
                    .map(
                      (col) => `
                    <button type="button" class="strap-dot-btn ${col === state.clickerStrapColor ? "selected" : ""}" data-strap-color="${escapeHtml(col)}" title="${escapeHtml(col)}" style="background:${resolveColorPalette(col).swatch};"></button>`
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div class="studio-checkout-bar">
              <div>
                <div style="font-size:0.76rem; color:#64748b;">
                  ราคาต่อชิ้น (${lettersClean.length || 1} ตัว)
                </div>
                <div id="modal-live-price" style="font-family:var(--font-mono); font-size:1.45rem; font-weight:800; color:#dc2626;">
                  ${formatTHB(displayPrice)}
                </div>
                <div id="clicker-price-breakdown" style="font-size:0.74rem; color:#64748b;">
                  ตัวแรก ${formatTHB(p.price)} + ถัดไป (${extraCount}×${formatTHB(extraFee)})${state.clickerAddStrap ? ` + เชือก ${formatTHB(strapFee)}` : ""}
                </div>
              </div>

              <div style="display:flex; align-items:center; gap:10px; flex:1; justify-content:flex-end;">
                <div class="qty-control">
                  <button type="button" id="modal-qty-minus" ${isOut ? "disabled" : ""}>−</button>
                  <span id="modal-qty-val">${state.selectedQty}</span>
                  <button type="button" id="modal-qty-plus" ${isOut ? "disabled" : ""}>+</button>
                </div>
                <button type="button" id="modal-add-cart-btn" class="btn btn-emerald" style="min-width:165px;" ${isOut || !lettersClean.length ? "disabled" : ""}>
                  ${isOut ? "สินค้าหมด" : !lettersClean.length ? "พิมพ์ชื่อก่อน" : "เพิ่มลงตะกร้าสินค้า"}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else {
      const thumbsHtml =
        images.length > 1
          ? `<div class="gallery-thumbs" style="width:100%; margin-top:12px;">
              ${images
                .map(
                  (img, idx) => `
                <button type="button" class="thumb-btn ${idx === state.activeImageIndex ? "active" : ""}" data-thumb-idx="${idx}">
                  <img src="${escapeHtml(img.image_url)}" alt="${escapeHtml(p.name)}" />
                </button>`
                )
                .join("")}
            </div>`
          : "";

      const colorsHtml = p.color_options?.length
        ? `<div style="margin-top:12px;">
             <span class="color-row-label">เลือกสีที่ต้องการ</span>
             <div class="color-options">
               ${p.color_options
                 .map(
                   (col) => `
                 <button type="button" class="color-chip-inline ${col === state.selectedColor ? "selected" : ""}" data-color="${escapeHtml(col)}">
                   <span class="color-dot" style="background:${resolveColorPalette(col).swatch};"></span>
                   ${escapeHtml(col)}
                 </button>`
                 )
                 .join("")}
             </div>
           </div>`
        : "";

      elStudioView.innerHTML = `
        <div class="studio-grid">
          <div class="studio-preview-col">
            <div class="studio-preview-card">
              <div class="gallery-main" id="gallery-main-zoom" style="width:100%; border:none; background:transparent;" title="คลิกเพื่อขยายรูป">
                ${
                  mainImgUrl
                    ? `<img src="${escapeHtml(mainImgUrl)}" alt="${escapeHtml(p.name)}" />`
                    : `<div class="product-image-placeholder">ยังไม่มีรูปตัวอย่าง</div>`
                }
              </div>
              ${thumbsHtml}
            </div>
            <div class="studio-back-row">
              <button type="button" id="studio-back-btn" class="studio-back-btn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                ดูสินค้าทั้งหมด
              </button>
            </div>
          </div>

          <div class="studio-controls-col">
            <div class="step-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                <span class="badge ${statusInfo.cls}">${statusInfo.text}</span>
                <span style="font-size:0.82rem; color:#64748b;">${escapeHtml(p.category)}</span>
              </div>
              <h1 style="margin:0 0 8px; font-size:1.45rem; color:#0f172a;">${escapeHtml(p.name)}</h1>
              <div id="modal-live-price" style="font-family:var(--font-mono); font-size:1.65rem; font-weight:800; color:#dc2626;">
                ${formatTHB(displayPrice)}
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; background:#f8fafc; padding:12px; border-radius:10px; margin:14px 0; font-size:0.86rem;">
                <div>
                  <span style="color:#64748b; display:block; font-size:0.75rem;">วัสดุที่ใช้พิมพ์</span>
                  <strong>${escapeHtml(p.material || "-")}</strong>
                </div>
                <div>
                  <span style="color:#64748b; display:block; font-size:0.75rem;">ขนาด / สเปก</span>
                  <strong>${escapeHtml(p.dimensions || "-")}</strong>
                </div>
              </div>

              <p style="color:#475569; font-size:0.93rem; white-space:pre-line; margin:0;">
                ${escapeHtml(p.description || "งานพิมพ์ 3 มิติคุณภาพคมชัดจาก N3D Print & Design")}
              </p>

              ${colorsHtml}
            </div>

            <div class="studio-checkout-bar">
              <div class="qty-control">
                <button type="button" id="modal-qty-minus" ${isOut ? "disabled" : ""}>−</button>
                <span id="modal-qty-val">${state.selectedQty}</span>
                <button type="button" id="modal-qty-plus" ${isOut ? "disabled" : ""}>+</button>
              </div>
              <button type="button" id="modal-add-cart-btn" class="btn btn-emerald" style="flex:1;" ${isOut ? "disabled" : ""}>
                ${isOut ? "สินค้าหมดชั่วคราว" : "เพิ่มลงตะกร้าสินค้า"}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    document.getElementById("studio-back-btn")?.addEventListener("click", closeProductStudio);

    const zoomEl = document.getElementById("gallery-main-zoom");
    if (zoomEl && mainImgUrl) {
      zoomEl.addEventListener("click", () => openLightbox(mainImgUrl));
    }

    elStudioView.querySelectorAll("[data-thumb-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeImageIndex = Number(btn.dataset.thumbIdx);
        renderProductModal();
      });
    });

    elStudioView.querySelectorAll("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedColor = btn.dataset.color;
        renderProductModal();
      });
    });

    if (isClicker) {
      const stageEl = document.getElementById("clicker-3d-stage");
      const refreshClickerStageAndColors = () => {
        syncClickerKeySpecs(p);
        if (window.N3DClicker3D) {
          window.N3DClicker3D.update(getClicker3DConfig());
        }
        document.getElementById("clicker-color-editor-container").innerHTML = buildClickerColorEditorMarkup(p);
        bindClickerColorHandlers();
      };

      const bindClickerColorHandlers = () => {
        const box = document.getElementById("clicker-color-editor-container");
        if (!box) return;
        box.querySelectorAll("[data-color-tab]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.clickerColorTab = btn.dataset.colorTab;
            refreshClickerStageAndColors();
          });
        });
        box.querySelectorAll("[data-preset-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            applyColorPreset(p, btn.dataset.presetId);
            refreshClickerStageAndColors();
          });
        });
        box.querySelectorAll("[data-slot-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.clickerActiveSlot = Number(btn.dataset.slotIdx);
            refreshClickerStageAndColors();
          });
        });
        box.querySelectorAll("[data-set-letter-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const spec = state.clickerKeySpecs[state.clickerActiveSlot];
            if (spec) {
              spec.letter_color = btn.dataset.setLetterColor;
              refreshClickerStageAndColors();
            }
          });
        });
        box.querySelectorAll("[data-set-cap-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const spec = state.clickerKeySpecs[state.clickerActiveSlot];
            if (spec) {
              spec.cap_color = btn.dataset.setCapColor;
              refreshClickerStageAndColors();
            }
          });
        });
        box.querySelectorAll("[data-set-base-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const chosen = btn.dataset.setBaseColor;
            if (state.clickerStyle === "single_base") {
              state.clickerSingleBaseColor = chosen;
            } else {
              const spec = state.clickerKeySpecs[state.clickerActiveSlot];
              if (spec) spec.base_color = chosen;
            }
            refreshClickerStageAndColors();
          });
        });
        document.getElementById("apply-colors-all-btn")?.addEventListener("click", () => {
          const active = state.clickerKeySpecs[state.clickerActiveSlot];
          if (!active) return;
          for (const sp of state.clickerKeySpecs) {
            sp.letter_color = active.letter_color;
            sp.cap_color = active.cap_color;
            sp.base_color = active.base_color;
          }
          refreshClickerStageAndColors();
          showToast("ใช้สีชุดนี้กับทุกตัวอักษรแล้ว");
        });
      };

      const bindClickerEmojiHandlers = () => {
        const box = document.getElementById("clicker-emoji-picker-container");
        if (!box) return;
        box.querySelectorAll("[data-emoji-target]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.clickerEmojiTarget = Number(btn.dataset.emojiTarget);
            box.innerHTML = buildClickerEmojiPickerMarkup();
            bindClickerEmojiHandlers();
          });
        });
        box.querySelectorAll("[data-emoji-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.clickerEmojiCat = btn.dataset.emojiCat;
            box.innerHTML = buildClickerEmojiPickerMarkup();
            bindClickerEmojiHandlers();
          });
        });
        box.querySelectorAll("[data-emoji-pick]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const ch = btn.dataset.emojiPick;
            const chars = clickerChars(state.clickerLetters);
            if (state.clickerEmojiTarget >= 0 && state.clickerEmojiTarget < chars.length) {
              chars[state.clickerEmojiTarget] = ch;
            } else {
              if (chars.length >= 12) {
                showToast("ครบ 12 ปุ่มแล้ว กดเลือกปุ่มด้านบนเพื่อเปลี่ยนแทนได้ครับ");
                return;
              }
              chars.push(ch);
            }
            state.clickerLetters = chars.join("");
            updateClickerDynamicUI();
          });
        });
        box.querySelector("[data-emoji-remove]")?.addEventListener("click", () => {
          const chars = clickerChars(state.clickerLetters);
          if (!chars.length) return;
          if (state.clickerEmojiTarget >= 0 && state.clickerEmojiTarget < chars.length) {
            chars.splice(state.clickerEmojiTarget, 1);
            state.clickerEmojiTarget = -1;
          } else {
            const emojiSet = getEmojiSet();
            const lastEmojiIdx = chars.findLastIndex((c) => emojiSet.has(c));
            if (lastEmojiIdx >= 0) chars.splice(lastEmojiIdx, 1);
            else return;
          }
          state.clickerLetters = chars.join("");
          updateClickerDynamicUI();
        });
      };

      const updateClickerDynamicUI = () => {
        const chars = clickerChars(state.clickerLetters);
        const clean = chars.join("");
        state.clickerLetters = clean;
        const inp = document.getElementById("clicker-letters-input");
        if (inp && inp.value !== clean) inp.value = clean;
        document.getElementById("clicker-count-label").textContent = `${chars.length}/12`;
        const emojiBox = document.getElementById("clicker-emoji-picker-container");
        if (emojiBox) {
          emojiBox.innerHTML = buildClickerEmojiPickerMarkup();
          bindClickerEmojiHandlers();
        }
        refreshClickerStageAndColors();
        const unit = computeClickerUnitPrice(p);
        document.getElementById("modal-live-price").textContent = formatTHB(unit);
        const exCount = Math.max(0, chars.length - 1);
        document.getElementById("clicker-price-breakdown").textContent =
          `ตัวแรก ${formatTHB(p.price)} + ถัดไป (${exCount}×${formatTHB(extraFee)})${state.clickerAddStrap ? ` + เชือก ${formatTHB(strapFee)}` : ""}`;
        const addBtn = document.getElementById("modal-add-cart-btn");
        if (addBtn && !isOut) {
          addBtn.disabled = !chars.length;
          addBtn.textContent = !chars.length ? "พิมพ์ชื่อก่อน" : "เพิ่มลงตะกร้าสินค้า";
        }
      };

      if (window.N3DClicker3D && stageEl) {
        window.N3DClicker3D.mount(stageEl, getClicker3DConfig(), (kIdx) => {
          if (state.clickerColorTab === "custom" && state.clickerActiveSlot !== kIdx) {
            state.clickerActiveSlot = kIdx;
            refreshClickerStageAndColors();
          }
        });
      }
      bindClickerColorHandlers();
      bindClickerEmojiHandlers();

      document.getElementById("clicker-letters-input")?.addEventListener("input", (e) => {
        state.clickerLetters = e.target.value;
        updateClickerDynamicUI();
      });

      document.getElementById("clicker-clear-btn")?.addEventListener("click", () => {
        state.clickerLetters = "";
        updateClickerDynamicUI();
      });

      document.getElementById("toggle-explode-btn")?.addEventListener("click", (e) => {
        state.clickerExploded = !state.clickerExploded;
        e.currentTarget.classList.toggle("active", state.clickerExploded);
        if (window.N3DClicker3D) window.N3DClicker3D.update(getClicker3DConfig());
      });

      document.getElementById("reset-3d-cam-btn")?.addEventListener("click", () => {
        if (window.N3DClicker3D) window.N3DClicker3D.resetCamera(getClicker3DConfig());
      });

      document.getElementById("save-preview-png-btn")?.addEventListener("click", downloadPreviewPng);

      elStudioView.querySelectorAll("[data-clicker-style]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.clickerStyle = btn.dataset.clickerStyle;
          elStudioView.querySelectorAll("[data-clicker-style]").forEach((b) =>
            b.classList.toggle("selected", b.dataset.clickerStyle === state.clickerStyle)
          );
          refreshClickerStageAndColors();
        });
      });

      elStudioView.querySelectorAll("[data-strap-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.clickerAddStrap = btn.dataset.strapChoice === "true";
          elStudioView.querySelectorAll("[data-strap-choice]").forEach((b) =>
            b.classList.toggle("active", (b.dataset.strapChoice === "true") === state.clickerAddStrap)
          );
          document.getElementById("strap-color-picker-wrap").style.display = state.clickerAddStrap ? "block" : "none";
          document.getElementById("strap-status-label").textContent = state.clickerAddStrap
            ? `ใส่เชือกสี${state.clickerStrapColor} (+${formatTHB(strapFee)})`
            : "ไม่ใส่เชือก";
          updateClickerDynamicUI();
        });
      });

      elStudioView.querySelectorAll("[data-strap-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.clickerStrapColor = btn.dataset.strapColor;
          elStudioView.querySelectorAll("[data-strap-color]").forEach((b) =>
            b.classList.toggle("selected", b.dataset.strapColor === state.clickerStrapColor)
          );
          document.getElementById("strap-status-label").textContent = `ใส่เชือกสี${state.clickerStrapColor} (+${formatTHB(strapFee)})`;
          if (window.N3DClicker3D) window.N3DClicker3D.update(getClicker3DConfig());
        });
      });
    }

    document.getElementById("modal-qty-minus")?.addEventListener("click", () => {
      if (state.selectedQty > 1) {
        state.selectedQty -= 1;
        document.getElementById("modal-qty-val").textContent = String(state.selectedQty);
      }
    });
    document.getElementById("modal-qty-plus")?.addEventListener("click", () => {
      state.selectedQty += 1;
      document.getElementById("modal-qty-val").textContent = String(state.selectedQty);
    });
    document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
      if (isClicker) {
        const cleanChars = clickerChars(state.clickerLetters);
        const cleanLetters = cleanChars.join("");
        if (!cleanChars.length) {
          showToast("กรุณาพิมพ์ตัวอักษรหรือเลือกอีโมจิอย่างน้อย 1 ปุ่มครับ");
          return;
        }
        syncClickerKeySpecs(p);
        const styleTitle = CLICKER_STYLES[state.clickerStyle]?.title || state.clickerStyle;
        const colorSummary = state.clickerKeySpecs
          .map((sp, i) =>
            state.clickerStyle === "linked"
              ? `${i + 1}.${sp.letter}(อักษร:${sp.letter_color}/บน:${sp.cap_color}/ล่าง:${sp.base_color})`
              : `${i + 1}.${sp.letter}(อักษร:${sp.letter_color}/บน:${sp.cap_color})`
          )
          .join(", ");
        const styleDetail =
          state.clickerStyle === "single_base"
            ? `${styleTitle} (ฐานล่าง: ${state.clickerSingleBaseColor})`
            : styleTitle;
        const customSpec = `อักษร: ${cleanLetters} (${cleanChars.length} ปุ่ม) | แบบ: ${styleDetail} | ${
          state.clickerAddStrap ? `เพิ่มเชือกสี${state.clickerStrapColor} (+${formatTHB(strapFee)})` : "ไม่เพิ่มเชือก"
        } | สีทีละตัว: ${colorSummary}`;

        addToCart(p, "", state.selectedQty, {
          letters: cleanLetters,
          clicker_style: state.clickerStyle,
          add_strap: state.clickerAddStrap,
          strap_color: state.clickerAddStrap ? state.clickerStrapColor : "",
          single_base_color: state.clickerSingleBaseColor,
          key_colors: state.clickerKeySpecs.map((sp) => ({ ...sp })),
          custom_spec: customSpec,
          unit_price: computeClickerUnitPrice(p),
        });
      } else {
        addToCart(p, state.selectedColor, state.selectedQty);
      }
      openCartDrawer("cart");
    });
  }

  function addToCart(product, selectedColor, quantity, customOpts = null) {
    const letters = customOpts?.letters || "";
    const clickerStyle = customOpts?.clicker_style || "";
    const addStrap = Boolean(customOpts?.add_strap);
    const strapColor = customOpts?.strap_color || "";
    const singleBaseColor = customOpts?.single_base_color || "";
    const keyColors = customOpts?.key_colors || [];
    const customSpec = customOpts?.custom_spec || "";
    const unitPrice = customOpts?.unit_price !== undefined ? Number(customOpts.unit_price) : Number(product.price);

    const existing = state.cart.find(
      (item) =>
        item.product_id === product.id &&
        item.selected_color === selectedColor &&
        (item.letters || "") === letters &&
        (item.clicker_style || "") === clickerStyle &&
        Boolean(item.add_strap) === addStrap &&
        (item.strap_color || "") === strapColor &&
        (item.custom_spec || "") === customSpec
    );
    if (existing) {
      existing.quantity += quantity;
    } else {
      state.cart.push({
        product_id: product.id,
        name: product.name,
        price: unitPrice,
        cover_url: product.cover_url || "",
        selected_color: selectedColor || "",
        letters,
        clicker_style: clickerStyle,
        add_strap: addStrap,
        strap_color: strapColor,
        single_base_color: singleBaseColor,
        key_colors: keyColors,
        custom_spec: customSpec,
        quantity,
      });
    }
    saveCart();
    showToast(`เพิ่ม "${product.name}" ลงตะกร้าแล้ว`);
  }

  function getCartTotals() {
    const subtotal = state.cart.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.quantity),
      0
    );
    const shipping = state.cart.length ? Number(state.shop?.shipping_fee ?? 0) : 0;
    return { subtotal, shipping, total: subtotal + shipping };
  }

  function openCartDrawer(view = "cart") {
    state.drawerView = view;
    renderCartDrawer();
    elCartBackdrop.classList.add("open");
  }

  async function renderCartDrawer() {
    if (state.drawerView === "success" && state.lastOrderResult) {
      renderOrderSuccessView();
      return;
    }

    if (state.drawerView === "checkout") {
      await renderCheckoutView();
      return;
    }

    elDrawerTitle.textContent = "ตะกร้าสินค้าของคุณ";
    if (!state.cart.length) {
      elDrawerBody.innerHTML = `
        <div style="text-align:center; padding:48px 16px; color:var(--text-secondary);">
          <p style="margin:0 0 14px;">ยังไม่มีสินค้าในตะกร้า</p>
          <button type="button" id="empty-browse-btn" class="btn btn-primary btn-sm">เลือกชมสินค้า</button>
        </div>
      `;
      elDrawerFooter.innerHTML = "";
      document.getElementById("empty-browse-btn")?.addEventListener("click", () => {
        elCartBackdrop.classList.remove("open");
      });
      return;
    }

    const { subtotal, shipping, total } = getCartTotals();
    elDrawerBody.innerHTML = state.cart
      .map(
        (item, idx) => `
        <div class="cart-item">
          <img src="${escapeHtml(item.cover_url || "/static/images/logo.jpg")}" alt="${escapeHtml(item.name)}" />
          <div style="min-width:0;">
            <div style="font-weight:600; font-size:0.93rem;">${escapeHtml(item.name)}</div>
            ${
              item.selected_color
                ? `<div style="font-size:0.8rem; color:var(--text-secondary);">สี: ${escapeHtml(item.selected_color)}</div>`
                : ""
            }
            ${
              item.custom_spec
                ? `<div style="font-size:0.78rem; color:var(--accent-cyan); margin-top:2px;">${escapeHtml(item.custom_spec)}</div>`
                : ""
            }
            <div style="font-family:var(--font-mono); color:var(--accent-orange); font-size:0.9rem; margin-top:4px;">
              ${formatTHB(item.price)}
            </div>
          </div>
          <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
            <div class="qty-control" style="transform:scale(0.9); transform-origin:right;">
              <button type="button" data-cart-dec="${idx}">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-cart-inc="${idx}">+</button>
            </div>
            <button type="button" data-cart-del="${idx}" style="background:none; border:none; color:#fca5a5; font-size:0.78rem; cursor:pointer;">ลบ</button>
          </div>
        </div>`
      )
      .join("");

    elDrawerFooter.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.9rem; color:var(--text-secondary); margin-bottom:6px;">
        <span>ค่าสินค้า</span>
        <span style="font-family:var(--font-mono);">${formatTHB(subtotal)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.9rem; color:var(--text-secondary); margin-bottom:10px;">
        <span>ค่าจัดส่ง</span>
        <span style="font-family:var(--font-mono);">${formatTHB(shipping)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:1.1rem; font-weight:700; margin-bottom:14px;">
        <span>ยอดรวมทั้งหมด</span>
        <span style="font-family:var(--font-mono); color:var(--accent-orange);">${formatTHB(total)}</span>
      </div>
      <button type="button" id="go-checkout-btn" class="btn btn-primary" style="width:100%;">
        ดำเนินการชำระเงินและแนบสลิป
      </button>
    `;

    elDrawerBody.querySelectorAll("[data-cart-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.dataset.cartDec);
        if (state.cart[i].quantity > 1) {
          state.cart[i].quantity -= 1;
        } else {
          state.cart.splice(i, 1);
        }
        saveCart();
        renderCartDrawer();
      });
    });
    elDrawerBody.querySelectorAll("[data-cart-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.dataset.cartInc);
        state.cart[i].quantity += 1;
        saveCart();
        renderCartDrawer();
      });
    });
    elDrawerBody.querySelectorAll("[data-cart-del]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.dataset.cartDel);
        state.cart.splice(i, 1);
        saveCart();
        renderCartDrawer();
      });
    });
    document.getElementById("go-checkout-btn")?.addEventListener("click", () => {
      openCartDrawer("checkout");
    });
  }

  function formatApiError(data, fallback = "เกิดข้อผิดพลาด") {
    if (!data || !data.detail) return fallback;
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      const fieldMap = {
        customer_name: "ชื่อผู้รับ",
        customer_phone: "เบอร์โทรศัพท์",
        shipping_address: "ที่อยู่จัดส่ง",
        slip_url: "สลิปโอนเงิน",
        items: "รายการสินค้า",
      };
      const msgs = data.detail.map((err) => {
        const loc = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : "";
        const label = fieldMap[loc] || loc || "ข้อมูล";
        if (err.type === "string_too_short") {
          return `${label} สั้นเกินไป (อย่างน้อย ${err.ctx?.min_length || 1} ตัวอักษร)`;
        }
        return `${label}: ${err.msg || "ไม่ถูกต้อง"}`;
      });
      return msgs.join(" | ");
    }
    return fallback;
  }

  function snapshotCheckoutDraft() {
    const g = (id) => document.getElementById(id)?.value;
    if (g("co-name") !== undefined) state.checkoutDraft.name = g("co-name");
    if (g("co-phone") !== undefined) state.checkoutDraft.phone = g("co-phone");
    if (g("co-contact") !== undefined) state.checkoutDraft.contact = g("co-contact");
    if (g("co-address") !== undefined) state.checkoutDraft.address = g("co-address");
    if (g("co-note") !== undefined) state.checkoutDraft.note = g("co-note");
  }

  async function renderCheckoutView() {
    if (!state.cart.length) {
      openCartDrawer("cart");
      return;
    }
    snapshotCheckoutDraft();
    elDrawerTitle.textContent = "ชำระเงินและแนบสลิป";
    const { subtotal, shipping, total } = getCartTotals();

    let qrHtml = `<div style="color:var(--text-secondary); font-size:0.85rem;">กำลังโหลด QR ชำระเงิน...</div>`;
    try {
      const qrRes = await fetch(`/api/promptpay-qr?amount=${encodeURIComponent(total)}`);
      if (qrRes.ok) {
        const qrData = await qrRes.json();
        if (qrData.qr_data_uri) {
          qrHtml = `
            <div class="qr-wrap">
              <img src="${escapeHtml(qrData.qr_data_uri)}" alt="PromptPay QR Code" />
              <div style="font-size:0.8rem; font-weight:700;">สแกนจ่าย PromptPay ยอด ${formatTHB(total)}</div>
            </div>
          `;
        } else {
          qrHtml = `<div style="font-size:0.85rem; color:var(--text-secondary);">โอนเข้าบัญชีธนาคารด้านล่างแล้วแนบสลิปได้เลยครับ</div>`;
        }
      }
    } catch {
      qrHtml = "";
    }

    const bankInfo = state.shop?.bank_account_no
      ? `<div style="background:var(--bg-input); border:1px solid var(--border-subtle); border-radius:8px; padding:10px 12px; font-size:0.86rem; display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:8px;">
           <div>
             <div><strong>${escapeHtml(state.shop.bank_name || "บัญชีธนาคาร")}</strong></div>
             <div style="font-family:var(--font-mono); color:var(--accent-cyan);">${escapeHtml(state.shop.bank_account_no)}</div>
             <div style="color:var(--text-secondary);">${escapeHtml(state.shop.bank_account_name || "")}</div>
           </div>
           <button type="button" id="copy-bank-btn" class="btn btn-secondary btn-sm">คัดลอกเลขบัญชี</button>
         </div>`
      : "";

    elDrawerBody.innerHTML = `
      <button type="button" id="back-to-cart-btn" class="btn btn-ghost btn-sm" style="margin-bottom:12px;">
        ← กลับไปแก้ไขตะกร้า
      </button>

      <div class="payment-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>ยอดที่ต้องโอนทั้งหมด</strong>
          <span style="font-family:var(--font-mono); font-size:1.2rem; font-weight:700; color:var(--accent-orange);">${formatTHB(total)}</span>
        </div>
        <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
          (ค่าสินค้า ${formatTHB(subtotal)} + ค่าจัดส่ง ${formatTHB(shipping)})
        </div>
        ${qrHtml}
        ${bankInfo}
      </div>

      <form id="checkout-form">
        <div class="form-group">
          <label class="form-label">1. แนบรูปสลิปโอนเงิน <span style="color:var(--accent-orange);">*จำเป็นต้องแนบก่อนสั่งซื้อ</span></label>
          <label class="upload-zone" for="slip-file-input">
            <input id="slip-file-input" type="file" accept="image/*" hidden />
            <div id="slip-upload-status" style="font-size:0.88rem; color:var(--text-secondary);">
              ${
                state.uploadedSlipUrl
                  ? "อัปโหลดสลิปเรียบร้อยแล้ว (คลิกเพื่อเปลี่ยนรูป)"
                  : "คลิกเลือกรูปสลิปการโอนเงินจากเครื่อง"
              }
            </div>
            ${
              state.uploadedSlipUrl
                ? `<img src="${escapeHtml(state.uploadedSlipUrl)}" alt="สลิปโอนเงิน" style="max-height:160px; margin:10px auto 0; border-radius:8px;" />`
                : ""
            }
          </label>
        </div>

        <div class="form-group">
          <label class="form-label" for="co-name">2. ชื่อผู้รับ / ชื่อเล่น *</label>
          <input id="co-name" class="form-control" type="text" required placeholder="เช่น คุณต้น" value="${escapeHtml(state.checkoutDraft.name)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="co-phone">3. เบอร์โทรศัพท์ *</label>
          <input id="co-phone" class="form-control" type="tel" required placeholder="08x-xxx-xxxx" value="${escapeHtml(state.checkoutDraft.phone)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="co-contact">4. ช่องทางติดต่อ (LINE ID / ชื่อเฟส / IG)</label>
          <input id="co-contact" class="form-control" type="text" placeholder="เช่น LINE: @ton3d" value="${escapeHtml(state.checkoutDraft.contact)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="co-address">5. ที่อยู่จัดส่ง *</label>
          <textarea id="co-address" class="form-control" required placeholder="บ้านเลขที่ ถนน ตำบล/แขวง อำเภอ/เขต จังหวัด รหัสไปรษณีย์">${escapeHtml(state.checkoutDraft.address)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="co-note">หมายเหตุเพิ่มเติม (ถ้ามี)</label>
          <input id="co-note" class="form-control" type="text" placeholder="เช่น ขอสีส้มเข้ม หรือส่งช่วงเย็น" value="${escapeHtml(state.checkoutDraft.note)}" />
        </div>
      </form>
    `;

    elDrawerFooter.innerHTML = `
      <button type="button" id="submit-order-btn" class="btn btn-primary" style="width:100%;">
        ยืนยันสั่งซื้อสินค้า (${formatTHB(total)})
      </button>
    `;

    document.getElementById("back-to-cart-btn")?.addEventListener("click", () => {
      openCartDrawer("cart");
    });

    document.getElementById("copy-bank-btn")?.addEventListener("click", () => {
      copyText(state.shop.bank_account_no, "คัดลอกเลขบัญชีแล้ว");
    });

    document.getElementById("slip-file-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const statusEl = document.getElementById("slip-upload-status");
      statusEl.textContent = "กำลังอัปโหลดรูปสลิป...";
      try {
        const res = await fetch("/api/uploads/slip", {
          method: "POST",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(formatApiError(data, "อัปโหลดสลิปไม่สำเร็จ"));
        }
        state.uploadedSlipUrl = data.slip_url;
        showToast("อัปโหลดสลิปสำเร็จ");
        renderCheckoutView();
      } catch (err) {
        statusEl.textContent = err.message || "อัปโหลดไม่สำเร็จ กรุณาลองใหม่";
        showToast(err.message || "อัปโหลดสลิปไม่สำเร็จ");
      }
    });

    document.getElementById("submit-order-btn")?.addEventListener("click", async () => {
      if (!state.uploadedSlipUrl) {
        showToast("กรุณาแนบรูปสลิปโอนเงินก่อนกดยืนยันสั่งซื้อ");
        return;
      }
      const form = document.getElementById("checkout-form");
      if (!form.reportValidity()) return;

      const btn = document.getElementById("submit-order-btn");
      btn.disabled = true;
      btn.textContent = "กำลังบันทึกออเดอร์...";

      try {
        const payload = {
          customer_name: document.getElementById("co-name").value.trim(),
          customer_phone: document.getElementById("co-phone").value.trim(),
          customer_contact: document.getElementById("co-contact").value.trim(),
          shipping_address: document.getElementById("co-address").value.trim(),
          note: document.getElementById("co-note").value.trim(),
          slip_url: state.uploadedSlipUrl,
          items: state.cart.map((item) => ({
            product_id: item.product_id,
            selected_color: item.selected_color,
            quantity: item.quantity,
            letters: item.letters || "",
            clicker_style: item.clicker_style || "",
            add_strap: Boolean(item.add_strap),
            strap_color: item.strap_color || "",
            single_base_color: item.single_base_color || "",
            key_colors: item.key_colors || [],
          })),
        };

        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(formatApiError(data, "ไม่สามารถบันทึกออเดอร์ได้"));
        }

        state.lastOrderResult = data;
        state.cart = [];
        state.uploadedSlipUrl = "";
        state.checkoutDraft = { name: "", phone: "", contact: "", address: "", note: "" };
        saveCart();
        openCartDrawer("success");
      } catch (err) {
        showToast(err.message || "เกิดข้อผิดพลาด");
        btn.disabled = false;
        btn.textContent = `ยืนยันสั่งซื้อสินค้า (${formatTHB(total)})`;
      }
    });
  }

  function renderOrderSuccessView() {
    const { order, summary_text, line_oa_url } = state.lastOrderResult;
    elDrawerTitle.textContent = "สั่งซื้อสำเร็จแล้ว!";

    const lineBtnHtml = line_oa_url
      ? `<a href="${escapeHtml(line_oa_url)}" target="_blank" rel="noopener" class="btn btn-line" style="width:100%; margin-bottom:10px;">
           ส่งสรุปออเดอร์เข้า LINE OA ของร้าน
         </a>`
      : `<div style="background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); color:#fcd34d; padding:10px 12px; border-radius:8px; font-size:0.84rem; margin-bottom:10px;">
           แอดมินยังไม่ได้ตั้งค่า LINE OA ID ในระบบ คุณสามารถกดปุ่มคัดลอกสรุปออเดอร์ด้านล่างเพื่อส่งให้ร้านได้ทันทีครับ
         </div>`;

    elDrawerBody.innerHTML = `
      <div style="text-align:center; padding:10px 0 18px;">
        <div class="badge badge-ready" style="margin-bottom:10px;">บันทึกออเดอร์และสลิปเข้าสู่ระบบแล้ว</div>
        <div style="font-size:0.88rem; color:var(--text-secondary);">รหัสออเดอร์ของคุณคือ</div>
        <div style="font-family:var(--font-mono); font-size:1.65rem; font-weight:700; color:var(--accent-cyan); margin:6px 0;">
          ${escapeHtml(order.order_code)}
        </div>
        <button type="button" id="copy-order-code-btn" class="btn btn-secondary btn-sm">คัดลอกรหัสออเดอร์</button>
      </div>

      <div class="panel-card" style="padding:14px;">
        <div style="font-size:0.82rem; color:var(--text-secondary); margin-bottom:8px;">สรุปข้อความออเดอร์</div>
        <pre style="margin:0; white-space:pre-wrap; font-family:var(--font-sans); font-size:0.84rem; color:var(--text-primary); line-height:1.5;">${escapeHtml(summary_text)}</pre>
      </div>
    `;

    elDrawerFooter.innerHTML = `
      ${lineBtnHtml}
      <button type="button" id="copy-summary-btn" class="btn btn-secondary" style="width:100%; margin-bottom:8px;">
        คัดลอกข้อความสรุปออเดอร์
      </button>
      <button type="button" id="track-created-order-btn" class="btn btn-ghost" style="width:100%;">
        เช็คสถานะออเดอร์นี้
      </button>
    `;

    document.getElementById("copy-order-code-btn")?.addEventListener("click", () => {
      copyText(order.order_code, "คัดลอกรหัสออเดอร์แล้ว");
    });
    document.getElementById("copy-summary-btn")?.addEventListener("click", () => {
      copyText(summary_text, "คัดลอกข้อความสรุปออเดอร์แล้ว");
    });
    document.getElementById("track-created-order-btn")?.addEventListener("click", () => {
      elCartBackdrop.classList.remove("open");
      elTrackQuery.value = order.order_code;
      elTrackBackdrop.classList.add("open");
      runTrackSearch(order.order_code);
    });
  }

  async function runTrackSearch(query) {
    elTrackResults.innerHTML = `<div style="color:var(--text-secondary); font-size:0.9rem;">กำลังค้นหา...</div>`;
    try {
      const res = await fetch(`/api/orders/track?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      const orders = data.orders || [];
      if (!orders.length) {
        elTrackResults.innerHTML = `<div class="panel-card" style="text-align:center; color:var(--text-secondary);">ไม่พบออเดอร์ที่ค้นหา กรุณาตรวจสอบรหัสออเดอร์หรือเบอร์โทรอีกครั้ง</div>`;
        return;
      }

      elTrackResults.innerHTML = orders
        .map((o) => {
          const activeIdx = ORDER_STEPS.findIndex((s) => s.key === o.status);
          const stepsHtml =
            o.status === "cancelled"
              ? `<div class="badge badge-cancelled" style="margin:10px 0;">ออเดอร์ถูกยกเลิก</div>`
              : `<div class="stepper">
                  ${ORDER_STEPS.map(
                    (s, idx) => `
                    <div class="step-item ${idx <= activeIdx ? "active" : ""}">
                      ${escapeHtml(s.label)}
                    </div>`
                  ).join("")}
                </div>`;

          const trackingHtml = o.tracking_number
            ? `<div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); border:1px solid var(--accent-cyan); padding:8px 12px; border-radius:8px; margin-top:10px;">
                 <span style="font-size:0.85rem;">เลขพัสดุ: <strong style="font-family:var(--font-mono); color:var(--accent-cyan);">${escapeHtml(o.tracking_number)}</strong></span>
                 <button type="button" class="btn btn-secondary btn-sm" data-copy-track="${escapeHtml(o.tracking_number)}">คัดลอก</button>
               </div>`
            : "";

          return `
            <div class="panel-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <strong style="font-family:var(--font-mono); color:var(--accent-orange);">${escapeHtml(o.order_code)}</strong>
                <span class="badge badge-${escapeHtml(o.status)}">${escapeHtml(o.status_label)}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--text-secondary); margin-top:4px;">
                สั่งเมื่อ: ${escapeHtml(o.created_at)} | ยอดรวม ${formatTHB(o.total_amount)}
              </div>
              ${stepsHtml}
              ${trackingHtml}
              <ul style="margin:10px 0 0; padding-left:18px; font-size:0.86rem; color:var(--text-secondary);">
                ${o.items
                  .map(
                    (i) =>
                      `<li>${escapeHtml(i.product_name)}${i.selected_color ? ` (${escapeHtml(i.selected_color)})` : ""}${i.custom_spec ? ` — ${escapeHtml(i.custom_spec)}` : ""} x${i.quantity}</li>`
                  )
                  .join("")}
              </ul>
            </div>
          `;
        })
        .join("");

      elTrackResults.querySelectorAll("[data-copy-track]").forEach((btn) => {
        btn.addEventListener("click", () => copyText(btn.dataset.copyTrack, "คัดลอกเลขพัสดุแล้ว"));
      });
    } catch {
      elTrackResults.innerHTML = `<div style="color:#fca5a5;">เกิดข้อผิดพลาดในการค้นหา</div>`;
    }
  }

  function openLightbox(src) {
    elLightboxImg.src = src;
    elLightbox.classList.add("open");
  }

  // Event Listeners
  elCategoryPills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    state.selectedCategory = btn.dataset.category;
    closeProductStudio();
    fetchProducts();
  });

  let searchDebounce = null;
  elSearchInput.addEventListener("input", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      state.searchQuery = elSearchInput.value;
      fetchProducts();
    }, 220);
  });

  elProductGrid.addEventListener("click", (e) => {
    const card = e.target.closest("[data-product-id]");
    if (!card) return;
    openProductModal(Number(card.dataset.productId));
  });

  elProductGrid.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const card = e.target.closest("[data-product-id]");
      if (card) {
        e.preventDefault();
        openProductModal(Number(card.dataset.productId));
      }
    }
  });

  document.getElementById("close-product-modal").addEventListener("click", () => {
    elProductBackdrop.classList.remove("open");
  });
  elProductBackdrop.addEventListener("click", (e) => {
    if (e.target === elProductBackdrop) elProductBackdrop.classList.remove("open");
  });

  document.getElementById("open-cart-btn").addEventListener("click", () => openCartDrawer("cart"));
  document.getElementById("close-cart-drawer").addEventListener("click", () => {
    elCartBackdrop.classList.remove("open");
  });
  elCartBackdrop.addEventListener("click", (e) => {
    if (e.target === elCartBackdrop) elCartBackdrop.classList.remove("open");
  });

  const openTrack = () => elTrackBackdrop.classList.add("open");
  document.getElementById("open-track-btn")?.addEventListener("click", openTrack);
  document.getElementById("hero-track-btn")?.addEventListener("click", openTrack);
  document.getElementById("close-track-modal").addEventListener("click", () => {
    elTrackBackdrop.classList.remove("open");
  });
  elTrackBackdrop.addEventListener("click", (e) => {
    if (e.target === elTrackBackdrop) elTrackBackdrop.classList.remove("open");
  });
  elTrackForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (elTrackQuery.value.trim()) runTrackSearch(elTrackQuery.value.trim());
  });

  elLightbox.addEventListener("click", () => {
    elLightbox.classList.remove("open");
  });

  // Boot
  syncChristmasEffects(document.documentElement.dataset.christmas !== "off");
  updateCartBadge();
  fetchShop();
  fetchProducts();
})();
