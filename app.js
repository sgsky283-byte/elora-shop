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

const emailInput = document.getElementById("admin-email");
const passwordInput = document.getElementById("admin-password");
const loginButton = document.getElementById("admin-submit");
const message = document.getElementById("admin-message");

const ADMIN_UID = "Y9dWnm02zkay2LFVtcPYgZcBGG63";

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

  section.innerHTML = `
    <h2>پنل مدیریت ELORA</h2>
    <input id="product-name" placeholder="نام محصول">
    <input id="product-price" type="number" placeholder="قیمت به تومان">
    <button id="save-product">ثبت محصول</button>
    <button id="admin-logout">خروج از پنل</button>
    <p id="product-message"></p>
  `;

  document.getElementById("save-product").addEventListener("click", saveProduct);
  document.getElementById("admin-logout").addEventListener("click", () => signOut(auth));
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

    snapshot.forEach((doc) => {
      const product = doc.data();
      const card = document.createElement("article");
      const title = document.createElement("h3");
      const price = document.createElement("p");

      title.textContent = product.name || "محصول ELORA";
      price.textContent =
        Number(product.price || 0).toLocaleString("fa-IR") + " تومان";

      card.append(title, price);
      container.append(card);
    });
  } catch (error) {
    console.error(error);
  }
}

onAuthStateChanged(auth, (user) => {
  if (user && user.uid === ADMIN_UID) {
    showAdminPanel();
  }
});

loadProducts();
