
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
  onAuthStateChanged,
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

$("loginBtn").addEventListener("click", async () => {
  $("loginMessage").textContent = "در حال ورود...";

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    if (result.user.uid !== ADMIN_UID) {
      await signOut(auth);
      $("loginMessage").textContent = "این حساب اجازه مدیریت ندارد.";
      showLogin();
      return;
    }

    $("loginMessage").textContent = "ورود موفق بود.";
    showDashboard();

  } catch (error) {
    console.error(error);
    $("loginMessage").textContent = "ایمیل یا رمز عبور اشتباه است.";
    showLogin();
  }
});

onAuthStateChanged(auth, user => {
  if (user && user.uid === ADMIN_UID) {
    showDashboard();
  } else {
    showLogin();
  }
});

$("logout").addEventListener("click", async () => {
  await signOut(auth);
  showLogin();
});

$("saveProduct").addEventListener("click", saveProduct);

async function saveProduct() {
  const name = $("name").value.trim();
  const description = $("description").value.trim();
  const price = Number($("price").value);
  const discount = Number($("discount").value || 0);
  const stock = Number($("stock").value);
  const category = $("category").value;

  if (
    !name ||
    !Number.isSafeInteger(price) || price <= 0 ||
    !Number.isSafeInteger(stock) || stock < 0 ||
    !Number.isSafeInteger(discount) || discount < 0 ||
    discount >= price && discount !== 0
  ) {
    $("saveMessage").textContent = "اطلاعات محصول را بررسی کن.";
    return;
  }

  $("saveProduct").disabled = true;
  $("saveMessage").textContent = "در حال ثبت محصول...";

  try {
    await addDoc(collection(db, "products"), {
      name,
      description,
      price,
      discount,
      finalPrice: price - discount,
      stock,
      category,
      createdAt: serverTimestamp()
    });

    $("saveMessage").textContent = "محصول ثبت شد.";
    $("name").value = "";
    $("description").value = "";
    $("price").value = "";
    $("discount").value = "";
    $("stock").value = "";

    await loadProducts();
  } catch (error) {
    console.error(error);
    $("saveMessage").textContent = "ثبت محصول ناموفق بود.";
  } finally {
    $("saveProduct").disabled = false;
  }
}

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
        Number(product.finalPrice ?? product.price).toLocaleString("fa-IR") +
        " تومان";

      const remove = document.createElement("button");
      remove.className = "secondary";
      remove.textContent = "حذف محصول";

      remove.addEventListener("click", async () => {
        if (!confirm("محصول حذف شود؟")) return;

        try {
          await deleteDoc(doc(db, "products", item.id));
          await loadProducts();
        } catch (error) {
          alert("حذف محصول ناموفق بود.");
        }
      });

      card.append(title, details, remove);
      list.append(card);
    });
  } catch (error) {
    console.error(error);
    list.textContent = "خطا در دریافت محصولات.";
  }
}
