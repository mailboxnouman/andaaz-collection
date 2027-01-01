
/*
 * SOLE ARCHIVE — Storefront Controller
 * Version 3
 *
 * Preserves:
 * Firebase catalogue, filters, cart, checkout,
 * WhatsApp ordering and direct product links.
 *
 * Adds:
 * Product pagination, manual image gallery,
 * appearance settings, announcement ticker,
 * brand ticker, welcome overlay and trust badges.
 */

import { db, functions, configured } from "./firebase.js";

import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

import { httpsCallable } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-functions.js";

/* =========================================================
   HELPERS
========================================================= */

const $ = selector => document.querySelector(selector);

const money = n =>
  "Rs " + Number(n || 0).toLocaleString("en-PK");

const safe = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const isMobile = () =>
  window.matchMedia("(max-width: 719px)").matches;

const timestamp = value => {
  if (value?.toMillis) return value.toMillis();
  if (value?.seconds) return value.seconds * 1000;
  return Number(value) || 0;
};

const photo = product =>
  product.imageUrls?.filter(Boolean)?.[0] ||
  product.imageUrl ||
  "https://placehold.co/800x800?text=Sole+Archive";

const getImages = product =>
  (product.imageUrls || [product.imageUrl])
    .filter(Boolean)
    .slice(0, 3);

/* =========================================================
   DEMO PRODUCTS
========================================================= */

const demo = [
  ["Adidas Tensaur Hook & Loop", "Adidas", "Kids", "27", "Excellent", 3000, 4000],
  ["Nike Court Vision Low", "Nike", "Sneakers", "26", "Very good", 2800, 3500],
  ["HOKA Clifton Running", "HOKA", "Running", "28", "Good", 4500, 6000],
  ["New Balance 574 Classic", "New Balance", "Casual", "27.5", "Excellent", 3800, 5000],
  ["Puma Smash v2", "Puma", "Sneakers", "25", "Very good", 2200, 3000],
  ["Reebok Classic Leather", "Reebok", "Casual", "29", "Good", 3200, 4200],
  ["Skechers Go Run", "Skechers", "Running", "26.5", "Excellent", 3500, 4500],
  ["ASICS Gel-Contend", "ASICS", "Running", "28", "Very good", 3900, 5200]
].map((item, index) => ({
  id: "sample" + index,
  title: item[0],
  brand: item[1],
  category: item[2],
  size: item[3],
  condition: item[4],
  price: item[5],
  originalPrice: item[6],
  status: "available",
  createdAt: Date.now() - index * 1000,
  imageUrls: [
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900"
  ],
  deepCleaned: false,
  sanitized: false
}));

/* =========================================================
   APPLICATION STATE
========================================================= */

let products = [...demo];

let deliveryFee = 250;

let selectedSizes = new Set();

let filters = {
  brand: new Set(),
  category: new Set(),
  condition: new Set(),
  min: "",
  max: ""
};

let cart = [];

try {
  cart = JSON.parse(localStorage.getItem("soleCart") || "[]");
  if (!Array.isArray(cart)) cart = [];
} catch {
  cart = [];
}

let visibleCount = isMobile() ? 10 : 15;

let currentGalleryIndex = 0;

let currentDetailProduct = null;

let currentAppearance = {};

/* =========================================================
   FIREBASE DATA
========================================================= */

async function loadStoreData() {
  if (!configured) return;

  try {
    const [productSnapshot, settingSnapshot] = await Promise.all([
      getDocs(
        query(
          collection(db, "products"),
          where("status", "==", "available")
        )
      ),

      getDoc(doc(db, "storeSettings", "general"))
    ]);

    if (!productSnapshot.empty) {
      products = productSnapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
      }));
    }

    if (settingSnapshot.exists()) {
      const settings = settingSnapshot.data();

      deliveryFee = Number(settings.deliveryFee ?? 250);

      currentAppearance =
        settings.appearance ||
        settings.websiteAppearance ||
        {};

      applyAppearance(currentAppearance);

      applyBrandSettings(settings);

      applyAnnouncement(settings);
    }

  } catch (error) {
    console.warn(
      "Firebase data unavailable; showing demo products.",
      error
    );
  }
}

/* =========================================================
   WEBSITE APPEARANCE
========================================================= */

function applyAppearance(appearance = {}) {
  const root = document.documentElement;

  const theme = appearance.theme || appearance.colors || appearance;

  const variables = {
    background: "--paper",
    text: "--ink",
    accent: "--accent",
    muted: "--muted",
    cardBackground: "--card-bg",
    headerBackground: "--header-bg",
    tickerBackground: "--ticker-bg",
    tickerText: "--ticker-text",
    storyBackground: "--story-bg"
  };

  Object.entries(variables).forEach(([key, variable]) => {
    if (theme[key]) {
      root.style.setProperty(variable, theme[key]);
    }
  });

  // Also accept direct CSS variable names from admin settings.
  Object.entries(theme).forEach(([key, value]) => {
    if (
      typeof key === "string" &&
      key.startsWith("--") &&
      typeof value === "string"
    ) {
      root.style.setProperty(key, value);
    }
  });

  // Optional homepage banner image.
  const bannerUrl =
    appearance.bannerUrl ||
    appearance.heroImage ||
    appearance.banner;

  if (typeof bannerUrl === "string" && bannerUrl.trim()) {
    const story = $(".story-section");

    if (story) {
      story.style.backgroundImage =
        `linear-gradient(#0005,#0005),url("${bannerUrl}")`;

      story.style.backgroundSize = "cover";
      story.style.backgroundPosition = "center";
      story.style.color = "#fff";
    }
  }
}

/* =========================================================
   BRAND TICKER
========================================================= */

const defaultBrands = [
  "Adidas",
  "Nike",
  "Puma",
  "HOKA",
  "New Balance",
  "Reebok",
  "Skechers",
  "ASICS"
];

function renderBrandItem(brand) {
  if (typeof brand === "string") {
    return `<span class="brand-logo-text">${safe(brand)}</span>`;
  }

  const name = brand.name || brand.title || "Brand";

  if (brand.logoUrl || brand.imageUrl || brand.logo) {
    const url = brand.logoUrl || brand.imageUrl || brand.logo;

    return `
      <img
        src="${safe(url)}"
        alt="${safe(name)}"
        title="${safe(name)}"
        loading="lazy"
      >
    `;
  }

  return `<span class="brand-logo-text">${safe(name)}</span>`;
}

function applyBrandSettings(settings = {}) {
  const track = $("#brandTrack");

  if (!track) return;

  const appearance = settings.appearance || {};

  const brands =
    settings.brands ||
    appearance.brands ||
    defaultBrands;

  if (!Array.isArray(brands) || !brands.length) return;

  const content = brands.map(renderBrandItem).join("");

  // Two identical groups create a continuous ticker.
  track.innerHTML = `
    <div class="brand-marquee-group">${content}</div>
    <div class="brand-marquee-group" aria-hidden="true">${content}</div>
  `;
}

/* =========================================================
   ANNOUNCEMENT TICKER
========================================================= */

function containsUrdu(text) {
  return /[\u0600-\u06FF]/.test(text);
}

function applyAnnouncement(settings = {}) {
  const bar = $("#announcementBar");
  const track = $("#announcementTrack");

  if (!bar || !track) return;

  const appearance = settings.appearance || {};

  const announcement =
    settings.announcement ||
    settings.announcementText ||
    appearance.announcement ||
    appearance.announcementText ||
    "";

  const enabled =
    settings.announcementEnabled ??
    settings.showAnnouncement ??
    appearance.announcementEnabled ??
    appearance.showAnnouncement ??
    true;

  const message = String(announcement || "").trim();

  if (!enabled || !message) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;

  const rtl = containsUrdu(message);

  track.setAttribute("dir", rtl ? "rtl" : "ltr");

  track.classList.toggle("rtl", rtl);

  const text = safe(message);

  track.innerHTML = `
    <span>${text}</span>
    <span aria-hidden="true">${text}</span>
  `;
}

/* =========================================================
   PRODUCT FILTERS
========================================================= */

function buildFilters() {
  for (const key of ["brand", "category", "condition"]) {
    const container = $("#" + key + "Filters");

    if (!container) continue;

    const values = [
      ...new Set(products.map(product => product[key]).filter(Boolean))
    ].sort();

    container.innerHTML = values.map(value => `
      <label class="check-option">
        <input
          type="checkbox"
          data-filter="${key}"
          value="${safe(value)}"
          ${filters[key].has(value) ? "checked" : ""}
        >
        <span>${safe(value)}</span>
      </label>
    `).join("");
  }
}

function filteredProducts() {
  let list = products.filter(product =>
    product.status === "available"
  );

  const search = $("#search")?.value.trim().toLowerCase() || "";

  if (search) {
    list = list.filter(product =>
      [
        product.title,
        product.brand,
        product.category,
        product.size,
        product.condition
      ].join(" ").toLowerCase().includes(search)
    );
  }

  if (selectedSizes.size) {
    list = list.filter(product =>
      selectedSizes.has(String(product.size))
    );
  }

  for (const key of ["brand", "category", "condition"]) {
    if (filters[key].size) {
      list = list.filter(product =>
        filters[key].has(product[key])
      );
    }
  }

  if (filters.min) {
    list = list.filter(product =>
      Number(product.price) >= Number(filters.min)
    );
  }

  if (filters.max) {
    list = list.filter(product =>
      Number(product.price) <= Number(filters.max)
    );
  }

  const sort = $("#sort")?.value;

  if (sort === "low") {
    list.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === "high") {
    list.sort((a, b) => Number(b.price) - Number(a.price));
  } else {
    list.sort((a, b) =>
      timestamp(b.createdAt) - timestamp(a.createdAt)
    );
  }

  return list;
}

/* =========================================================
   PRODUCT TRUST BADGES
========================================================= */

function productBadges(product) {
  const badges = [];

  if (product.status === "available") {
    badges.push(`
      <span class="product-badge available">
        Only 1 Available
      </span>
    `);
  }

  // These badges appear only when the corresponding
  // Firestore product fields are explicitly true.
  if (product.deepCleaned === true) {
    badges.push(`
      <span class="product-badge cleaned">
        Deep Cleaned
      </span>
    `);
  }

  if (product.sanitized === true) {
    badges.push(`
      <span class="product-badge sanitized">
        Sanitized
      </span>
    `);
  }

  if (!badges.length) return "";

  return `
    <div class="product-badges">
      ${badges.join("")}
    </div>
  `;
}

/* =========================================================
   PRODUCT CARD
========================================================= */

function cardHTML(product) {
  const images = getImages(product);

  const original = Number(product.originalPrice);
  const price = Number(product.price);

  return `
    <article
      class="product-card"
      data-product="${safe(product.id)}"
    >
      <div class="product-photo-wrap">

        <img
          data-gallery="${safe(product.id)}"
          data-index="0"
          src="${safe(images[0] || photo(product))}"
          alt="${safe(product.title)}"
          loading="lazy"
        >

        ${productBadges(product)}

        ${
          images.length > 1
            ? `
              <button
                type="button"
                class="gallery-arrow prev"
                data-card-prev="${safe(product.id)}"
                aria-label="Previous image"
              >‹</button>

              <button
                type="button"
                class="gallery-arrow next"
                data-card-next="${safe(product.id)}"
                aria-label="Next image"
              >›</button>

              <span class="card-image-count">
                1/${images.length}
              </span>
            `
            : ""
        }

      </div>

      <h3>${safe(product.title)}</h3>

      <div class="product-meta">
        ${safe(product.brand)} · EU ${safe(product.size)} · ${safe(product.condition)}
      </div>

      <p class="price-row">
        <span class="price-now">${money(price)}</span>

        ${
          original > price
            ? `
              <span class="price-old">${money(original)}</span>
              <span class="discount">
                ${Math.round((1 - price / original) * 100)}% OFF
              </span>
            `
            : ""
        }
      </p>

      <span class="card-view">View pair ↗</span>
    </article>
  `;
}

/* =========================================================
   PAGINATION
========================================================= */

function updateLoadMore(total, shown) {
  const wrap = $("#loadMoreWrap");
  const button = $("#loadMoreBtn");
  const info = $("#loadMoreInfo");

  if (!wrap || !button) return;

  const remaining = Math.max(0, total - shown);

  wrap.hidden = remaining === 0;

  button.disabled = remaining === 0;

  if (info) {
    info.textContent = remaining
      ? `${remaining} more pair${remaining === 1 ? "" : "s"} available`
      : "All products loaded";
  }
}

function renderProducts() {
  const list = filteredProducts();

  const visible = list.slice(0, visibleCount);

  const container = $("#products");

  if (container) {
    container.innerHTML =
      visible.map(cardHTML).join("") ||
      "<p>No pairs match these filters. Try clearing some filters.</p>";
  }

  if ($("#count")) {
    $("#count").textContent = `${list.length} pairs found`;
  }

  updateLoadMore(list.length, visible.length);
}

function loadMoreProducts() {
  const list = filteredProducts();

  visibleCount = Math.min(
    visibleCount + 10,
    list.length
  );

  renderProducts();
}

function resetPagination() {
  visibleCount = isMobile() ? 10 : 15;
}

/* =========================================================
   MAIN DRAW
========================================================= */

function draw() {
  const sizes = [
    "24", "25", "26", "27", "27.5", "28", "28.5",
    "29", "30", "31", "32", "33", "34", "35",
    "36", "37", "38", "39", "40", "41", "42",
    "43", "44", "45"
  ];

  if ($("#sizes")) {
    $("#sizes").innerHTML = sizes.map(size => `
      <button
        class="${selectedSizes.has(size) ? "active" : ""}"
        data-size="${size}"
      >
        ${size}
      </button>
    `).join("");
  }

  renderProducts();

  if ($("#active")) {
    const active = [
      ...[...selectedSizes].map(size => "EU " + size),
      ...filters.brand,
      ...filters.category,
      ...filters.condition
    ];

    $("#active").innerHTML = active
      .map(value => `<span>${safe(value)}</span>`)
      .join(" · ");
  }

  buildFilters();

  drawCart();
}

/* =========================================================
   PRODUCT CARD IMAGE GALLERY
========================================================= */

const cardImageIndexes = new Map();

function changeCardImage(id, direction) {
  const product = getProduct(id);

  if (!product) return;

  const images = getImages(product);

  if (images.length < 2) return;

  let index = cardImageIndexes.get(id) || 0;

  index = (index + direction + images.length) % images.length;

  cardImageIndexes.set(id, index);

  const card = document.querySelector(
    `[data-product="${CSS.escape(id)}"]`
  );

  if (!card) return;

  const image = card.querySelector("[data-gallery]");

  if (image) {
    image.src = images[index];
    image.dataset.index = String(index);
  }

  const counter = card.querySelector(".card-image-count");

  if (counter) {
    counter.textContent = `${index + 1}/${images.length}`;
  }
}

/* =========================================================
   PRODUCT DETAIL
========================================================= */

function getProduct(id) {
  return products.find(product => product.id === id);
}

function setUrlProduct(id) {
  const url = new URL(location.href);

  url.searchParams.set("product", id);

  history.pushState(
    { product: id },
    "",
    url
  );
}

function clearUrlProduct() {
  const url = new URL(location.href);

  url.searchParams.delete("product");

  history.pushState({}, "", url);
}

function openProduct(id, push = true) {
  const product = getProduct(id);

  if (!product) return;

  currentDetailProduct = product;

  currentGalleryIndex = 0;

  if (push) setUrlProduct(id);

  $("#storeView")?.classList.add("hidden");

  $("#productView")?.classList.remove("hidden");

  const images = getImages(product);

  const original = Number(product.originalPrice);
  const price = Number(product.price);

  $("#detailContent").innerHTML = `
    <div class="detail-layout">

      <div class="detail-gallery">

        <div class="detail-image-stage">

          <img
            id="detailMain"
            class="detail-main-image"
            src="${safe(images[0] || photo(product))}"
            alt="${safe(product.title)}"
          >

          ${
            images.length > 1
              ? `
                <button
                  class="gallery-arrow prev"
                  data-detail-prev
                  aria-label="Previous image"
                >‹</button>

                <button
                  class="gallery-arrow next"
                  data-detail-next
                  aria-label="Next image"
                >›</button>
              `
              : ""
          }

        </div>

        <div class="detail-thumbs">
          ${images.map((src, index) => `
            <button
              data-photo="${index}"
              class="${index === 0 ? "active" : ""}"
              aria-label="View product photo ${index + 1}"
            >
              <img src="${safe(src)}" alt="">
            </button>
          `).join("")}
        </div>

      </div>

      <div class="detail-info">

        <p class="eyebrow">
          ${safe(product.brand)} · PRE-LOVED
        </p>

        <h1>${safe(product.title)}</h1>

        ${productBadges(product)}

        <p class="product-meta">
          EU Size ${safe(product.size)} · ${safe(product.condition)}
        </p>

        <p class="detail-price">
          <b>${money(price)}</b>

          ${
            original > price
              ? `<span class="price-old">${money(original)}</span>`
              : ""
          }
        </p>

        <p class="detail-description">
          ${safe(product.description || "A carefully selected pre-loved pair. Please review all photos and condition notes before ordering.")}
        </p>

        <p class="detail-note">
          One pair only. Availability is subject to confirmation.
          Delivery: ${money(deliveryFee)}.
        </p>

        <button
          class="dark-btn"
          id="detailAdd"
          data-add="${safe(product.id)}"
        >
          Add to bag — ${money(price)}
        </button>

        <button
          class="light-btn full-btn"
          id="detailWhatsApp"
        >
          Ask about this pair on WhatsApp
        </button>

      </div>

    </div>
  `;

  $("#detailContent").onclick = event => {
    const thumbnail = event.target.closest("[data-photo]");

    if (thumbnail) {
      setDetailImage(Number(thumbnail.dataset.photo));
    }

    if (event.target.closest("[data-detail-prev]")) {
      setDetailImage(currentGalleryIndex - 1);
    }

    if (event.target.closest("[data-detail-next]")) {
      setDetailImage(currentGalleryIndex + 1);
    }

    if (event.target.closest("[data-add]")) {
      addToCart(product.id);
    }

    if (event.target.closest("#detailWhatsApp")) {
      whatsappOrder([product.id]);
    }
  };

  setupDetailSwipe();
}

function setDetailImage(index) {
  if (!currentDetailProduct) return;

  const images = getImages(currentDetailProduct);

  if (!images.length) return;

  currentGalleryIndex =
    (index + images.length) % images.length;

  const main = $("#detailMain");

  if (main) {
    main.src = images[currentGalleryIndex];
  }

  document.querySelectorAll("[data-photo]").forEach(button => {
    button.classList.toggle(
      "active",
      Number(button.dataset.photo) === currentGalleryIndex
    );
  });
}

function setupDetailSwipe() {
  const stage = $(".detail-image-stage");

  if (!stage) return;

  let startX = 0;

  stage.addEventListener("touchstart", event => {
    startX = event.touches[0].clientX;
  }, { passive: true });

  stage.addEventListener("touchend", event => {
    const difference =
      event.changedTouches[0].clientX - startX;

    if (Math.abs(difference) < 45) return;

    setDetailImage(
      currentGalleryIndex + (difference < 0 ? 1 : -1)
    );
  }, { passive: true });
}

function showCollection() {
  $("#productView")?.classList.add("hidden");

  $("#storeView")?.classList.remove("hidden");
}

/* =========================================================
   CART
========================================================= */

function addToCart(id) {
  const product = getProduct(id);

  if (!product || product.status !== "available") {
    alert("This pair is no longer available.");
    return;
  }

  if (!cart.includes(id)) {
    cart.push(id);
  }

  drawCart();

  $("#cartPanel")?.classList.remove("hidden");
}

function cartProducts() {
  return cart.map(getProduct).filter(Boolean);
}

function drawCart() {
  const items = cartProducts();

  const subtotal = items.reduce(
    (total, product) => total + Number(product.price || 0),
    0
  );

  if ($("#bagCount")) {
    $("#bagCount").textContent = items.length;
  }

  if ($("#cartItems")) {
    $("#cartItems").innerHTML = items.map(product => `
      <article class="cart-row">

        <img
          src="${safe(photo(product))}"
          alt="${safe(product.title)}"
        >

        <div>
          <h3>${safe(product.title)}</h3>

          <p>
            EU ${safe(product.size)} · ${money(product.price)}
          </p>

          <button data-remove="${safe(product.id)}">
            Remove
          </button>
        </div>

      </article>
    `).join("") || "<p>Your bag is empty.</p>";
  }

  if ($("#subtotal")) {
    $("#subtotal").textContent = money(subtotal);
  }

  if ($("#deliveryCharge")) {
    $("#deliveryCharge").textContent =
      items.length ? money(deliveryFee) : money(0);
  }

  if ($("#total")) {
    $("#total").textContent =
      money(subtotal + (items.length ? deliveryFee : 0));
  }

  localStorage.setItem("soleCart", JSON.stringify(cart));
}

/* =========================================================
   WHATSAPP ORDERING
========================================================= */

function whatsappOrder(ids) {
  const items = ids.map(getProduct).filter(Boolean);

  if (!items.length) {
    alert("Your bag is empty.");
    return;
  }

  const subtotal = items.reduce(
    (total, product) => total + Number(product.price || 0),
    0
  );

  const lines = items.map(product => `
${product.title} — EU ${product.size} — ${money(product.price)}
${location.origin + location.pathname}?product=${encodeURIComponent(product.id)}
  `.trim());

  const message = `
Assalam-o-Alaikum! I would like to order:

${lines.join("\n\n")}

Subtotal: ${money(subtotal)}
Delivery: ${money(deliveryFee)}
Total: ${money(subtotal + deliveryFee)}
  `.trim();

  window.open(
    "https://wa.me/923001234567?text=" +
    encodeURIComponent(message),
    "_blank",
    "noopener"
  );
}

/* =========================================================
   WELCOME OVERLAY
========================================================= */

function setupWelcomeScreen() {
  const overlay = $("#welcomeOverlay");

  if (!overlay) return;

  const close = () => {
    overlay.classList.add("hidden");

    try {
      sessionStorage.setItem("soleWelcomeShown", "1");
    } catch {
      // Storage may be disabled.
    }
  };

  let alreadyShown = false;

  try {
    alreadyShown =
      sessionStorage.getItem("soleWelcomeShown") === "1";
  } catch {
    alreadyShown = false;
  }

  if (alreadyShown) {
    overlay.classList.add("hidden");
    return;
  }

  overlay.classList.remove("hidden");

  $("#welcomeClose")?.addEventListener("click", close);

  $("#welcomeContinue")?.addEventListener("click", close);

  // Automatically close after five seconds.
  window.setTimeout(close, 5000);
}

/* =========================================================
   EVENT LISTENERS
========================================================= */

// Search and sorting.
$("#search")?.addEventListener("input", () => {
  resetPagination();
  draw();
});

$("#sort")?.addEventListener("change", () => {
  resetPagination();
  draw();
});

// Size filters.
$("#sizes")?.addEventListener("click", event => {
  const button = event.target.closest("[data-size]");

  if (!button) return;

  const size = button.dataset.size;

  if (selectedSizes.has(size)) {
    selectedSizes.delete(size);
  } else {
    selectedSizes.add(size);
  }

  resetPagination();
  draw();
});

// Product card click and manual image arrows.
$("#products")?.addEventListener("click", event => {
  const previous = event.target.closest("[data-card-prev]");

  if (previous) {
    event.stopPropagation();

    changeCardImage(previous.dataset.cardPrev, -1);

    return;
  }

  const next = event.target.closest("[data-card-next]");

  if (next) {
    event.stopPropagation();

    changeCardImage(next.dataset.cardNext, 1);

    return;
  }

  const card = event.target.closest("[data-product]");

  if (card) {
    openProduct(card.dataset.product);
  }
});

// Manual swipe on product cards.
let cardTouchStart = null;

$("#products")?.addEventListener("touchstart", event => {
  const card = event.target.closest("[data-product]");

  if (!card) return;

  cardTouchStart = {
    id: card.dataset.product,
    x: event.touches[0].clientX,
    y: event.touches[0].clientY
  };
}, { passive: true });

$("#products")?.addEventListener("touchend", event => {
  if (!cardTouchStart) return;

  const dx = event.changedTouches[0].clientX - cardTouchStart.x;
  const dy = event.changedTouches[0].clientY - cardTouchStart.y;

  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
    changeCardImage(cardTouchStart.id, dx < 0 ? 1 : -1);
  }

  cardTouchStart = null;
}, { passive: true });

// Product detail navigation.
$("#backToShop")?.addEventListener("click", () => {
  clearUrlProduct();
  showCollection();
});

// Cart.
$("#bagBtn")?.addEventListener("click", () => {
  $("#cartPanel")?.classList.remove("hidden");
});

$("#cartClose")?.addEventListener("click", () => {
  $("#cartPanel")?.classList.add("hidden");
});

$("#cartItems")?.addEventListener("click", event => {
  const button = event.target.closest("[data-remove]");

  if (!button) return;

  cart = cart.filter(id => id !== button.dataset.remove);

  drawCart();
});

// Filters.
$("#filterBtn")?.addEventListener("click", () => {
  $("#filterPanel")?.classList.remove("hidden");
});

$("#filterClose")?.addEventListener("click", () => {
  $("#filterPanel")?.classList.add("hidden");
});

$("#apply")?.addEventListener("click", () => {
  for (const key of ["brand", "category", "condition"]) {
    filters[key] = new Set(
      [
        ...document.querySelectorAll(
          `[data-filter="${key}"]:checked`
        )
      ].map(input => input.value)
    );
  }

  filters.min = $("#min")?.value || "";
  filters.max = $("#max")?.value || "";

  $("#filterPanel")?.classList.add("hidden");

  resetPagination();
  draw();
});

$("#reset")?.addEventListener("click", () => {
  selectedSizes.clear();

  filters = {
    brand: new Set(),
    category: new Set(),
    condition: new Set(),
    min: "",
    max: ""
  };

  if ($("#min")) $("#min").value = "";
  if ($("#max")) $("#max").value = "";

  resetPagination();
  draw();
});

// Load more.
$("#loadMoreBtn")?.addEventListener("click", loadMoreProducts);

// WhatsApp.
$("#wa")?.addEventListener("click", () => {
  whatsappOrder(cart);
});

// Checkout.
$("#checkout")?.addEventListener("click", () => {
  if (!cart.length) {
    alert("Your bag is empty.");
    return;
  }

  $("#cartPanel")?.classList.add("hidden");
  $("#checkoutPanel")?.classList.remove("hidden");
});

$("#checkoutClose")?.addEventListener("click", () => {
  $("#checkoutPanel")?.classList.add("hidden");
});

/* =========================================================
   CHECKOUT SUBMISSION
========================================================= */

$("#checkoutForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!cart.length) {
    alert("Your bag is empty.");
    return;
  }

  if (!configured) {
    alert(
      "Connect Firebase before using website checkout. WhatsApp ordering is available."
    );
    return;
  }

  const form = event.currentTarget;

  const data = Object.fromEntries(new FormData(form));

  // COD remains unavailable even if a user manually
  // changes the disabled HTML option.
  if (String(data.paymentMethod).toUpperCase() === "COD") {
    alert("Cash on Delivery is coming soon. Please select another payment method.");
    return;
  }

  const submitButton = form.querySelector(
    'button[type="submit"], input[type="submit"]'
  );

  if (submitButton) submitButton.disabled = true;

  try {
    const placeOrder = httpsCallable(functions, "placeOrder");

    const result = await placeOrder({
      customer: {
        name: data.name,
        phone: data.phone,
        city: data.city,
        address: data.address
      },

      paymentMethod: data.paymentMethod,

      productIds: cart
    });

    alert(
      "Order request received. Order ID: " +
      result.data.orderId
    );

    cart = [];

    drawCart();

    form.reset();

    $("#checkoutPanel")?.classList.add("hidden");

  } catch (error) {
    console.error("Checkout error:", error);

    alert(
      error.message ||
      "Unable to place order. Please try WhatsApp."
    );

  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

/* =========================================================
   MENU
========================================================= */

const menuAction = () => {
  $(".story-section")?.scrollIntoView({
    behavior: "smooth"
  });
};

$("#menuBtn")?.addEventListener("click", menuAction);

$("#menuBtnDesktop")?.addEventListener("click", menuAction);

/* =========================================================
   BROWSER BACK / FORWARD
========================================================= */

window.addEventListener("popstate", async () => {
  const id = new URLSearchParams(location.search).get("product");

  if (id) {
    if (!getProduct(id) && configured) {
      try {
        const snapshot = await getDoc(doc(db, "products", id));

        if (snapshot.exists()) {
          products.push({
            id: snapshot.id,
            ...snapshot.data()
          });
        }
      } catch (error) {
        console.warn("Unable to load linked product.", error);
      }
    }

    openProduct(id, false);

  } else {
    showCollection();
  }
});

/* =========================================================
   RESPONSIVE PAGINATION
========================================================= */

let previousMobileState = isMobile();

window.addEventListener("resize", () => {
  const currentMobileState = isMobile();

  if (currentMobileState !== previousMobileState) {
    previousMobileState = currentMobileState;

    resetPagination();
    renderProducts();
  }
});

/* =========================================================
   INITIALIZE STORE
========================================================= */

async function initializeStore() {
  await loadStoreData();

  draw();

  setupWelcomeScreen();

  const initialId =
    new URLSearchParams(location.search).get("product");

  if (initialId) {
    if (!getProduct(initialId) && configured) {
      try {
        const snapshot = await getDoc(
          doc(db, "products", initialId)
        );

        if (snapshot.exists()) {
          products.push({
            id: snapshot.id,
            ...snapshot.data()
          });
        }
      } catch (error) {
        console.warn("Unable to load linked product.", error);
      }
    }

    openProduct(initialId, false);
  }
}

initializeStore();
