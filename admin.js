import { db, auth } from "./firebase-config.js";

import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const ADMIN_UID = "Y9dWnm02zkay2LFVtcPYgZcBGG63";

const $ = id => document.getElementById(id);

function showLogin() {
  $("login").classList.remove("hidden");
  $("dashboard").classList.add("hidden");
}

function showDashboard() {
  $("login").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  loadProducts();
}

// نمایش خطاهای احتمالی
window.addEventListener("error", event => {
  const message = $("loginMessage");
  if (message) {
    message.textContent = "خطای سایت: " + event.message;
  }
});

window.addEventListener("unhandledrejection", event => {
  const message = $("loginMessage");
  if (message) {
    message.textContent = "خطای ارتباط: " +
      (event.reason?.message || "خطای ناشناخته");
  }
});

// ورود مدیر
$("loginBtn").addEventListener("click", async () => {
  const button = $("loginBtn");
  const message = $("loginMessage");

  button.disabled = true;
  message.textContent = "در حال ورود...";

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    if (result.user.uid !== ADMIN_UID) {
      await signOut(auth);
      message.textContent = "این حساب اجازه مدیریت ندارد.";
      showLogin();
      return;
    }

    message.textContent = "ورود موفق بود.";
    showDashboard();

  } catch (error) {
    console.error(error);
    message.textContent =
      "ورود ناموفق بود: " + error.code;
    showLogin();

  } finally {
    button.disabled = false;
  }
});

// خروج
$("logout").addEventListener("click", async () => {
  try {
    await signOut(auth);
    showLogin();
    $("loginMessage").textContent = "از حساب خارج شدی.";
  } catch (error) {
    alert("خطا در خروج از حساب");
  }
});

// ثبت محصول
$("saveProduct").addEventListener("click", saveProduct);

async function saveProduct() {
  const name = $("name").value.trim();
  const description = $("description").value.trim();
  const price = Number($("price").value);
  const salePrice = Number($("discount").value || price);
  const stock = Number($("stock").value);
  const category = $("category").value;

  if (
    !name ||
    !Number.isSafeInteger(price) || price <= 0 ||
    !Number.isSafeInteger(salePrice) ||
    salePrice <= 0 || salePrice > price ||
    !Number.isSafeInteger(stock) || stock < 0
  ) {
    $("saveMessage").textContent =
      "اطلاعات محصول یا قیمت‌ها را بررسی کن.";
    return;
  }

  const button = $("saveProduct");
  button.disabled = true;
  $("saveMessage").textContent = "در حال ثبت محصول...";

  try {
    await addDoc(collection(db, "products"), {
      name,
      description,
      price,
      discount: price - salePrice,
      finalPrice: salePrice,
      stock,
      category,
      createdAt: serverTimestamp()
    });

    $("saveMessage").textContent = "محصول با موفقیت ثبت شد.";

    $("name").value = "";
    $("description").value = "";
    $("price").value = "";
    $("discount").value = "";
    $("stock").value = "";

    await loadProducts();

  } catch (error) {
    console.error(error);
    $("saveMessage").textContent =
      "ثبت ناموفق بود: " + error.code;

  } finally {
    button.disabled = false;
  }
}

// دریافت محصولات
async function loadProducts() {
  const list = $("productsList");
  list.textContent = "در حال بارگذاری...";

  try {
    const snapshot = await getDocs(collection(db, "products"));

    list.replaceChildren();

    $("productCount").textContent =
      snapshot.size.toLocaleString("fa-IR");

    if (snapshot.empty) {
      list.textContent = "هنوز محصولی ثبت نشده است.";
      return;
    }

    snapshot.forEach(item => {
      const product = item.data();

      const card = document.createElement("div");
      card.className = "product";

      const title = document.createElement("h3");
      title.textContent = product.name || "محصول ELORA";

      const details = document.createElement("p");
      details.textContent =
        Number(product.finalPrice ?? product.price)
          .toLocaleString("fa-IR") + " تومان";

      const stock = document.createElement("p");
      stock.textContent =
        "موجودی: " + Number(product.stock || 0)
          .toLocaleString("fa-IR");

      const remove = document.createElement("button");
      remove.className = "secondary";
      remove.textContent = "حذف محصول";

      remove.addEventListener("click", async () => {
        if (!confirm("این محصول حذف شود؟")) return;

        try {
          await deleteDoc(doc(db, "products", item.id));
          await loadProducts();
        } catch (error) {
          alert("حذف محصول ناموفق بود.");
          console.error(error);
        }
      });

      card.append(title, details, stock, remove);
      list.append(card);
    });

  } catch (error) {
    console.error(error);
    list.textContent =
      "خطا در دریافت محصولات: " + error.code;
  }
}

// در شروع، فرم ورود نمایش داده شود
showLogin();
$("loginMessage").textContent = "برای ورود، اطلاعات مدیر را وارد کن.";
