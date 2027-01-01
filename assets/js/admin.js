
/*
 * SOLE ARCHIVE — ADMIN DASHBOARD
 * Updated version
 *
 * Supports:
 * - Firebase email/password authentication
 * - Product CRUD
 * - Maximum 3 product images
 * - Deep Cleaned / Sanitized fields
 * - Orders management
 * - Delivery fee settings
 * - Website theme customization
 * - Homepage banner upload
 * - Brand ticker logos
 * - Announcement ticker
 * - Customer reviews
 */

import {
    auth,
    db,
    storage,
    configured
  } from "./firebase.js";
  
  import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
  } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
  
  import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    orderBy,
    serverTimestamp,
    getDoc,
    setDoc
  } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";
  
  import {
    ref,
    uploadBytes,
    getDownloadURL
  } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-storage.js";
  
  
  /* =========================================================
     HELPERS
  ========================================================= */
  
  const $ = selector => document.querySelector(selector);
  
  const money = n =>
    "Rs " + Number(n || 0).toLocaleString("en-PK");
  
  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  
  const DEFAULT_THEME = {
    background: "#f6f4ef",
    text: "#25251f",
    accent: "#c9b99d",
    cardBackground: "#ffffff",
    headerBackground: "#f6f4ef",
    tickerBackground: "#24241f",
    tickerText: "#ffffff",
    storyBackground: "#eae6de"
  };
  
  const DEFAULT_BRANDS = [
    "Adidas",
    "Nike",
    "Puma",
    "HOKA",
    "New Balance",
    "Reebok",
    "Skechers",
    "ASICS"
  ];
  
  let products = [];
  let currentSettings = {};
  
  
  /* =========================================================
     AUTHENTICATION
  ========================================================= */
  
  onAuthStateChanged(auth, async user => {
  
    $("#login").classList.toggle("hidden", !!user);
    $("#dashboard").classList.toggle("hidden", !user);
  
    if (user) {
      await loadAll();
    }
  
  });
  
  
  $("#loginBtn").onclick = async () => {
  
    const button = $("#loginBtn");
    const message = $("#loginMsg");
  
    try {
  
      if (!configured) {
        throw new Error("Please configure Firebase first.");
      }
  
      button.disabled = true;
      message.textContent = "Signing in...";
  
      await signInWithEmailAndPassword(
        auth,
        $("#email").value.trim(),
        $("#password").value
      );
  
      message.textContent = "";
  
    } catch (error) {
  
      message.textContent = error.message;
  
    } finally {
  
      button.disabled = false;
  
    }
  
  };
  
  
  $("#logout").onclick = async () => {
  
    try {
      await signOut(auth);
    } catch (error) {
      alert(error.message);
    }
  
  };
  
  
  /* =========================================================
     LOAD DASHBOARD
  ========================================================= */
  
  async function loadAll() {
  
    const results = await Promise.allSettled([
      loadProducts(),
      loadOrders(),
      loadSettings(),
      loadReviews()
    ]);
  
    results.forEach((result, index) => {
  
      if (result.status === "rejected") {
        console.error("Dashboard section failed:", index, result.reason);
      }
  
    });
  
  }
  
  
  /* =========================================================
     FIREBASE IMAGE UPLOAD
  ========================================================= */
  
  async function uploadImage(file, folder) {
  
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("Please select a valid image.");
    }
  
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  
    const filename =
      Date.now() + "-" +
      Math.random().toString(36).slice(2) + "-" +
      safeName;
  
    const imageRef = ref(
      storage,
      `${folder}/${filename}`
    );
  
    await uploadBytes(imageRef, file);
  
    return await getDownloadURL(imageRef);
  
  }
  
  
  /* =========================================================
     PRODUCTS
  ========================================================= */
  
  async function loadProducts() {
  
    const snapshot = await getDocs(
      query(
        collection(db, "products"),
        orderBy("createdAt", "desc")
      )
    );
  
    products = snapshot.docs.map(document => ({
      id: document.id,
      ...document.data()
    }));
  
    renderProducts();
  
  }
  
  
  function renderProducts() {
  
    $("#list").innerHTML = products.map(product => {
  
      const image =
        product.imageUrls?.[0] ||
        product.imageUrl ||
        "https://placehold.co/120";
  
      return `
        <article>
  
          <img
            src="${esc(image)}"
            alt="${esc(product.title)}"
          >
  
          <div>
  
            <h3>${esc(product.title)}</h3>
  
            <p>
              ${esc(product.brand)}
              · EU ${esc(product.size)}
              · ${esc(product.status)}
  
              <br>
  
              ${money(product.price)}
  
              ${
                Number(product.originalPrice) > Number(product.price)
                  ? `(was ${money(product.originalPrice)})`
                  : ""
              }
  
              <br>
  
              ${product.deepCleaned === true ? "Deep Cleaned · " : ""}
              ${product.sanitized === true ? "Sanitized" : ""}
  
              <br>
  
              ${(product.imageUrls || []).length || (product.imageUrl ? 1 : 0)}
              image(s)
            </p>
  
          </div>
  
          <div class="item-actions">
  
            <button data-edit="${esc(product.id)}">
              Edit
            </button>
  
            <button data-delete="${esc(product.id)}">
              Delete
            </button>
  
          </div>
  
        </article>
      `;
  
    }).join("") || "<p>No listings yet. Add your first pair.</p>";
  
  }
  
  
  /* =========================================================
     PRODUCT FORM
  ========================================================= */
  
  $("#add").onclick = () => {
  
    const form = $("#productForm");
  
    form.reset();
  
    form.classList.remove("hidden");
  
    form.elements.id.value = "";
  
    $("#formTitle").textContent = "Add a pair";
  
    $("#formMsg").textContent = "";
  
    $("#photoCount").textContent = "Maximum 3 images.";
  
    $("#productImagePreview").innerHTML = "";
  
    form.scrollIntoView({ behavior: "smooth" });
  
  };
  
  
  $("#cancel").onclick = () => {
  
    $("#productForm").classList.add("hidden");
  
  };
  
  
  function previewProductImages(urls = [], files = []) {
  
    const preview = $("#productImagePreview");
  
    const allImages = [
      ...urls,
      ...files.map(file => URL.createObjectURL(file))
    ].slice(0, 3);
  
    preview.innerHTML = allImages.map(url => `
      <img src="${esc(url)}" alt="Product image preview">
    `).join("");
  
    $("#photoCount").textContent =
      `${allImages.length} of 3 images selected.`;
  
  }
  
  
  $("#photos").addEventListener("change", () => {
  
    const files = [...$("#photos").files];
  
    const urls = String(
      $("#productForm").elements.imageUrls.value || ""
    )
      .split("\n")
      .map(url => url.trim())
      .filter(Boolean);
  
    if (files.length + urls.length > 3) {
  
      $("#photos").value = "";
  
      $("#photoCount").textContent =
        "Maximum 3 images allowed. Please reduce your selection.";
  
      return;
  
    }
  
    if (files.some(file => !file.type.startsWith("image/"))) {
  
      $("#photos").value = "";
  
      $("#photoCount").textContent = "Please select image files only.";
  
      return;
  
    }
  
    previewProductImages(urls, files);
  
  });
  
  
  $("#productForm").elements.imageUrls.addEventListener("input", () => {
  
    const urls = String(
      $("#productForm").elements.imageUrls.value || ""
    )
      .split("\n")
      .map(url => url.trim())
      .filter(Boolean);
  
    const files = [...$("#photos").files];
  
    if (urls.length + files.length > 3) {
  
      $("#photoCount").textContent =
        "Maximum 3 images allowed.";
  
      return;
  
    }
  
    previewProductImages(urls, files);
  
  });
  
  
  /* EDIT PRODUCT */
  
  $("#list").onclick = async event => {
  
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");
  
    if (editButton) {
  
      const product = products.find(
        item => item.id === editButton.dataset.edit
      );
  
      if (!product) return;
  
      const form = $("#productForm");
  
      form.reset();
  
      form.classList.remove("hidden");
  
      form.elements.id.value = product.id;
  
      const fields = [
        "title",
        "brand",
        "category",
        "size",
        "condition",
        "originalPrice",
        "price",
        "status",
        "description"
      ];
  
      fields.forEach(key => {
  
        if (form.elements[key]) {
          form.elements[key].value = product[key] ?? "";
        }
  
      });
  
      form.elements.deepCleaned.checked =
        product.deepCleaned === true;
  
      form.elements.sanitized.checked =
        product.sanitized === true;
  
      const existingImages =
        product.imageUrls?.filter(Boolean) ||
        (product.imageUrl ? [product.imageUrl] : []);
  
      form.elements.imageUrls.value =
        existingImages.slice(0, 3).join("\n");
  
      $("#photos").value = "";
  
      previewProductImages(existingImages);
  
      $("#formTitle").textContent = "Edit pair";
  
      $("#formMsg").textContent = "";
  
      form.scrollIntoView({ behavior: "smooth" });
  
    }
  
  
    if (deleteButton) {
  
      if (!confirm("Delete this product listing?")) return;
  
      try {
  
        await deleteDoc(
          doc(db, "products", deleteButton.dataset.delete)
        );
  
        await loadProducts();
  
      } catch (error) {
  
        alert(error.message);
  
      }
  
    }
  
  };
  
  
  /* SAVE PRODUCT */
  
  $("#productForm").onsubmit = async event => {
  
    event.preventDefault();
  
    const form = event.target;
    const button = form.querySelector('[type="submit"]');
  
    const data = Object.fromEntries(
      new FormData(form)
    );
  
    let urls = String(data.imageUrls || "")
      .split("\n")
      .map(url => url.trim())
      .filter(Boolean);
  
    const files = [...$("#photos").files];
  
    try {
  
      button.disabled = true;
      button.textContent = "Saving...";
  
      if (urls.length + files.length > 3) {
        throw new Error("Maximum 3 product images are allowed.");
      }
  
      if (files.some(file => !file.type.startsWith("image/"))) {
        throw new Error("Only image files are allowed.");
      }
  
      if (urls.some(url => !/^https?:\/\//i.test(url))) {
        throw new Error("Please enter valid HTTP or HTTPS image URLs.");
      }
  
      for (const file of files) {
  
        const uploadedUrl = await uploadImage(
          file,
          "products"
        );
  
        urls.push(uploadedUrl);
  
      }
  
      if (!urls.length) {
        throw new Error(
          "Upload at least one product image or add an image URL."
        );
      }
  
      const originalPrice = Number(data.originalPrice);
      const price = Number(data.price);
  
      if (
        !Number.isFinite(originalPrice) ||
        !Number.isFinite(price) ||
        originalPrice < 0 ||
        price < 0
      ) {
        throw new Error("Please enter valid product prices.");
      }
  
      if (price > originalPrice) {
        throw new Error(
          "Sale price should not exceed original price. " +
          "Set both prices equal if there is no discount."
        );
      }
  
      const payload = {
  
        title: String(data.title || "").trim(),
  
        brand: String(data.brand || "").trim(),
  
        category: data.category,
  
        size: String(data.size || "").trim(),
  
        condition: data.condition,
  
        originalPrice,
  
        price,
  
        status: data.status,
  
        description: String(data.description || "").trim(),
  
        imageUrls: urls.slice(0, 3),
  
        imageUrl: urls[0],
  
        deepCleaned: form.elements.deepCleaned.checked,
  
        sanitized: form.elements.sanitized.checked,
  
        updatedAt: serverTimestamp()
  
      };
  
      if (!payload.title || !payload.brand) {
        throw new Error("Product title and brand are required.");
      }
  
      if (data.id) {
  
        await updateDoc(
          doc(db, "products", data.id),
          payload
        );
  
      } else {
  
        await addDoc(
          collection(db, "products"),
          {
            ...payload,
            createdAt: serverTimestamp()
          }
        );
  
      }
  
      $("#formMsg").textContent = "Product saved successfully.";
  
      form.classList.add("hidden");
  
      await loadProducts();
  
    } catch (error) {
  
      $("#formMsg").textContent = error.message;
  
    } finally {
  
      button.disabled = false;
      button.textContent = "Save product";
  
    }
  
  };
  
  
  /* =========================================================
     STORE SETTINGS
  ========================================================= */
  
  async function loadSettings() {
  
    const snapshot = await getDoc(
      doc(db, "storeSettings", "general")
    );
  
    currentSettings = snapshot.exists()
      ? snapshot.data()
      : {};
  
    $("#settingsForm").elements.deliveryFee.value =
      currentSettings.deliveryFee ?? 250;
  
    loadAppearanceForm(currentSettings);
  
  }
  
  
  $("#settingsForm").onsubmit = async event => {
  
    event.preventDefault();
  
    const button = event.target.querySelector('[type="submit"]');
  
    try {
  
      button.disabled = true;
  
      await setDoc(
        doc(db, "storeSettings", "general"),
        {
          deliveryFee: Number(
            event.target.elements.deliveryFee.value
          ),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
  
      $("#settingsMsg").textContent =
        "Delivery charge saved successfully.";
  
    } catch (error) {
  
      $("#settingsMsg").textContent = error.message;
  
    } finally {
  
      button.disabled = false;
  
    }
  
  };
  
  
  /* =========================================================
     WEBSITE APPEARANCE — BRAND EDITOR
  ========================================================= */
  
  function addBrandRow(name = "", logo = "") {
  
    const row = document.createElement("div");
  
    row.className = "brand-editor-row";
  
    row.innerHTML = `
  
      <label>
        Brand name
  
        <input
          type="text"
          name="brandName"
          placeholder="Adidas"
          value="${esc(name)}"
        >
      </label>
  
      <label>
        Logo URL
  
        <input
          type="url"
          name="brandLogo"
          placeholder="https://example.com/logo.png"
          value="${esc(logo)}"
        >
      </label>
  
      <button
        type="button"
        class="light-btn remove-brand"
      >
        Remove brand
      </button>
  
    `;
  
    $("#brandEditor").appendChild(row);
  
  }
  
  
  $("#addBrand").onclick = () => {
  
    addBrandRow();
  
  };
  
  
  $("#brandEditor").addEventListener("click", event => {
  
    const button = event.target.closest(".remove-brand");
  
    if (button) {
      button.closest(".brand-editor-row").remove();
    }
  
  });
  
  
  function readBrands() {
  
    return [...document.querySelectorAll(".brand-editor-row")]
      .map(row => ({
  
        name: row.querySelector('[name="brandName"]').value.trim(),
  
        logoUrl: row.querySelector('[name="brandLogo"]').value.trim()
  
      }))
      .filter(brand => brand.name);
  
  }
  
  
  /* =========================================================
     LOAD APPEARANCE FORM
  ========================================================= */
  
  function loadAppearanceForm(settings = {}) {
  
    const form = $("#appearanceForm");
  
    const appearance =
      settings.appearance ||
      settings.websiteAppearance ||
      {};
  
    const theme =
      appearance.theme ||
      appearance.colors ||
      appearance;
  
    Object.entries(DEFAULT_THEME).forEach(([key, defaultValue]) => {
  
      const input = form.elements[key];
  
      if (input) {
        input.value = theme[key] || defaultValue;
      }
  
    });
  
  
    const bannerUrl =
      appearance.bannerUrl ||
      appearance.heroImage ||
      appearance.banner ||
      "";
  
    form.elements.bannerUrl.value = bannerUrl;
  
    renderBannerPreview(bannerUrl);
  
  
    const brands =
      settings.brands ||
      appearance.brands ||
      DEFAULT_BRANDS.map(name => ({
        name,
        logoUrl: ""
      }));
  
    $("#brandEditor").innerHTML = "";
  
    brands.forEach(brand => {
  
      if (typeof brand === "string") {
        addBrandRow(brand, "");
      } else {
        addBrandRow(
          brand.name || brand.title || "",
          brand.logoUrl || brand.imageUrl || brand.logo || ""
        );
      }
  
    });
  
  
    form.elements.announcement.value =
      settings.announcement ||
      settings.announcementText ||
      appearance.announcement ||
      appearance.announcementText ||
      "";
  
    form.elements.announcementEnabled.checked =
      settings.announcementEnabled ??
      settings.showAnnouncement ??
      appearance.announcementEnabled ??
      appearance.showAnnouncement ??
      true;
  
  }
  
  
  /* =========================================================
     BANNER PREVIEW
  ========================================================= */
  
  function renderBannerPreview(url) {
  
    const preview = $("#bannerPreview");
  
    if (!url) {
  
      preview.innerHTML = "";
  
      return;
  
    }
  
    preview.innerHTML = `
      <img
        src="${esc(url)}"
        alt="Homepage banner preview"
      >
    `;
  
  }
  
  
  $("#bannerFile").addEventListener("change", event => {
  
    const file = event.target.files[0];
  
    if (!file) return;
  
    if (!file.type.startsWith("image/")) {
  
      event.target.value = "";
  
      $("#appearanceMsg").textContent =
        "Please select a valid banner image.";
  
      return;
  
    }
  
    const previewUrl = URL.createObjectURL(file);
  
    renderBannerPreview(previewUrl);
  
  });
  
  
  $("#appearanceForm").elements.bannerUrl.addEventListener("input", event => {
  
    if (!$("#bannerFile").files.length) {
      renderBannerPreview(event.target.value.trim());
    }
  
  });
  
  
  /* =========================================================
     SAVE WEBSITE APPEARANCE
  ========================================================= */
  
  $("#appearanceForm").onsubmit = async event => {
  
    event.preventDefault();
  
    const form = event.target;
  
    const button = form.querySelector('[type="submit"]');
  
    try {
  
      button.disabled = true;
      button.textContent = "Saving...";
  
      const theme = {};
  
      Object.keys(DEFAULT_THEME).forEach(key => {
  
        theme[key] = form.elements[key].value;
  
      });
  
  
      let bannerUrl = form.elements.bannerUrl.value.trim();
  
      const bannerFile = $("#bannerFile").files[0];
  
      if (bannerFile) {
  
        bannerUrl = await uploadImage(
          bannerFile,
          "website"
        );
  
      }
  
      if (
        bannerUrl &&
        !/^https?:\/\//i.test(bannerUrl)
      ) {
        throw new Error("Please enter a valid banner image URL.");
      }
  
  
      const brands = readBrands();
  
      const announcement =
        form.elements.announcement.value.trim();
  
      const announcementEnabled =
        form.elements.announcementEnabled.checked;
  
  
      const appearance = {
  
        ...theme,
  
        theme,
  
        bannerUrl,
  
        brands,
  
        announcement,
  
        announcementEnabled
  
      };
  
  
      await setDoc(
        doc(db, "storeSettings", "general"),
        {
  
          appearance,
  
          brands,
  
          announcement,
  
          announcementEnabled,
  
          updatedAt: serverTimestamp()
  
        },
        { merge: true }
      );
  
  
      currentSettings = {
        ...currentSettings,
        appearance,
        brands,
        announcement,
        announcementEnabled
      };
  
      $("#bannerFile").value = "";
  
      $("#appearanceMsg").textContent =
        "Website appearance saved successfully.";
  
      renderBannerPreview(bannerUrl);
  
    } catch (error) {
  
      $("#appearanceMsg").textContent = error.message;
  
    } finally {
  
      button.disabled = false;
      button.textContent = "Save website appearance";
  
    }
  
  };
  
  
  /* =========================================================
     RESET APPEARANCE FORM
  ========================================================= */
  
  $("#resetAppearance").onclick = () => {
  
    if (!confirm(
      "Reset the appearance form to its default values? " +
      "You still need to save the form to apply changes."
    )) return;
  
    const form = $("#appearanceForm");
  
    Object.entries(DEFAULT_THEME).forEach(([key, value]) => {
  
      form.elements[key].value = value;
  
    });
  
    form.elements.bannerUrl.value = "";
  
    $("#bannerFile").value = "";
  
    renderBannerPreview("");
  
    $("#brandEditor").innerHTML = "";
  
    DEFAULT_BRANDS.forEach(name => {
      addBrandRow(name, "");
    });
  
    form.elements.announcement.value = "";
  
    form.elements.announcementEnabled.checked = true;
  
    $("#appearanceMsg").textContent =
      "Default values restored. Click Save to apply them.";
  
  };
  
  
  /* =========================================================
     ORDERS
  ========================================================= */
  
  async function loadOrders() {
  
    const snapshot = await getDocs(
      query(
        collection(db, "orders"),
        orderBy("createdAt", "desc")
      )
    );
  
    $("#orders").innerHTML = snapshot.docs.map(document => {
  
      const order = document.data();
  
      return `
  
        <article>
  
          <div>
  
            <h3>Order ${esc(document.id.slice(0, 8))}</h3>
  
            <p>
  
              ${esc(order.customer?.name)}
              · ${esc(order.customer?.phone)}
              · ${esc(order.customer?.city)}
  
              <br>
  
              ${(order.items || []).map(item =>
                `${esc(item.title)} (EU ${esc(item.size)})`
              ).join(", ")}
  
              <br>
  
              Subtotal ${money(order.subtotal)}
              + Delivery ${money(order.deliveryFee)}
              = <b>${money(order.total)}</b>
  
              <br>
  
              ${esc(order.paymentMethod)}
              · ${esc(order.status)}
  
            </p>
  
          </div>
  
          <div class="item-actions">
  
            <button
              data-order-status="${esc(document.id)}"
              data-status="confirmed"
            >
              Confirm
            </button>
  
            <button
              data-order-status="${esc(document.id)}"
              data-status="cancelled"
            >
              Cancel
            </button>
  
          </div>
  
        </article>
  
      `;
  
    }).join("") || "<p>No orders yet.</p>";
  
  }
  
  
  $("#orders").onclick = async event => {
  
    const button = event.target.closest("[data-order-status]");
  
    if (!button) return;
  
    try {
  
      await updateDoc(
        doc(db, "orders", button.dataset.orderStatus),
        {
          status: button.dataset.status,
          updatedAt: serverTimestamp()
        }
      );
  
      await loadOrders();
  
    } catch (error) {
  
      alert(error.message);
  
    }
  
  };
  
  
  /* =========================================================
     REVIEWS
  ========================================================= */
  
  async function loadReviews() {
  
    const snapshot = await getDocs(
      collection(db, "reviews")
    );
  
    $("#reviews").innerHTML = snapshot.docs.map(document => {
  
      const review = document.data();
  
      return `
  
        <article>
  
          <div>
  
            <h3>
              ${esc(review.name)}
              · ${esc(review.rating)}★
            </h3>
  
            <p>
              ${esc(review.city)}
              · ${esc(review.product)}
              <br>
              ${esc(review.text)}
            </p>
  
          </div>
  
          <div class="item-actions">
  
            <button data-review-delete="${esc(document.id)}">
              Delete
            </button>
  
          </div>
  
        </article>
  
      `;
  
    }).join("") || "<p>No reviews added.</p>";
  
  }
  
  
  $("#reviewForm").onsubmit = async event => {
  
    event.preventDefault();
  
    const form = event.target;
    const button = form.querySelector('[type="submit"]');
  
    const data = Object.fromEntries(
      new FormData(form)
    );
  
    try {
  
      button.disabled = true;
  
      await addDoc(
        collection(db, "reviews"),
        {
          ...data,
          rating: Number(data.rating),
          createdAt: serverTimestamp()
        }
      );
  
      form.reset();
  
      await loadReviews();
  
    } catch (error) {
  
      alert(error.message);
  
    } finally {
  
      button.disabled = false;
  
    }
  
  };
  
  
  $("#reviews").onclick = async event => {
  
    const button = event.target.closest("[data-review-delete]");
  
    if (!button) return;
  
    if (!confirm("Delete this review?")) return;
  
    try {
  
      await deleteDoc(
        doc(db, "reviews", button.dataset.reviewDelete)
      );
  
      await loadReviews();
  
    } catch (error) {
  
      alert(error.message);
  
    }
  
  };
  
  
  /* =========================================================
     ADMIN TAB NAVIGATION
  ========================================================= */
  
  const tabNames = [
    "products",
    "orders",
    "settings",
    "appearance",
    "reviews"
  ];
  
  
  document.querySelectorAll("[data-tab]").forEach(button => {
  
    button.onclick = () => {
  
      const selected = button.dataset.tab;
  
      document.querySelectorAll("[data-tab]").forEach(tab => {
  
        tab.classList.toggle(
          "active",
          tab === button
        );
  
      });
  
      tabNames.forEach(name => {
  
        const section = $("#" + name + "Tab");
  
        if (section) {
          section.classList.toggle(
            "hidden",
            name !== selected
          );
        }
  
      });
  
    };
  
  });
  