import { db } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const grid = document.getElementById("productGrid");
const searchInput = document.getElementById("search");
let allProducts = [];

function formatPrice(value) {
  return Number(value || 0).toLocaleString("fa-IR") + " تومان";
}

function renderProducts(query = "") {
  if (!grid) return;
  const normalized = query.trim().toLocaleLowerCase("fa");
  const filtered = allProducts.filter(product => {
    const name = String(product.name || "").toLocaleLowerCase("fa");
    const category = String(product.category || "").toLocaleLowerCase("fa");
    return name.includes(normalized) || category.includes(normalized);
  });

  grid.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty-message";
    empty.textContent = allProducts.length
      ? "محصولی با این مشخصات پیدا نشد."
      : "هنوز محصولی اضافه نشده است. به‌زودی با انتخاب‌های ELORA برمی‌گردیم.";
    grid.appendChild(empty);
    return;
  }

  filtered.forEach(product => {
    const card = document.createElement("article");
    if (product.imageData) {
      const image = document.createElement("img");
      image.src = product.imageData;
      image.alt = product.name || "محصول ELORA";
      image.loading = "lazy";
      card.appendChild(image);
    } else {
      const placeholder = document.createElement("div");
      placeholder.style.cssText = "height:240px;background:linear-gradient(145deg,#eeece4,#d9ddcf);display:grid;place-items:center;color:#92977d;font-size:42px";
      placeholder.textContent = "✧";
      card.appendChild(placeholder);
    }

    const title = document.createElement("h3");
    title.textContent = product.name || "محصول ELORA";
    const description = document.createElement("p");
    description.textContent = product.description || "";
    const price = document.createElement("p");
    price.className = "price";
    const finalPrice = product.finalPrice ?? product.price ?? 0;
    price.textContent = formatPrice(finalPrice);
    const installment = document.createElement("p");
    installment.className = "installment-price";
    installment.textContent = "هر قسط: " + formatPrice(Number(finalPrice) / 4);
    const installmentNote = document.createElement("span");
    installmentNote.className = "installment-note";
    installmentNote.textContent = "۴ قسط مساوی · بدون افزایش قیمت";
    card.append(title, description, price, installment, installmentNote);
    grid.appendChild(card);
  });
}

async function loadProducts() {
  if (!grid) return;
  try {
    const snapshot = await getDocs(collection(db, "products"));
    allProducts = snapshot.docs.map(item => item.data());
    renderProducts(searchInput?.value || "");
  } catch (error) {
    console.error("Product loading error:", error);
    grid.replaceChildren();
    const message = document.createElement("div");
    message.className = "empty-message";
    message.textContent = "بارگذاری محصولات با مشکل روبه‌رو شد. لطفاً کمی بعد دوباره تلاش کن.";
    grid.appendChild(message);
  }
}

searchInput?.addEventListener("input", () => renderProducts(searchInput.value));
loadProducts();