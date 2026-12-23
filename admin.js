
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
  $("login").style.display = "block";
  $("dashboard").style.display = "none";
}

function showDashboard() {
  $("login").style.display = "none";
  $("dashboard").style.display = "block";
}

// فشرده‌سازی عکس برای ذخیره رایگان در Firestore
async function compressImage(file) {
  if (!file) return "";

  if (!file.type.startsWith("image/")) {
    throw new Error("لطفاً یک عکس انتخاب کن.");
  }

  const image = new Image();
  const url = URL.createObjectURL(file);

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement("canvas");

    let width = image.width;
    let height = image.height;
    const maxSize = 900;

    if (width > maxSize || height > maxSize) {
      const ratio = Math.min(maxSize / width, maxSize / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, width, height);

    let quality = 0.65;
    let result = canvas.toDataURL("image/jpeg", quality);

    while (result.length > 650000 && quality > 0.25) {
      quality -= 0.1;
      result = canvas.toDataURL("image/jpeg", quality);
    }

    if (result.length > 650000) {
      throw new Error("حجم عکس هنوز زیاد است. عکس کوچک‌تری انتخاب کن.");
    }

    return result;

  } finally {
    URL.revokeObjectURL(url);
  }
}

// ورود ادمین
$("loginBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    if (result.user.uid !== ADMIN_UID) {
      await signOut(auth);
      $("loginMessage").textContent = "دسترسی غیرمجاز!";
      return;
    }

    showDashboard();
    await loadProducts();

  } catch (error) {
    $("loginMessage").textContent = "ایمیل یا رمز عبور اشتباه است.";
  }
});

// خروج
$("logout").addEventListener("click", async () => {
  await signOut(auth);
  showLogin();
});

// ثبت محصول
$("saveProduct").addEventListener("click", async () => {
  const name = $("name").value.trim();
  const description = $("description").value.trim();
  const price = Number($("price").value);
  const salePrice = Number($("discount").value || price);
  const stock = Number($("stock").value);
  const category = $("category").value;
  const photoFile = $("photo").files[0];

  const message = $("saveMessage");
  const button = $("saveProduct");

  if (!name || !price || price <= 0) {
    message.textContent = "نام و قیمت معتبر وارد کن.";
    return;
  }

  if (salePrice <= 0 || salePrice > price) {
    message.textContent = "قیمت فروش باید معتبر و کمتر یا مساوی قیمت اصلی باشد.";
    return;
  }

  if (!Number.isInteger(stock) || stock < 0) {
    message.textContent = "موجودی معتبر وارد کن.";
    return;
  }

  if (!photoFile) {
    message.textContent = "لطفاً عکس محصول را انتخاب کن.";
    return;
  }

  button.disabled = true;
  message.textContent = "در حال آماده‌سازی عکس و ثبت محصول...";

  try {
    const imageData = await compressImage(photoFile);

    await addDoc(collection(db, "products"), {
      name,
      description,
      price,
      discount: price - salePrice,
      finalPrice: salePrice,
      stock,
      category,
      imageData,
      createdAt: serverTimestamp()
    });

    message.textContent = "محصول با موفقیت ثبت شد.";

    $("name").value = "";
    $("description").value = "";
    $("price").value = "";
    $("discount").value = "";
    $("stock").value = "";
    $("photo").value = "";

    await loadProducts();

  } catch (error) {
    message.textContent = error.message || "خطا در ثبت محصول.";
  } finally {
    button.disabled = false;
  }
});

// جلوگیری از نمایش کد HTML واردشده در نام محصول
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// نمایش محصولات
async function loadProducts() {
  const list = $("productsList");
  list.innerHTML = "در حال بارگذاری...";

  try {
    const snapshot = await getDocs(collection(db, "products"));

    $("productCount").textContent = snapshot.size;

    if (snapshot.empty) {
      list.innerHTML = "هنوز محصولی ثبت نشده است.";
      return;
    }

    list.innerHTML = "";

    snapshot.forEach(productDoc => {
      const product = productDoc.data();
      const id = productDoc.id;

      const item = document.createElement("div");
      item.style.cssText =
        "background:#f5f0e7;padding:12px;margin:10px 0;border-radius:12px;";

      item.innerHTML = `
        ${product.imageData
          ? `<img src="${product.imageData}" alt=""
              style="width:100px;height:100px;object-fit:cover;border-radius:10px;">`
          : ""}
        <h3>${escapeHTML(product.name)}</h3>
        <p>قیمت: ${Number(product.finalPrice ?? product.price).toLocaleString("fa-IR")}</p>
        <p>موجودی: ${Number(product.stock || 0).toLocaleString("fa-IR")}</p>
        <button data-delete="${escapeHTML(id)}"
          style="background:#8b3434;color:white;padding:8px 14px;border:0;border-radius:8px;">
          حذف محصول
        </button>
      `;

      list.appendChild(item);
    });

    list.querySelectorAll("[data-delete]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!confirm("این محصول حذف شود؟")) return;

        try {
          await deleteDoc(doc(db, "products", button.dataset.delete));
          await loadProducts();
        } catch (error) {
          alert("حذف محصول انجام نشد.");
        }
      });
    });

  } catch (error) {
    list.textContent = "خطا در دریافت محصولات.";
  }
}

showLogin();
