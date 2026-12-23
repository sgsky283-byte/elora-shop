
import { db, auth } from "./firebase-config.js";

import {
  collection,
  getDocs,
  addDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const ADMIN_UID = "Y9dWnm02zkay2LFVtcPYgZcBGG63";

const emailInput = document.getElementById("admin-email");
const passwordInput = document.getElementById("admin-password");
const loginButton = document.getElementById("admin-submit");
const message = document.getElementById("admin-message");

if (loginButton) {
  loginButton.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    message.textContent = "در حال بررسی...";

    try {
      const result = await signInWithEmailAndPassword(auth, email, password);

      if (result.user.uid !== ADMIN_UID) {
        await signOut(auth);
        message.textContent = "این حساب اجازه مدیریت ندارد.";
        return;
      }

      message.textContent = "ورود مدیر موفق بود.";
      showAdminPanel();

    } catch (error) {
      message.textContent = "ورود ناموفق بود. اطلاعات را بررسی کن.";
    }
  });
}

function showAdminPanel() {
  const section = document.getElementById("admin-login");
  if (!section) return;

  section.innerHTML = `
    <h2>پنل مدیریت ELORA</h2>
    <input id="product-name" placeholder="نام محصول">
    <input id="product-price" type="number" placeholder="قیمت به تومان">
    <button id="save-product">ثبت محصول</button>
    <button id="admin-logout">خروج از پنل</button>
    <p id="product-message"></p>
  `;

  document.getElementById("save-product")
    .addEventListener("click", saveProduct);

  document.getElementById("admin-logout")
    .addEventListener("click", () => signOut(auth));
}

async function saveProduct() {
  const name = document.getElementById("product-name").value.trim();
  const price = Number(document.getElementById("product-price").value);
  const result = document.getElementById("product-message");

  if (!name || !Number.isSafeInteger(price) || price <= 0) {
    result.textContent = "نام و قیمت معتبر وارد کن.";
    return;
  }

  try {
    await addDoc(collection(db, "products"), {
      name,
      price,
      finalPrice: price,
      createdAt: Date.now()
    });

    result.textContent = "محصول با موفقیت ثبت شد.";
    loadProducts();

  } catch (error) {
    result.textContent = "ثبت محصول انجام نشد.";
  }
}

async function loadProducts() {
  const container = document.querySelector(".empty");
  if (!container) return;

  try {
    const snapshot = await getDocs(collection(db, "products"));

    container.replaceChildren();

    if (snapshot.empty) {
      container.textContent = "به‌زودی محصولات ELORA اضافه می‌شوند.";
      return;
    }

    snapshot.forEach((productDoc) => {
      const product = productDoc.data();

      const card = document.createElement("article");
      card.style.cssText = `
        background:#fff;
        border-radius:14px;
        padding:12px;
        margin:12px 0;
        overflow:hidden;
      `;

      if (product.imageData) {
        const image = document.createElement("img");
        image.src = product.imageData;
        image.alt = product.name || "محصول ELORA";
        image.loading = "lazy";
        image.style.cssText = `
          width:100%;
          max-height:260px;
          object-fit:contain;
          border-radius:10px;
        `;
        card.appendChild(image);
      }

      const title = document.createElement("h3");
      title.textContent = product.name || "محصول ELORA";

      const price = document.createElement("p");
      const finalPrice = product.finalPrice ?? product.price ?? 0;

      price.textContent =
        Number(finalPrice).toLocaleString("fa-IR") + " تومان";

      const description = document.createElement("p");
      description.textContent = product.description || "";

      card.append(title, price, description);
      container.appendChild(card);
    });

  } catch (error) {
    console.error("Product loading error:", error);
  }
}

onAuthStateChanged(auth, (user) => {
  if (user && user.uid === ADMIN_UID) {
    showAdminPanel();
  }
});

loadProducts();
