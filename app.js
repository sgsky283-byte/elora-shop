import { db } from "./firebase-config.js";
import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

async function loadProducts() {
  const container = document.querySelector(".empty");

  try {
    const snapshot = await getDocs(collection(db, "products"));

    if (snapshot.empty) return;

    container.innerHTML = snapshot.docs.map(item => {
      const p = item.data();

      return `
        <div class="empty">
          <h3>${p.name || "محصول ELORA"}</h3>
          <p>${Number(p.price || 0).toLocaleString("fa-IR")} تومان</p>
        </div>
      `;
    }).join("");

  } catch (error) {
    console.error("Firebase error:", error);
  }
}

loadProducts();
