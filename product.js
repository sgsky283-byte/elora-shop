import {db} from "./firebase-config.js";
import {doc,getDoc} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const $=id=>document.getElementById(id);
const money=n=>Math.round(Number(n)||0).toLocaleString("fa-IR")+" تومان";
const id=new URLSearchParams(location.search).get("id");
let product=null;
function readCart(){try{const x=JSON.parse(localStorage.getItem("elora-cart")||"[]");return Array.isArray(x)?x:[]}catch{return[]}}
function saveCart(cart){localStorage.setItem("elora-cart",JSON.stringify(cart))}
function safeModelUrl(value){try{const u=new URL(value);return u.protocol==="https:"?u.href:""}catch{return""}}
async function init(){
 if(!id){$("status").textContent="شناسه محصول معتبر نیست.";return}
 try{
  const snap=await getDoc(doc(db,"products",id));
  if(!snap.exists())throw new Error("این محصول پیدا نشد یا حذف شده است.");
  product={id:snap.id,...snap.data()};
  $("status").hidden=true;$("product").hidden=false;
  document.title=(product.name||"محصول")+" | ELORA";
  $("name").textContent=product.name||"محصول ELORA";
  $("description").textContent=product.description||"توضیحاتی برای این محصول ثبت نشده است.";
  $("price").textContent=money(product.finalPrice??product.price);
  $("stock").textContent=Number(product.stock)>0?"موجودی: "+Number(product.stock).toLocaleString("fa-IR"):"در حال حاضر ناموجود";
  const image=product.imageData||product.imageUrl||"";
  if(image){$("mainImage").src=image;$("mainImage").alt=product.name||"تصویر محصول"}else{$("mainImage").hidden=true}
  const modelUrl=safeModelUrl(product.modelUrl||"");
  if(modelUrl){$("model").src=modelUrl;$("model").hidden=false;$("modelNote").hidden=false}
  if(Number(product.installmentPrice)>0){$("installment").textContent="پرداخت اقساطی: "+money(product.installmentPrice);$("installment").hidden=false}
  $("add").disabled=Number(product.stock)<=0;
  $("add").textContent=Number(product.stock)>0?"افزودن به سبد خرید":"ناموجود";
 }catch(e){console.error(e);$("status").textContent=e.message||"دریافت محصول ناموفق بود."}
}
$("add").addEventListener("click",()=>{
 if(!product||Number(product.stock)<=0)return;
 const cart=readCart(),item=cart.find(x=>x.id===product.id);
 if(item)item.qty=Math.min(Number(product.stock),Number(item.qty||0)+1);else cart.push({id:product.id,qty:1});
 saveCart(cart);$("message").textContent="محصول به سبد خرید اضافه شد.";
});
$("share").addEventListener("click",async()=>{
 const data={title:product?.name||"ELORA",url:location.href};
 try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(location.href);$("message").textContent="لینک محصول کپی شد."}}catch{}
});
init();