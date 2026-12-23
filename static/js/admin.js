(() => {
  const STATUS_LABELS = {
    pending: "รอตรวจสอบสลิป",
    printing: "กำลังปริ้น 3D",
    packed: "กำลังปริ้น 3D",
    shipped: "จัดส่งเสร็จแล้ว",
    cancelled: "จัดส่งเสร็จแล้ว",
  };

  function getOrderStage(status) {
    if (status === "pending") return "pending";
    if (status === "shipped" || status === "cancelled") return "shipped";
    return "printing";
  }

  const STOCK_LABELS = {
    ready: "พร้อมส่ง",
    made_to_order: "สั่งผลิต",
    out_of_stock: "หมดชั่วคราว",
    hidden: "ซ่อนอยู่",
  };

  const state = {
    products: [],
    orders: [],
    orderStats: {},
    orderStageTab: "pending",
    editingProductId: null,
    editingImages: [],
    queuedFiles: [], // For new products before first save
    manualOrderItems: [],
    previewTheme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
    savedDefaultTheme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
    christmasTheme: document.documentElement.dataset.christmas !== "off",
  };

  // Views
  const elLoginView = document.getElementById("login-view");
  const elWorkspace = document.getElementById("admin-workspace");
  const elLogoutBtn = document.getElementById("logout-btn");
  const elThemeBar = document.getElementById("admin-theme-bar");
  const elNavThemeSwitch = document.getElementById("nav-theme-switch");
  const elNavThemeLabel = document.getElementById("nav-theme-label");
  const elSaveThemeBtn = document.getElementById("save-theme-btn");
  const elSettingsThemeSwitch = document.getElementById("settings-theme-switch");
  const elSettingsThemeLabel = document.getElementById("settings-theme-label");
  const elSettingsThemeTitle = document.getElementById("settings-theme-title");
  const elNavXmasSwitch = document.getElementById("nav-xmas-switch");
  const elNavXmasLabel = document.getElementById("nav-xmas-label");
  const elSettingsXmasSwitch = document.getElementById("settings-xmas-switch");
  const elSettingsXmasLabel = document.getElementById("settings-xmas-label");
  const elSettingsXmasTitle = document.getElementById("settings-xmas-title");
  const elToast = document.getElementById("toast");
  const elLightbox = document.getElementById("lightbox");
  const elLightboxImg = document.getElementById("lightbox-img");

  // Tabs
  const tabBtns = document.querySelectorAll("[data-tab]");
  const tabPanels = {
    products: document.getElementById("tab-products"),
    orders: document.getElementById("tab-orders"),
    settings: document.getElementById("tab-settings"),
  };

  // Product Editor Modal
  const elEditorBackdrop = document.getElementById("product-editor-backdrop");
  const elEditorTitle = document.getElementById("editor-modal-title");
  const elEditorForm = document.getElementById("product-editor-form");
  const elImagesGrid = document.getElementById("product-images-grid");
  const elImgDropzone = document.getElementById("product-img-dropzone");
  const elImgInput = document.getElementById("product-img-input");

  // Manual Order Modal
  const elManualBackdrop = document.getElementById("manual-order-backdrop");
  const elManualItemsContainer = document.getElementById("mo-items-container");

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove("show"), 2800);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTHB(v) {
    return `฿${Number(v || 0).toLocaleString("th-TH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401) {
      showLogin();
      throw new Error("กรุณาเข้าสู่ระบบแอดมิน");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = Array.isArray(data.detail)
        ? data.detail.map((e) => e.msg || "ข้อมูลไม่ถูกต้อง").join(", ")
        : data.detail || "เกิดข้อผิดพลาด";
      throw new Error(msg);
    }
    return data;
  }

  function showLogin() {
    elLoginView.style.display = "block";
    elWorkspace.style.display = "none";
    elLogoutBtn.style.display = "none";
    elThemeBar.style.display = "none";
  }

  function showWorkspace() {
    elLoginView.style.display = "none";
    elWorkspace.style.display = "block";
    elLogoutBtn.style.display = "inline-flex";
    elThemeBar.style.display = "inline-flex";
    applyThemeUI(state.previewTheme);
    applyChristmasUI(state.christmasTheme);
  }

  function applyChristmasUI(enabled) {
    const on = Boolean(enabled);
    state.christmasTheme = on;
    document.documentElement.dataset.christmas = on ? "on" : "off";

    if (elNavXmasSwitch) {
      elNavXmasSwitch.setAttribute("aria-checked", String(on));
      elNavXmasLabel.textContent = on ? "🎄 คริสต์มาส" : "🎄 ปิดอยู่";
    }
    if (elSettingsXmasSwitch) {
      elSettingsXmasSwitch.setAttribute("aria-checked", String(on));
      elSettingsXmasLabel.textContent = on ? "เปิดอยู่" : "ปิดอยู่";
      elSettingsXmasTitle.textContent = on
        ? "🎄 ธีมคริสต์มาส & หิมะ (เปิดใช้งาน)"
        : "🎄 ธีมคริสต์มาส & หิมะ (ปิดใช้งาน)";
    }
  }

  async function toggleChristmasTheme() {
    const next = !state.christmasTheme;
    applyChristmasUI(next);
    try {
      const data = await apiJson("/api/admin/christmas-theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ christmas_theme: next }),
      });
      applyChristmasUI(Boolean(data.christmas_theme));
      showToast(
        data.christmas_theme
          ? "เปิดธีมคริสต์มาส & หิมะบนหน้าร้านแล้ว 🎄"
          : "ปิดธีมคริสต์มาส & หิมะแล้ว"
      );
    } catch (err) {
      applyChristmasUI(!next);
      showToast(err.message);
    }
  }

  function applyThemeUI(theme) {
    const normalized = theme === "light" ? "light" : "dark";
    const isDark = normalized === "dark";
    state.previewTheme = normalized;
    document.documentElement.dataset.theme = normalized;

    elNavThemeSwitch.setAttribute("aria-checked", String(isDark));
    elNavThemeLabel.textContent = isDark ? "โหมดมืด" : "โหมดสว่าง";

    elSettingsThemeSwitch.setAttribute("aria-checked", String(isDark));
    elSettingsThemeLabel.textContent = isDark ? "Dark Mode" : "Light Mode";
    elSettingsThemeTitle.textContent = isDark
      ? "Dark Mode (โทนมืด)"
      : "Light Mode (โทนสว่าง)";

    const isDirty = normalized !== state.savedDefaultTheme;
    elSaveThemeBtn.textContent = isDirty ? "บันทึกเป็นค่าเริ่มต้น *" : "บันทึกเป็นค่าเริ่มต้น";
  }

  function togglePreviewTheme() {
    applyThemeUI(state.previewTheme === "dark" ? "light" : "dark");
  }

  async function checkSession() {
    try {
      const res = await fetch("/api/admin/me");
      if (!res.ok) {
        showLogin();
        return;
      }
      showWorkspace();
      await Promise.all([loadProducts(), loadOrders(), loadSettings()]);
    } catch {
      showLogin();
    }
  }

  // -------------------------------------------------------------------------
  // Products Tab
  // -------------------------------------------------------------------------
  async function loadProducts() {
    const data = await apiJson("/api/admin/products");
    state.products = data.products || [];
    renderAdminProducts();
  }

  function renderAdminProducts() {
    const query = document.getElementById("admin-product-search").value.trim().toLowerCase();
    const filtered = state.products.filter(
      (p) =>
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.material.toLowerCase().includes(query)
    );

    const container = document.getElementById("admin-products-list");
    if (!filtered.length) {
      container.innerHTML = `<div class="panel-card" style="text-align:center; color:var(--text-secondary);">ยังไม่มีสินค้า กด "+ เพิ่มสินค้าใหม่" เพื่อเริ่มต้น</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (p) => `
        <div class="admin-product-row">
          <img src="${escapeHtml(p.cover_url || "/static/images/logo.jpg")}" alt="${escapeHtml(p.name)}" />
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:1rem;">${escapeHtml(p.name)}</strong>
              <span class="badge badge-${escapeHtml(p.stock_status)}">${STOCK_LABELS[p.stock_status] || p.stock_status}</span>
            </div>
            <div style="font-size:0.84rem; color:var(--text-secondary); margin-top:4px;">
              หมวดหมู่: ${escapeHtml(p.category)} | ราคา: <strong style="color:var(--accent-orange); font-family:var(--font-mono);">${formatTHB(p.price)}</strong> | รูปตัวอย่าง: ${p.images?.length || 0} รูป
            </div>
            <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
              สี: ${escapeHtml(p.colors || "-")} | วัสดุ: ${escapeHtml(p.material || "-")}
            </div>
          </div>
          <div class="admin-product-actions" style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-product="${p.id}">แก้ไข / จัดการรูป</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-product="${p.id}">ลบ</button>
          </div>
        </div>`
      )
      .join("");

    container.querySelectorAll("[data-edit-product]").forEach((btn) => {
      btn.addEventListener("click", () => openProductEditor(Number(btn.dataset.editProduct)));
    });
    container.querySelectorAll("[data-del-product]").forEach((btn) => {
      btn.addEventListener("click", () => deleteProduct(Number(btn.dataset.delProduct)));
    });
  }

  function openProductEditor(productId = null) {
    state.editingProductId = productId;
    state.queuedFiles = [];
    elImgInput.value = "";

    if (productId) {
      const p = state.products.find((item) => item.id === productId);
      if (!p) return;
      elEditorTitle.textContent = `แก้ไขสินค้า: ${p.name}`;
      document.getElementById("p-name").value = p.name;
      document.getElementById("p-category").value = p.category;
      document.getElementById("p-type").value = p.product_type || "standard";
      document.getElementById("p-price").value = p.price;
      document.getElementById("p-extra-letter").value = p.extra_letter_price ?? 10;
      document.getElementById("p-strap-price").value = p.strap_price ?? 10;
      document.getElementById("p-material").value = p.material;
      document.getElementById("p-dimensions").value = p.dimensions;
      document.getElementById("p-colors").value = p.colors;
      document.getElementById("p-status").value = p.stock_status;
      document.getElementById("p-qty").value = p.stock_qty;
      document.getElementById("p-desc").value = p.description;
      state.editingImages = p.images || [];
    } else {
      elEditorTitle.textContent = "เพิ่มสินค้าใหม่";
      elEditorForm.reset();
      document.getElementById("p-type").value = "standard";
      document.getElementById("p-extra-letter").value = "10";
      document.getElementById("p-strap-price").value = "10";
      document.getElementById("p-material").value = "PLA+";
      document.getElementById("p-colors").value = "ดำ, ขาว, ส้ม N3D";
      document.getElementById("p-status").value = "ready";
      document.getElementById("p-qty").value = "10";
      state.editingImages = [];
    }

    syncProductTypeUI();
    renderEditorImages();
    elEditorBackdrop.classList.add("open");
  }

  function syncProductTypeUI() {
    const isClicker = document.getElementById("p-type").value === "clicker_letters";
    document.getElementById("clicker-pricing-fields").style.display = isClicker ? "block" : "none";
    document.getElementById("p-price-label").textContent = isClicker
      ? "ราคาตัวอักษรแรก (บาท) *"
      : "ราคา (บาท) *";
  }

  function renderEditorImages() {
    if (state.editingProductId) {
      if (!state.editingImages.length) {
        elImagesGrid.innerHTML = `<div style="grid-column:1/-1; color:var(--text-muted); font-size:0.85rem;">ยังไม่มีรูปตัวอย่างสินค้า</div>`;
        return;
      }
      elImagesGrid.innerHTML = state.editingImages
        .map(
          (img) => `
          <div class="img-tile ${img.is_cover ? "is-cover" : ""}">
            <img src="${escapeHtml(img.image_url)}" alt="ตัวอย่างสินค้า" />
            <div class="img-tile-actions">
              <button type="button" data-set-cover="${img.id}" ${img.is_cover ? "disabled" : ""}>
                ${img.is_cover ? "รูปหลัก" : "ตั้งเป็นหลัก"}
              </button>
              <button type="button" data-del-img="${img.id}" style="color:#fca5a5;">ลบ</button>
            </div>
          </div>`
        )
        .join("");

      elImagesGrid.querySelectorAll("[data-set-cover]").forEach((b) => {
        b.addEventListener("click", () => setCoverImage(state.editingProductId, Number(b.dataset.setCover)));
      });
      elImagesGrid.querySelectorAll("[data-del-img]").forEach((b) => {
        b.addEventListener("click", () => deleteProductImage(state.editingProductId, Number(b.dataset.delImg)));
      });
      return;
    }

    // New product queued files preview
    if (!state.queuedFiles.length) {
      elImagesGrid.innerHTML = `<div style="grid-column:1/-1; color:var(--text-muted); font-size:0.85rem;">เลือกรูปตัวอย่างได้ทันที รูปจะถูกอัปโหลดเมื่อกดบันทึกสินค้า</div>`;
      return;
    }
    elImagesGrid.innerHTML = state.queuedFiles
      .map(
        (item, idx) => `
        <div class="img-tile ${idx === 0 ? "is-cover" : ""}">
          <img src="${escapeHtml(item.previewUrl)}" alt="Preview" />
          <div class="img-tile-actions">
            <span style="font-size:0.7rem; color:var(--text-secondary); padding:4px;">${idx === 0 ? "รูปหลัก" : `รูป ${idx + 1}`}</span>
            <button type="button" data-remove-queued="${idx}" style="color:#fca5a5;">นำออก</button>
          </div>
        </div>`
      )
      .join("");

    elImagesGrid.querySelectorAll("[data-remove-queued]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.dataset.removeQueued);
        URL.revokeObjectURL(state.queuedFiles[idx].previewUrl);
        state.queuedFiles.splice(idx, 1);
        renderEditorImages();
      });
    });
  }

  async function handleImageFilesSelected(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;

    if (state.editingProductId) {
      showToast(`กำลังอัปโหลด ${files.length} รูป...`);
      for (const file of files) {
        const data = await apiJson(`/api/admin/products/${state.editingProductId}/images`, {
          method: "POST",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        state.editingImages = data.product.images || [];
      }
      renderEditorImages();
      await loadProducts();
      showToast("อัปโหลดรูปตัวอย่างสำเร็จ");
    } else {
      for (const file of files) {
        state.queuedFiles.push({
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
      renderEditorImages();
    }
  }

  async function setCoverImage(productId, imageId) {
    const data = await apiJson(`/api/admin/products/${productId}/images/${imageId}/cover`, {
      method: "PUT",
    });
    state.editingImages = data.product.images || [];
    renderEditorImages();
    await loadProducts();
    showToast("เปลี่ยนรูปหลักแล้ว");
  }

  async function deleteProductImage(productId, imageId) {
    const data = await apiJson(`/api/admin/products/${productId}/images/${imageId}`, {
      method: "DELETE",
    });
    state.editingImages = data.product.images || [];
    renderEditorImages();
    await loadProducts();
    showToast("ลบรูปภาพแล้ว");
  }

  async function deleteProduct(productId) {
    if (!confirm("ต้องการลบสินค้านี้ออกจากร้านถาวรใช่หรือไม่?")) return;
    await apiJson(`/api/admin/products/${productId}`, { method: "DELETE" });
    await loadProducts();
    showToast("ลบสินค้าเรียบร้อย");
  }

  // -------------------------------------------------------------------------
  // Orders Tab
  // -------------------------------------------------------------------------
  async function loadOrders() {
    const channel = document.getElementById("filter-order-channel").value;
    const params = new URLSearchParams();
    if (channel) params.set("channel", channel);

    const data = await apiJson(`/api/admin/orders?${params.toString()}`);
    state.orders = data.orders || [];
    state.orderStats = data.stats || {};
    renderOrderStats();
    renderAdminOrders();
  }

  function renderOrderStats() {
    const counts = { pending: 0, printing: 0, shipped: 0 };
    for (const o of state.orders) {
      counts[getOrderStage(o.status)] += 1;
    }
    const cards = [
      { key: "pending", label: "รอตรวจสอบสลิป", val: counts.pending, color: "var(--text-primary)" },
      { key: "printing", label: "กำลังปริ้น 3D", val: counts.printing, color: "var(--accent-amber)" },
      { key: "shipped", label: "จัดส่งเสร็จแล้ว", val: counts.shipped, color: "var(--accent-success)" },
    ];
    document.getElementById("order-stats").innerHTML = cards
      .map(
        (c) => `
        <div class="stat-card" data-stat-stage="${c.key}" style="cursor:pointer;">
          <div style="font-size:0.84rem; color:var(--text-secondary);">${c.label}</div>
          <div class="stat-value" style="color:${c.color};">${c.val}</div>
        </div>`
      )
      .join("");
    document.querySelectorAll("[data-stat-stage]").forEach((el) => {
      el.addEventListener("click", () => {
        state.orderStageTab = el.dataset.statStage;
        renderAdminOrders();
      });
    });
    document.querySelectorAll("[data-stage-count]").forEach((el) => {
      el.textContent = String(counts[el.dataset.stageCount] || 0);
    });
  }

  function parseOrder3DConfig(item) {
    if (item.custom_data) {
      try {
        const parsed = JSON.parse(item.custom_data);
        if (parsed && parsed.letters) return parsed;
      } catch (_) {}
    }
    const spec = String(item.custom_spec || "");
    const mLetters = spec.match(/อักษร:\s*([^\s(]+)/);
    if (!mLetters) return null;
    const letters = mLetters[1];
    const isSingle = spec.includes("ฐานเดียว");
    const mBase = spec.match(/ฐานล่าง:\s*([^)]+)/);
    const addStrap = spec.includes("เพิ่มเชือก");
    const mStrapCol = spec.match(/เพิ่มเชือก\s*สี([^\s(]+)/);
    const keySpecs = Array.from(letters).map((ch, idx) => {
      const re = new RegExp(`${idx + 1}\\.[^\\(]+\\(อักษร:([^/]+)/บน:([^/\\)]+)(?:/ล่าง:([^\\)]+))?\\)`);
      const mk = spec.match(re);
      return {
        letter: ch,
        letter_color: (mk && mk[1] !== "-" ? mk[1] : "ดำ"),
        cap_color: (mk && mk[2] !== "-" ? mk[2] : "ขาว"),
        base_color: (mk && mk[3] && mk[3] !== "-" ? mk[3] : (mBase ? mBase[1] : "แดง")),
      };
    });
    return {
      letters,
      style: isSingle ? "single_base" : "linked",
      addStrap,
      strapColor: mStrapCol ? mStrapCol[1] : "ดำ",
      singleBaseColor: mBase ? mBase[1] : (keySpecs[0]?.base_color || "แดง"),
      keySpecs,
    };
  }

  let activeAdmin3DCfg = null;
  let activeAdmin3DOrderCode = "";

  function closeOrder3DModal() {
    if (window.N3DClicker3D) window.N3DClicker3D.dispose();
    activeAdmin3DCfg = null;
    const backdrop = document.getElementById("order-3d-backdrop");
    if (backdrop) {
      backdrop.classList.remove("open");
      backdrop.style.display = "none";
    }
  }

  function openOrder3DModal(order, item, cfg) {
    const backdrop = document.getElementById("order-3d-backdrop");
    const stageEl = document.getElementById("admin-3d-stage");
    const specsEl = document.getElementById("admin-3d-specs");
    const explodeBtn = document.getElementById("admin-3d-explode-btn");
    if (!backdrop || !stageEl || !specsEl) {
      showToast("ไม่พบหน้าต่าง 3D (กรุณากด Ctrl+Shift+R รีเฟรชหน้าแอดมิน)");
      return;
    }

    activeAdmin3DCfg = { ...cfg, exploded: false };
    activeAdmin3DOrderCode = order.order_code || "";
    if (explodeBtn) explodeBtn.classList.remove("active");

    document.getElementById("admin-3d-title").textContent = `${order.order_code} — ${item.product_name}`;
    document.getElementById("admin-3d-sub").textContent = `ลูกค้า: ${order.customer_name} • จำนวน ${item.quantity} ชิ้น`;

    const styleTxt = cfg.style === "single_base"
      ? `ฐานเดียว (สีฐาน: ${cfg.singleBaseColor || "แดง"})`
      : "ฐานจีบแยกทีละตัว";
    const countBy = (arr, fn) => {
      const m = new Map();
      for (const x of arr) {
        const k = fn(x) || "-";
        m.set(k, (m.get(k) || 0) + 1);
      }
      return Array.from(m.entries()).map(([k, v]) => `${escapeHtml(k)} ×${v}`).join(", ");
    };
    const specs = cfg.keySpecs || [];
    const baseSummary = cfg.style === "single_base"
      ? `${escapeHtml(cfg.singleBaseColor || "แดง")} ×1 (ฐานเดียว)`
      : countBy(specs, (s) => s.base_color);
    const capSummary = countBy(specs, (s) => s.cap_color);
    const letterSummary = countBy(specs, (s) => s.letter_color);

    specsEl.innerHTML = `
      <div class="admin-3d-summary-box">
        <div><strong>ข้อความ/อีโมจิ:</strong> <span style="font-family:var(--font-mono); font-size:1rem;">${escapeHtml(cfg.letters)}</span> (${Array.from(cfg.letters).length} ปุ่ม)</div>
        <div><strong>แบบฐาน:</strong> ${escapeHtml(styleTxt)}</div>
        <div><strong>เชือก:</strong> ${cfg.addStrap ? `ใส่เชือกสี${escapeHtml(cfg.strapColor || "ดำ")}` : "ไม่ใส่เชือก"}</div>
      </div>
      <div class="admin-3d-print-box">
        <div style="font-weight:700; font-size:0.84rem; margin-bottom:4px;">สรุปสีสำหรับหยิบเส้นเตรียมปริ้น</div>
        <div>• <strong>ฐานล่าง:</strong> ${baseSummary || "-"}</div>
        <div>• <strong>ปุ่มบน:</strong> ${capSummary || "-"}</div>
        <div>• <strong>ตัวอักษร/ลาย:</strong> ${letterSummary || "-"}</div>
      </div>
      <div style="font-weight:700; font-size:0.86rem; margin:10px 0 6px;">รายละเอียดทีละปุ่ม</div>
      <div class="admin-key-spec-list">
        ${specs
          .map(
            (sp, i) => `
          <div class="admin-key-spec-item">
            <span class="admin-key-badge">${i + 1}: ${escapeHtml(sp.letter)}</span>
            <span>อักษร/ลาย: <strong>${escapeHtml(sp.letter_color)}</strong></span>
            <span>ปุ่มบน: <strong>${escapeHtml(sp.cap_color)}</strong></span>
            ${cfg.style === "linked" ? `<span>ฐานล่าง: <strong>${escapeHtml(sp.base_color)}</strong></span>` : ""}
          </div>`
          )
          .join("")}
      </div>
    `;

    backdrop.className = "backdrop open";
    backdrop.style.display = "flex";
    backdrop.style.zIndex = "95";
    const modalEl = backdrop.firstElementChild;
    if (modalEl) modalEl.classList.add("modal");
    if (window.N3DClicker3D) {
      requestAnimationFrame(() => {
        try {
          window.N3DClicker3D.mount(stageEl, activeAdmin3DCfg);
        } catch (err) {
          showToast("โหลด 3D ไม่สำเร็จ: " + (err?.message || err));
        }
      });
    } else {
      showToast("ไม่พบตัวแสดงผล 3D (N3DClicker3D)");
    }
  }

  document.getElementById("admin-3d-close-btn")?.addEventListener("click", closeOrder3DModal);
  document.getElementById("order-3d-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "order-3d-backdrop") closeOrder3DModal();
  });
  document.getElementById("admin-3d-explode-btn")?.addEventListener("click", (e) => {
    if (!activeAdmin3DCfg || !window.N3DClicker3D) return;
    activeAdmin3DCfg.exploded = !activeAdmin3DCfg.exploded;
    e.currentTarget.classList.toggle("active", activeAdmin3DCfg.exploded);
    window.N3DClicker3D.update(activeAdmin3DCfg);
  });
  document.getElementById("admin-3d-reset-btn")?.addEventListener("click", () => {
    if (activeAdmin3DCfg && window.N3DClicker3D) window.N3DClicker3D.resetCamera(activeAdmin3DCfg);
  });
  document.getElementById("admin-3d-save-btn")?.addEventListener("click", () => {
    if (!window.N3DClicker3D) return;
    const url = window.N3DClicker3D.capturePng();
    if (!url) return;
    const a = document.createElement("a");
    a.download = `${activeAdmin3DOrderCode || "order"}-3d.png`;
    a.href = url;
    a.click();
  });

  function renderAdminOrders() {
    document.querySelectorAll("[data-order-stage]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.orderStage === state.orderStageTab);
    });

    const container = document.getElementById("admin-orders-list");
    const filteredOrders = state.orders.filter((o) => getOrderStage(o.status) === state.orderStageTab);
    if (!filteredOrders.length) {
      const emptyLabels = {
        pending: "ไม่มีออเดอร์รอตรวจสอบสลิป",
        printing: "ไม่มีออเดอร์ที่กำลังปริ้น 3D",
        shipped: "ยังไม่มีออเดอร์ที่จัดส่งเสร็จแล้ว",
      };
      container.innerHTML = `<div class="panel-card" style="text-align:center; color:var(--text-secondary);">${emptyLabels[state.orderStageTab] || "ยังไม่มีออเดอร์"}</div>`;
      return;
    }

    container.innerHTML = filteredOrders
      .map(
        (o) => {
          const stage = getOrderStage(o.status);
          const stageActionBtn =
            stage === "pending"
              ? `<button type="button" class="btn btn-primary btn-sm" style="background:#16a34a; border-color:#16a34a;" data-quick-status="${o.id}:printing">ยืนยันสลิป → กำลังปริ้น</button>`
              : stage === "printing"
              ? `<button type="button" class="btn btn-primary btn-sm" style="background:#0284c7; border-color:#0284c7;" data-quick-status="${o.id}:shipped">จัดส่งเสร็จแล้ว</button>`
              : "";

          return `
        <div class="panel-card" data-order-card="${o.id}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:10px;">
            <div>
              <span style="font-family:var(--font-mono); font-size:1.05rem; font-weight:700; color:var(--accent-orange);">${escapeHtml(o.order_code)}</span>
              <span class="badge badge-channel" style="margin-left:6px;">${escapeHtml(o.channel)}</span>
              <span class="badge badge-${escapeHtml(o.status)}" style="margin-left:6px;">${STATUS_LABELS[o.status] || o.status}</span>
              <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">สั่งเมื่อ: ${escapeHtml(o.created_at)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-family:var(--font-mono); font-size:1.2rem; font-weight:700; color:var(--accent-cyan);">${formatTHB(o.total_amount)}</div>
              <div style="font-size:0.78rem; color:var(--text-muted);">(ค่าส่ง ${formatTHB(o.shipping_fee)})</div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr auto; gap:16px; align-items:start;">
            <div>
              <div style="font-size:0.9rem; margin-bottom:6px;">
                <strong>ลูกค้า:</strong> ${escapeHtml(o.customer_name)}
                ${o.customer_phone ? ` | <strong>โทร:</strong> ${escapeHtml(o.customer_phone)}` : ""}
                ${o.customer_contact ? ` | <strong>ติดต่อ:</strong> ${escapeHtml(o.customer_contact)}` : ""}
              </div>
              <div style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:8px;">
                <strong>ที่อยู่:</strong> ${escapeHtml(o.shipping_address || "-")}
              </div>
              <ul style="margin:0 0 10px; padding-left:18px; font-size:0.88rem;">
                ${o.items
                  .map((i, idx) => {
                    const has3D = Boolean(parseOrder3DConfig(i));
                    return `<li style="margin-bottom:4px;">
                      ${escapeHtml(i.product_name)}${i.selected_color ? ` (สี: ${escapeHtml(i.selected_color)})` : ""}${i.custom_spec ? ` — <span style="color:var(--accent-cyan);">${escapeHtml(i.custom_spec)}</span>` : ""} × ${i.quantity} — <span style="font-family:var(--font-mono);">${formatTHB(i.unit_price * i.quantity)}</span>
                      ${has3D ? `<button type="button" class="admin-view-3d-btn" data-view3d="${o.id}:${idx}">ดูโมเดล 3D</button>` : ""}
                    </li>`;
                  })
                  .join("")}
              </ul>
            </div>

            ${
              o.slip_url
                ? `<div style="text-align:center;">
                     <img src="${escapeHtml(o.slip_url)}" alt="สลิปโอนเงิน" data-zoom-src="${escapeHtml(o.slip_url)}" style="width:92px; height:112px; object-fit:cover; border-radius:8px; border:1px solid var(--border-strong); cursor:zoom-in;" />
                     <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">คลิกดูสลิป</div>
                   </div>`
                : ""
            }
          </div>

          <div class="admin-order-actions">
            <input class="form-control" type="text" placeholder="เลขพัสดุ (Tracking No.)" value="${escapeHtml(o.tracking_number)}" data-order-tracking="${o.id}" />
            <input class="form-control" type="text" placeholder="หมายเหตุแอดมิน" value="${escapeHtml(o.note)}" data-order-note="${o.id}" />
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              ${stageActionBtn}
              <button type="button" class="btn btn-secondary btn-sm" data-save-order="${o.id}">บันทึก</button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-order="${o.id}">ลบออเดอร์</button>
            </div>
          </div>
        </div>`;
        }
      )
      .join("");

    container.querySelectorAll("[data-zoom-src]").forEach((img) => {
      img.addEventListener("click", () => {
        elLightboxImg.src = img.dataset.zoomSrc;
        elLightbox.classList.add("open");
      });
    });

    container.querySelectorAll("[data-view3d]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [oidStr, idxStr] = (btn.dataset.view3d || "").split(":");
        const order = state.orders.find((x) => Number(x.id) === Number(oidStr));
        const item = order?.items?.[Number(idxStr)];
        const cfg = item ? parseOrder3DConfig(item) : null;
        if (!order || !item || !cfg) {
          showToast("ไม่สามารถอ่านข้อมูล 3D ของรายการนี้ได้");
          return;
        }
        openOrder3DModal(order, item, cfg);
      });
    });

    container.querySelectorAll("[data-quick-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [oidStr, newStatus] = btn.dataset.quickStatus.split(":");
        const oid = Number(oidStr);
        const tracking_number = container.querySelector(`[data-order-tracking="${oid}"]`).value;
        const note = container.querySelector(`[data-order-note="${oid}"]`).value;
        await apiJson(`/api/admin/orders/${oid}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus, tracking_number, note }),
        });
        showToast(
          newStatus === "printing"
            ? "ยืนยันสลิปแล้ว ย้ายไปแท็บกำลังปริ้น 3D"
            : "อัปเดตเป็นจัดส่งเสร็จแล้ว"
        );
        await loadOrders();
      });
    });

    container.querySelectorAll("[data-save-order]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const oid = Number(btn.dataset.saveOrder);
        const tracking_number = container.querySelector(`[data-order-tracking="${oid}"]`).value;
        const note = container.querySelector(`[data-order-note="${oid}"]`).value;

        await apiJson(`/api/admin/orders/${oid}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tracking_number, note }),
        });
        showToast("บันทึกข้อมูลออเดอร์แล้ว");
        await loadOrders();
      });
    });

    container.querySelectorAll("[data-delete-order]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const oid = Number(btn.dataset.deleteOrder);
        if (!window.confirm("ต้องการลบออเดอร์นี้ออกจากระบบถาวรใช่ไหม?")) return;
        await apiJson(`/api/admin/orders/${oid}`, { method: "DELETE" });
        showToast("ลบออเดอร์เรียบร้อยแล้ว");
        await loadOrders();
      });
    });
  }

  function addManualOrderRow(preset = null) {
    state.manualOrderItems.push(
      preset || {
        product_id: state.products[0]?.id || null,
        product_name: state.products[0]?.name || "",
        selected_color: "",
        unit_price: state.products[0]?.price || 0,
        quantity: 1,
      }
    );
    renderManualOrderRows();
  }

  function renderManualOrderRows() {
    const productOptions = state.products
      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${formatTHB(p.price)})</option>`)
      .join("");

    elManualItemsContainer.innerHTML = state.manualOrderItems
      .map(
        (row, idx) => `
        <div style="border:1px solid var(--border-subtle); border-radius:8px; padding:10px; margin-bottom:8px; background:var(--bg-input);">
          <div style="display:flex; gap:8px; margin-bottom:8px;">
            <select class="form-control" data-mo-pick="${idx}" style="flex:1;">
              <option value="">-- เลือกจากสินค้าในร้าน หรือพิมพ์เองด้านล่าง --</option>
              ${productOptions}
            </select>
            ${
              state.manualOrderItems.length > 1
                ? `<button type="button" class="btn btn-danger btn-sm" data-mo-del="${idx}">ลบ</button>`
                : ""
            }
          </div>
          <div style="display:grid; grid-template-columns: 1.4fr 1fr 0.8fr 0.6fr; gap:6px;">
            <input class="form-control" type="text" placeholder="ชื่อสินค้า *" value="${escapeHtml(row.product_name)}" data-mo-name="${idx}" required />
            <input class="form-control" type="text" placeholder="สี" value="${escapeHtml(row.selected_color)}" data-mo-color="${idx}" />
            <input class="form-control" type="number" min="0" placeholder="ราคา" value="${row.unit_price}" data-mo-price="${idx}" required />
            <input class="form-control" type="number" min="1" placeholder="จำนวน" value="${row.quantity}" data-mo-qty="${idx}" required />
          </div>
        </div>`
      )
      .join("");

    elManualItemsContainer.querySelectorAll("[data-mo-pick]").forEach((sel) => {
      const idx = Number(sel.dataset.moPick);
      if (state.manualOrderItems[idx].product_id) {
        sel.value = String(state.manualOrderItems[idx].product_id);
      }
      sel.addEventListener("change", () => {
        const pid = Number(sel.value);
        const prod = state.products.find((p) => p.id === pid);
        if (prod) {
          state.manualOrderItems[idx].product_id = prod.id;
          state.manualOrderItems[idx].product_name = prod.name;
          state.manualOrderItems[idx].unit_price = prod.price;
          renderManualOrderRows();
        }
      });
    });

    elManualItemsContainer.querySelectorAll("[data-mo-del]").forEach((b) => {
      b.addEventListener("click", () => {
        state.manualOrderItems.splice(Number(b.dataset.moDel), 1);
        renderManualOrderRows();
      });
    });

    ["name", "color", "price", "qty"].forEach((field) => {
      elManualItemsContainer.querySelectorAll(`[data-mo-${field}]`).forEach((inp) => {
        inp.addEventListener("input", () => {
          const idx = Number(inp.dataset[`mo${field[0].toUpperCase()}${field.slice(1)}`]);
          if (field === "name") state.manualOrderItems[idx].product_name = inp.value;
          if (field === "color") state.manualOrderItems[idx].selected_color = inp.value;
          if (field === "price") state.manualOrderItems[idx].unit_price = Number(inp.value || 0);
          if (field === "qty") state.manualOrderItems[idx].quantity = Math.max(1, Number(inp.value || 1));
        });
      });
    });
  }

  // -------------------------------------------------------------------------
  // Settings Tab
  // -------------------------------------------------------------------------
  async function loadSettings() {
    const data = await apiJson("/api/admin/settings");
    const s = data.settings;
    document.getElementById("set-shop-name").value = s.shop_name || "";
    document.getElementById("set-shipping-fee").value = s.shipping_fee ?? 50;
    document.getElementById("set-tagline").value = s.tagline || "";
    document.getElementById("set-announcement").value = s.announcement || "";
    document.getElementById("set-promptpay").value = s.promptpay_id || "";
    document.getElementById("set-bank-name").value = s.bank_name || "";
    document.getElementById("set-bank-no").value = s.bank_account_no || "";
    document.getElementById("set-bank-acc").value = s.bank_account_name || "";
    document.getElementById("set-line-oa").value = s.line_oa_id || "";
    document.getElementById("set-fb-url").value = s.facebook_url || "";
    document.getElementById("set-ig-url").value = s.instagram_url || "";
    document.getElementById("set-tg-token").value = s.telegram_bot_token || "";
    document.getElementById("set-tg-chat").value = s.telegram_chat_id || "";
    state.savedDefaultTheme = s.default_theme === "light" ? "light" : "dark";
    applyThemeUI(state.savedDefaultTheme);
    applyChristmasUI(s.christmas_theme !== false);

    const preview = document.getElementById("set-qr-preview");
    if (s.qr_image_url) {
      preview.src = s.qr_image_url;
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
  }

  // -------------------------------------------------------------------------
  // Event Listeners
  // -------------------------------------------------------------------------
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("admin-password").value;
    try {
      await apiJson("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      document.getElementById("admin-password").value = "";
      showToast("เข้าสู่ระบบสำเร็จ");
      await checkSession();
    } catch (err) {
      showToast(err.message);
    }
  });

  elLogoutBtn.addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    showLogin();
    showToast("ออกจากระบบแล้ว");
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      Object.entries(tabPanels).forEach(([key, panel]) => {
        panel.style.display = key === target ? "block" : "none";
      });
      if (target === "orders") loadOrders();
    });
  });

  document.getElementById("admin-product-search").addEventListener("input", renderAdminProducts);
  document.getElementById("add-product-btn").addEventListener("click", () => openProductEditor(null));
  document.getElementById("p-type").addEventListener("change", syncProductTypeUI);
  document.getElementById("close-editor-modal").addEventListener("click", () => elEditorBackdrop.classList.remove("open"));
  document.getElementById("cancel-editor-btn").addEventListener("click", () => elEditorBackdrop.classList.remove("open"));

  elImgInput.addEventListener("change", (e) => handleImageFilesSelected(e.target.files));
  elImgDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    elImgDropzone.classList.add("dragover");
  });
  elImgDropzone.addEventListener("dragleave", () => elImgDropzone.classList.remove("dragover"));
  elImgDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    elImgDropzone.classList.remove("dragover");
    handleImageFilesSelected(e.dataTransfer.files);
  });

  elEditorForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("save-product-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "กำลังบันทึก...";

    try {
      const payload = {
        name: document.getElementById("p-name").value.trim(),
        category: document.getElementById("p-category").value.trim(),
        product_type: document.getElementById("p-type").value,
        price: Number(document.getElementById("p-price").value || 0),
        extra_letter_price: Number(document.getElementById("p-extra-letter").value || 10),
        strap_price: Number(document.getElementById("p-strap-price").value || 10),
        material: document.getElementById("p-material").value.trim(),
        dimensions: document.getElementById("p-dimensions").value.trim(),
        colors: document.getElementById("p-colors").value.trim(),
        stock_status: document.getElementById("p-status").value,
        stock_qty: Number(document.getElementById("p-qty").value || 0),
        description: document.getElementById("p-desc").value.trim(),
      };

      if (state.editingProductId) {
        await apiJson(`/api/admin/products/${state.editingProductId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("บันทึกการแก้ไขสินค้าแล้ว");
      } else {
        const created = await apiJson("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const newId = created.product.id;
        for (const item of state.queuedFiles) {
          await apiJson(`/api/admin/products/${newId}/images`, {
            method: "POST",
            headers: { "Content-Type": item.file.type || "application/octet-stream" },
            body: item.file,
          });
          URL.revokeObjectURL(item.previewUrl);
        }
        state.queuedFiles = [];
        showToast("เพิ่มสินค้าใหม่เรียบร้อย");
      }

      elEditorBackdrop.classList.remove("open");
      await loadProducts();
    } catch (err) {
      showToast(err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "บันทึกสินค้า";
    }
  });

  // Orders filters & Manual Order
  document.querySelectorAll("[data-order-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.orderStageTab = btn.dataset.orderStage;
      renderAdminOrders();
    });
  });
  document.getElementById("filter-order-channel").addEventListener("change", loadOrders);
  document.getElementById("open-manual-order-btn").addEventListener("click", () => {
    state.manualOrderItems = [];
    addManualOrderRow();
    document.getElementById("manual-order-form").reset();
    document.getElementById("mo-shipping").value = "50";
    elManualBackdrop.classList.add("open");
  });
  document.getElementById("close-manual-modal").addEventListener("click", () => elManualBackdrop.classList.remove("open"));
  document.getElementById("mo-add-row-btn").addEventListener("click", () => addManualOrderRow());

  document.getElementById("manual-order-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        channel: document.getElementById("mo-channel").value,
        status: document.getElementById("mo-status").value,
        customer_name: document.getElementById("mo-name").value.trim(),
        customer_phone: document.getElementById("mo-phone").value.trim(),
        customer_contact: document.getElementById("mo-contact").value.trim(),
        shipping_address: document.getElementById("mo-address").value.trim(),
        shipping_fee: Number(document.getElementById("mo-shipping").value || 0),
        note: document.getElementById("mo-note").value.trim(),
        items: state.manualOrderItems,
      };
      await apiJson("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      elManualBackdrop.classList.remove("open");
      showToast("บันทึกออเดอร์จากแชทเข้าคิวแล้ว");
      await loadOrders();
    } catch (err) {
      showToast(err.message);
    }
  });

  // Settings
  document.getElementById("set-qr-file").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await apiJson("/api/admin/settings/qr", {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const preview = document.getElementById("set-qr-preview");
      preview.src = data.qr_image_url;
      preview.style.display = "block";
      showToast("อัปโหลดรูป QR สำรองแล้ว");
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        shop_name: document.getElementById("set-shop-name").value.trim(),
        shipping_fee: Number(document.getElementById("set-shipping-fee").value || 0),
        tagline: document.getElementById("set-tagline").value.trim(),
        announcement: document.getElementById("set-announcement").value.trim(),
        promptpay_id: document.getElementById("set-promptpay").value.trim(),
        bank_name: document.getElementById("set-bank-name").value.trim(),
        bank_account_no: document.getElementById("set-bank-no").value.trim(),
        bank_account_name: document.getElementById("set-bank-acc").value.trim(),
        line_oa_id: document.getElementById("set-line-oa").value.trim(),
        facebook_url: document.getElementById("set-fb-url").value.trim(),
        instagram_url: document.getElementById("set-ig-url").value.trim(),
        telegram_bot_token: document.getElementById("set-tg-token").value.trim(),
        telegram_chat_id: document.getElementById("set-tg-chat").value.trim(),
        default_theme: state.previewTheme,
        christmas_theme: state.christmasTheme,
        new_admin_password: document.getElementById("set-new-pass").value,
      };
      const updated = await apiJson("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      state.savedDefaultTheme = updated.settings.default_theme || state.previewTheme;
      applyThemeUI(state.savedDefaultTheme);
      document.getElementById("set-new-pass").value = "";
      showToast("บันทึกการตั้งค่าร้านค้าแล้ว");
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("test-telegram-btn").addEventListener("click", async () => {
    const btn = document.getElementById("test-telegram-btn");
    btn.disabled = true;
    btn.textContent = "กำลังส่ง...";
    try {
      const data = await apiJson("/api/admin/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegram_bot_token: document.getElementById("set-tg-token").value.trim(),
          telegram_chat_id: document.getElementById("set-tg-chat").value.trim(),
        }),
      });
      showToast(data.message || "ส่งข้อความทดสอบสำเร็จ");
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "ส่งข้อความทดสอบ";
    }
  });

  elNavThemeSwitch.addEventListener("click", togglePreviewTheme);
  elSettingsThemeSwitch.addEventListener("click", togglePreviewTheme);
  if (elNavXmasSwitch) elNavXmasSwitch.addEventListener("click", toggleChristmasTheme);
  if (elSettingsXmasSwitch) elSettingsXmasSwitch.addEventListener("click", toggleChristmasTheme);
  elSaveThemeBtn.addEventListener("click", async () => {
    try {
      const data = await apiJson("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ default_theme: state.previewTheme }),
      });
      state.savedDefaultTheme = data.default_theme;
      applyThemeUI(state.savedDefaultTheme);
      showToast(
        state.savedDefaultTheme === "light"
          ? "บันทึก Light Mode เป็นโทนเริ่มต้นของเว็บแล้ว"
          : "บันทึก Dark Mode เป็นโทนเริ่มต้นของเว็บแล้ว"
      );
    } catch (err) {
      showToast(err.message);
    }
  });

  elLightbox.addEventListener("click", () => elLightbox.classList.remove("open"));

  // Boot
  checkSession();
})();
