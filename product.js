import {db} from "./firebase-config.js";
import {doc,getDoc} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const root=document.getElementById("productDetail"),id=new URLSearchParams(location.search).get("id");
const money=n=>Number(n||0).toLocaleString("fa-IR")+" تومان";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=k=>{try{return JSON.parse(localStorage.getItem("elora-"+k)||"[]")}catch{return[]}};
const write=(k,v)=>localStorage.setItem("elora-"+k,JSON.stringify(v));
const safeImg=s=>{try{const u=new URL(String(s||""),location.href);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return""}};
try{
 if(!id)throw Error("missing");
 const snap=await getDoc(doc(db,"products",id));if(!snap.exists())throw Error("not found");
 const p={id:snap.id,...snap.data()},img=safeImg(p.imageUrl||p.imageData);
 document.title=(p.name||"محصول")+" | ELORA";
 const wished=read("wish").includes(id),compared=read("compare").includes(id);
 root.innerHTML=`<div class="detail-layout"><div class="detail-image">${img?`<img src="${esc(img)}" alt="${esc(p.name)}">`:'<span class="product-placeholder">✧</span>'}</div><div class="detail-copy"><span class="eyebrow">ELORA SELECT</span><h1>${esc(p.name||"محصول الورا")}</h1><p class="detail-description">${esc(p.description||"توضیحات این محصول هنوز ثبت نشده است.")}</p><h2>${money(p.finalPrice??p.price)}</h2>${p.finalPrice&&p.price&&p.finalPrice<p.price?`<del>${money(p.price)}</del>`:""}${p.installmentPrice?`<p class="muted">۴ قسطِ ${money(p.installmentPrice)}</p>`:""}<div class="detail-actions"><button class="primary-btn" id="addProduct">افزودن به سبد خرید ↙</button><button class="secondary-btn" id="wishProduct">${wished?"♥ حذف از علاقه‌مندی":"♡ افزودن به علاقه‌مندی"}</button><button class="secondary-btn" id="compareProduct">${compared?"در فهرست مقایسه ✓":"مقایسه محصول"}</button></div><p class="muted">ارسال از طریق پست · برای هماهنگی و پرسش با پشتیبانی الورا در تماس باش.</p><div class="detail-links"><a href="./favorites.html">مشاهده علاقه‌مندی‌ها</a><a href="./compare.html">مشاهده مقایسه</a></div></div></div>`;
 document.getElementById("addProduct").onclick=()=>{const c=read("cart"),x=c.find(x=>x.id===p.id);if(x)x.qty++;else c.push({id:p.id,qty:1});write("cart",c);alert("به سبد خرید اضافه شد.")};
 document.getElementById("wishProduct").onclick=e=>{let a=read("wish");a=a.includes(id)?a.filter(x=>x!==id):[...a,id];write("wish",a);e.currentTarget.textContent=a.includes(id)?"♥ حذف از علاقه‌مندی":"♡ افزودن به علاقه‌مندی"};
 document.getElementById("compareProduct").onclick=e=>{let a=read("compare");if(a.includes(id))a=a.filter(x=>x!==id);else if(a.length<3)a.push(id);else{alert("حداکثر ۳ محصول قابل مقایسه است.");return}write("compare",a);e.currentTarget.textContent=a.includes(id)?"در فهرست مقایسه ✓":"مقایسه محصول"};
}catch(e){console.warn(e);root.innerHTML='<div class="loading-card">محصول پیدا نشد یا هنوز در دسترس نیست. <a href="./">بازگشت به فروشگاه</a></div>'}