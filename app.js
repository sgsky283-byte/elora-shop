import { db } from "./firebase-config.js";
import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const container = document.querySelector(".empty");

async function loadProducts() {
  if (!container) return;

  try {
    const snapshot = await getDocs(collection(db, "products"));

    if (snapshot.empty) {
      container.textContent = "به‌زودی محصولات ELORA اضافه می‌شوند.";
      return;
    }

    container.replaceChildren();

    snapshot.forEach((doc) => {
      const product = doc.data();
      const card = document.createElement("article");
      const name = document.createElement("h3");
      const price = document.createElement("p");

      name.textContent = product.name || "محصول ELORA";
      price.textContent =
        Number(product.price || 0).toLocaleString("fa-IR") + " تومان";

      card.append(name, price);
      container.append(card);
    });

  } catch (error) {
    console.error("Firebase error:", error);
    container.textContent = "بارگذاری محصولات با مشکل روبه‌رو شد.";
  }
}

loadProducts();
