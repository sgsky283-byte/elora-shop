import { db, auth, storage } from "./firebase-config.js";
import { collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp, updateDoc, setDoc, deleteField } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";

const ADMIN_UID = "Y9dWnm02zkay2LFVtcPYgZcBGG63";
const $ = id => document.getElementById(id);
const collections = ["products","orders","customers","coupons","banners","pages","reviews","supportTickets","loyalty"];
let productCache = [], orderCache = [], reportCache = [], generatedAiImageUrl = "";

function msg(id, text){ if($(id)) $(id).textContent = text; }
function esc(v){ return String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c])); }
function money(v){ return Number(v||0).toLocaleString("fa-IR")+" تومان"; }
function showLogin(){
  const login=$("login"), dashboard=$("dashboard");
  if(login){login.classList.remove("hidden");login.style.display="block";}
  if(dashboard){dashboard.classList.add("hidden");dashboard.style.display="none";}
}
function showDashboard(){
  const login=$("login"), dashboard=$("dashboard");
  if(login){login.classList.add("hidden");login.style.display="none";}
  if(dashboard){
    dashboard.classList.remove("hidden");
    dashboard.style.setProperty("display","block","important");
    dashboard.style.setProperty("visibility","visible","important");
    dashboard.style.setProperty("opacity","1","important");
  }
  const firstPanel=$("panel-products");
  if(firstPanel) firstPanel.classList.add("active");
}
function tab(name){
  document.querySelectorAll(".panel").forEach(x=>x.classList.remove("active"));
  document.querySelectorAll("#nav button").forEach(x=>x.classList.toggle("active",x.dataset.tab===name));
  $("panel-"+name)?.classList.add("active");
  if(name==="orders") loadOrders();
  if(name==="customers") loadCustomers();
  if(name==="coupons") loadGeneric("coupons","couponsList");
  if(name==="banners") loadGeneric("banners","bannersList");
  if(name==="reviews") loadReviews();
  if(name==="support") loadSupport();
  if(name==="loyalty") loadGeneric("loyalty","loyaltyList");
  if(name==="reports") makeReport();
}
document.querySelectorAll("#nav button").forEach(b=>b.addEventListener("click",()=>tab(b.dataset.tab)));

async function imageBlob(file){
  if(!file || !file.type.startsWith("image/")) throw new Error("فایل انتخاب‌شده عکس معتبر نیست.");
  const url=URL.createObjectURL(file), img=new Image();
  try{
    await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=url;});
    const scale=Math.min(1600/img.width,1600/img.height,1),w=Math.round(img.width*scale),h=Math.round(img.height*scale);
    const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(img,0,0,w,h);
    return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("آماده‌سازی عکس ناموفق بود.")),"image/jpeg",.82));
  }finally{URL.revokeObjectURL(url);}
}
function uploadToStorage(path,file,contentType,onProgress){
  return new Promise((resolve,reject)=>{
    let settled=false;
    const task=uploadBytesResumable(storageRef(storage,path),file,{contentType:contentType||file.type});
    const timeout=setTimeout(()=>{
      if(settled)return;
      settled=true;
      task.cancel();
      const e=new Error("اتصال به فضای ذخیره‌سازی پس از ۶۰ ثانیه پاسخ نداد. تنظیم Storage و قوانین دسترسی Firebase باید بررسی شود.");
      e.code="storage/timeout";
      reject(e);
    },60000);
    task.on("state_changed",snap=>{
      if(settled)return;
      const percent=snap.totalBytes?Math.round(snap.bytesTransferred/snap.totalBytes*100):0;
      onProgress?.(percent);
    },e=>{
      if(settled)return;
      settled=true;clearTimeout(timeout);reject(e);
    },async()=>{
      if(settled)return;
      try{
        const url=await getDownloadURL(task.snapshot.ref);
        if(settled)return;
        settled=true;clearTimeout(timeout);resolve(url);
      }catch(e){
        if(settled)return;
        settled=true;clearTimeout(timeout);reject(e);
      }
    });
  });
}

async function openAdmin(){
  showDashboard();
  msg("adminStatus","ورود موفق؛ در حال بارگذاری اطلاعات...");
  try{
    await refreshDashboard();
    await loadProducts();
    msg("adminStatus","پنل مدیریت آماده است.");
  }catch(e){
    console.error("ELORA dashboard:",e);
    msg("adminStatus","پنل باز شد، اما دریافت بعضی اطلاعات ناموفق بود. قوانین دسترسی Firestore را بررسی کن.");
  }
}
$("loginBtn").addEventListener("click",async()=>{
  const btn=$("loginBtn");
  btn.disabled=true;
  msg("loginMessage","در حال ورود...");
  try{
    const r=await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);
    if(r.user.uid!==ADMIN_UID){
      await signOut(auth);
      showLogin();
      msg("loginMessage","این حساب دسترسی مدیریت ندارد.");
      return;
    }
    msg("loginMessage","");
    await openAdmin();
  }catch(e){
    console.error("ELORA login:",e);
    const code=e?.code?(" ("+e.code+")"):"";
    const detail=e?.code==="auth/invalid-credential"?"اطلاعات ورود درست نیست؛ ایمیل و رمز را بررسی کن.":e?.code==="auth/user-not-found"?"این ایمیل در Firebase ثبت نشده است.":e?.code==="auth/wrong-password"?"رمز عبور اشتباه است.":e?.code==="auth/too-many-requests"?"تلاش‌های زیاد انجام شده؛ کمی صبر کن و دوباره امتحان کن.":e?.code==="auth/unauthorized-domain"?"دامنه سایت در تنظیمات مجاز Firebase ثبت نشده است.":e?.message||"ورود انجام نشد.";
    msg("loginMessage",detail+code);
  }finally{btn.disabled=false;}
});
$("logout").addEventListener("click",()=>signOut(auth));
onAuthStateChanged(auth,async user=>{
  if(user?.uid===ADMIN_UID){
    await openAdmin();
  }else{
    showLogin();
  }
});
window.addEventListener("error",e=>{
  console.error("ELORA page error:",e.error||e.message);
  msg("adminStatus","خطای اجرای پنل رخ داد؛ صفحه را تازه‌سازی کن و دوباره وارد شو.");
});
window.addEventListener("unhandledrejection",e=>{
  console.error("ELORA async error:",e.reason);
  const reason=e.reason;
  const code=reason?.code?(" ("+reason.code+")"):"";
  msg("adminStatus","خطای ناهمگام پنل: "+(reason?.message||"خطای نامشخص")+code);
});

async function refreshDashboard(){
  try{
    const [p,o,c]=await Promise.all(["products","orders","customers"].map(n=>getDocs(collection(db,n))));
    $("productCount").textContent=p.size.toLocaleString("fa-IR");
    $("orderCount").textContent=o.size.toLocaleString("fa-IR");
    $("customerCount").textContent=c.size.toLocaleString("fa-IR");
    let total=0;o.forEach(d=>{const x=d.data();if(["paid","completed","delivered"].includes(x.paymentStatus)||x.paid===true) total+=Number(x.total??x.totalAmount??x.amount??0);});
    $("salesTotal").textContent=money(total);
  }catch(e){console.error(e);}
}

function resetProductForm(){
  ["editProductId","name","description","price","discount","stock","installmentPrice","modelUrl","photo","modelFile"].forEach(id=>$(id).value="");
  $("productFormTitle").textContent="ثبت محصول جدید";$("saveProduct").textContent="ذخیره محصول";
  $("cancelEdit").classList.add("hidden");
}
$("cancelEdit").addEventListener("click",resetProductForm);
$("saveProduct").addEventListener("click",async()=>{
  const id=$("editProductId").value, name=$("name").value.trim(), description=$("description").value.trim();
  const price=Number($("price").value), sale=Number($("discount").value||price), stock=Number($("stock").value), installmentPrice=Number($("installmentPrice").value||0), modelUrl=$("modelUrl").value.trim(), category=$("category").value, file=$("photo").files[0], modelFile=$("modelFile")?.files[0];
  const btn=$("saveProduct");
  if(!name||!Number.isFinite(price)||price<=0||!Number.isInteger(stock)||stock<0||sale<=0||sale>price||installmentPrice<0||!Number.isFinite(installmentPrice)||(modelUrl&&!/^https:\/\//i.test(modelUrl))){msg("saveMessage","اطلاعات محصول را بررسی کن؛ قیمت و موجودی باید معتبر باشند.");return;}
  if(!id&&!file){msg("saveMessage","برای محصول جدید عکس اصلی انتخاب کن.");return;}
  if(modelFile&&!/\.glb$/i.test(modelFile.name)){msg("saveMessage","برای مدل سه‌بعدی فعلاً فقط فایل یکپارچه GLB انتخاب کن.");return;}
  btn.disabled=true;
  try{
    const data={name,description,price,discount:price-sale,finalPrice:sale,installmentPrice,modelUrl,stock,category,updatedAt:serverTimestamp()};
    if(file){
      msg("saveMessage","در حال آماده‌سازی عکس…");
      const blob=await imageBlob(file);
      if(!blob)throw new Error("آماده‌سازی عکس ناموفق بود.");
      if(blob.size>=8*1024*1024)throw new Error("حجم عکس آماده‌شده باید کمتر از ۸ مگابایت باشد.");
      const path="products/"+auth.currentUser.uid+"/"+Date.now()+"-"+Math.random().toString(36).slice(2)+".jpg";
      msg("saveMessage","عکس آماده شد؛ در حال اتصال به فضای ذخیره‌سازی Firebase…");
      data.imageUrl=await uploadToStorage(path,blob,"image/jpeg",p=>msg("saveMessage","در حال بارگذاری عکس محصول: "+p+"٪"));
      data.imageData=deleteField();
      msg("saveMessage","عکس بارگذاری شد؛ در حال ذخیره اطلاعات محصول…");
    }
    if(modelFile){
      const path="models/"+auth.currentUser.uid+"/"+Date.now()+"-"+modelFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
      data.modelUrl=await uploadToStorage(path,modelFile,"model/gltf-binary",p=>msg("saveMessage","در حال بارگذاری مدل سه‌بعدی: "+p+"٪"));
    }
    if(id) await updateDoc(doc(db,"products",id),data);
    else {data.createdAt=serverTimestamp();await addDoc(collection(db,"products"),data);}
    msg("saveMessage",id?"محصول ویرایش شد.":"محصول با موفقیت ثبت شد.");
    resetProductForm();await loadProducts();await refreshDashboard();
  }catch(e){
    console.error("ELORA product save:",e);
    const code=e?.code?(" ("+e.code+")"):"";
    msg("saveMessage",(e?.message||"ذخیره انجام نشد.")+code);
  }finally{btn.disabled=false;}
});

async function loadProducts(){
  const el=$("productsList");el.textContent="در حال بارگذاری...";
  try{
    const snap=await getDocs(collection(db,"products"));productCache=snap.docs.map(d=>({id:d.id,...d.data()}));
    $("productCount").textContent=productCache.length.toLocaleString("fa-IR");
    renderProducts();
  }catch(e){el.textContent="دریافت محصولات ناموفق بود؛ دسترسی Firestore را بررسی کن.";}
}
function renderProducts(){
  const q=$("productSearch").value.trim().toLowerCase(), list=productCache.filter(p=>String(p.name||"").toLowerCase().includes(q));const aiSelect=$("aiProduct");if(aiSelect){const selected=aiSelect.value;aiSelect.innerHTML='<option value="">انتخاب محصول</option>'+productCache.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");aiSelect.value=selected;}
  $("productsList").innerHTML=list.length?list.map(p=>`<div class="item row">${(p.imageData||p.imageUrl)?`<img src="${p.imageData||p.imageUrl}" alt="">`:""}<div><b>${esc(p.name)}</b><div class="muted">${money(p.finalPrice??p.price)} | موجودی: ${Number(p.stock||0).toLocaleString("fa-IR")}</div></div><button data-edit="${esc(p.id)}" class="secondary">ویرایش</button><button data-del="${esc(p.id)}" class="danger">حذف</button></div>`).join(""):"محصولی پیدا نشد.";
  $("productsList").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{
    const p=productCache.find(x=>x.id===b.dataset.edit);if(!p)return;
    $("editProductId").value=p.id;$("name").value=p.name||"";$("description").value=p.description||"";$("price").value=p.price||"";$("discount").value=p.finalPrice&&p.finalPrice!==p.price?p.finalPrice:"";$("stock").value=p.stock??0;$("installmentPrice").value=p.installmentPrice??"";$("modelUrl").value=p.modelUrl||"";$("category").value=p.category||"accessory";
    $("productFormTitle").textContent="ویرایش محصول";$("saveProduct").textContent="ذخیره تغییرات";$("cancelEdit").classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"});
  });
  $("productsList").querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(!confirm("محصول حذف شود؟"))return;try{await deleteDoc(doc(db,"products",b.dataset.del));await loadProducts();await refreshDashboard();}catch(e){alert("حذف انجام نشد.");}});
}
$("productSearch").addEventListener("input",renderProducts);

async function loadOrders(){
  const el=$("ordersList");el.textContent="در حال دریافت سفارش‌ها...";
  try{const s=await getDocs(collection(db,"orders"));orderCache=s.docs.map(d=>({id:d.id,...d.data()}));$("orderCount").textContent=orderCache.length.toLocaleString("fa-IR");renderOrders();}
  catch(e){el.textContent="سفارش‌ها دریافت نشدند. ممکن است مجموعه orders هنوز ساخته نشده یا قوانین دسترسی تنظیم نباشد.";}
}
function renderOrders(){
  const q=($("orderSearch").value||"").toLowerCase();
  const arr=orderCache.filter(o=>JSON.stringify([o.orderNumber,o.customerName,o.name,o.status]).toLowerCase().includes(q));
  $("ordersList").innerHTML=arr.length?arr.map(o=>`<div class="item"><b>${esc(o.orderNumber||o.id)}</b> <span class="tag">${esc(o.status||"در انتظار بررسی")}</span><p class="muted">مشتری: ${esc(o.customerName||o.name||"—")} | مبلغ: ${money(o.total??o.totalAmount??o.amount)} | نوع: ${esc(o.paymentType||"—")}</p><p class="muted">تاریخ: ${o.createdAt?.toDate?o.createdAt.toDate().toLocaleString("fa-IR"):"—"}</p><div class="row"><select data-status="${esc(o.id)}"><option value="pending">در انتظار</option><option value="processing">در حال آماده‌سازی</option><option value="shipped">ارسال‌شده</option><option value="delivered">تحویل‌شده</option><option value="cancelled">لغوشده</option></select><input data-track="${esc(o.id)}" placeholder="کد رهگیری" value="${esc(o.trackingCode||"")}"><button data-saveorder="${esc(o.id)}">ذخیره</button></div><p class="muted">نشانی: ${esc(o.address||o.fullAddress||"—")}</p></div>`).join(""):"سفارشی ثبت نشده است.";
  arr.forEach(o=>{const s=$("ordersList").querySelector(`[data-status="${CSS.escape(o.id)}"]`);if(s)s.value=o.status||"pending";});
  $("ordersList").querySelectorAll("[data-saveorder]").forEach(b=>b.onclick=async()=>{const id=b.dataset.saveorder,status=$("ordersList").querySelector(`[data-status="${CSS.escape(id)}"]`).value,trackingCode=$("ordersList").querySelector(`[data-track="${CSS.escape(id)}"]`).value.trim();try{await updateDoc(doc(db,"orders",id),{status,trackingCode,updatedAt:serverTimestamp()});const order=orderCache.find(x=>x.id===id);if(order?.orderNumber)await updateDoc(doc(db,"orderTracking",order.orderNumber),{status,trackingCode,updatedAt:serverTimestamp()});await loadOrders();}catch(e){alert("به‌روزرسانی سفارش انجام نشد.");}});
}
$("orderSearch").addEventListener("input",renderOrders);

async function loadCustomers(){
  const el=$("customersList");el.textContent="در حال بارگذاری...";
  try{const s=await getDocs(collection(db,"customers"));el.innerHTML=s.empty?"هنوز مشتری ثبت نشده است.":s.docs.map(d=>{const x=d.data();return `<div class="item"><b>${esc(x.name||x.fullName||"مشتری")}</b><p class="muted">تاریخ عضویت: ${x.createdAt?.toDate?x.createdAt.toDate().toLocaleDateString("fa-IR"):"—"}</p></div>`;}).join("");}
  catch(e){el.textContent="اطلاعات مشتریان در دسترس نیست.";}
}
async function loadGeneric(col,target){
  const el=$(target);el.textContent="در حال بارگذاری...";
  try{const s=await getDocs(collection(db,col));el.innerHTML=s.empty?"موردی ثبت نشده است.":s.docs.map(d=>{const x=d.data();return `<div class="item"><b>${esc(x.code||x.title||x.name||x.key||d.id)}</b><p class="muted">${esc(x.description||x.value||x.content||"")}</p><button class="danger" data-gdel="${esc(col)}|${esc(d.id)}">حذف</button></div>`;}).join("");el.querySelectorAll("[data-gdel]").forEach(b=>b.onclick=async()=>{const [c,id]=b.dataset.gdel.split("|");if(confirm("حذف شود؟")){await deleteDoc(doc(db,c,id));loadGeneric(c,target);}});}
  catch(e){el.textContent="بارگذاری انجام نشد؛ قوانین Firestore را بررسی کن.";}
}
$("addCoupon").onclick=async()=>{
  const code=$("couponCode").value.trim().toUpperCase(),value=Number($("couponValue").value);
  if(!code||value<=0){alert("کد و مقدار تخفیف را وارد کن.");return;}
  try{await addDoc(collection(db,"coupons"),{code,type:$("couponType").value,value,minPurchase:Number($("couponMin").value||0),usageLimit:Number($("couponLimit").value||0),endDate:$("couponEnd").value,active:true,usedCount:0,createdAt:serverTimestamp()});$("couponCode").value="";await loadGeneric("coupons","couponsList");}
  catch(e){alert("ثبت کد ناموفق بود.");}
};
$("addBanner").onclick=async()=>{
  try{const title=$("bannerTitle").value.trim();if(!title)throw new Error("عنوان بنر را وارد کن.");const imageData=await compressImage($("bannerImage").files[0]);await addDoc(collection(db,"banners"),{title,description:$("bannerDescription").value,link:$("bannerLink").value,imageData,active:true,createdAt:serverTimestamp()});await loadGeneric("banners","bannersList");alert("بنر ثبت شد.");}
  catch(e){alert(e.message||"ثبت بنر ناموفق بود.");}
};
$("savePage").onclick=async()=>{
  try{await setDoc(doc(db,"pages",$("pageKey").value),{key:$("pageKey").value,content:$("pageContent").value,updatedAt:serverTimestamp()},{merge:true});msg("pageMessage","محتوا ذخیره شد.");}
  catch(e){msg("pageMessage","ذخیره محتوا انجام نشد.");}
};
async function loadReviews(){
  const el=$("reviewsList");try{const s=await getDocs(collection(db,"reviews"));el.innerHTML=s.empty?"نظری ثبت نشده است.":s.docs.map(d=>{const x=d.data();return `<div class="item"><b>${esc(x.productName||"محصول")}</b><p>${esc(x.text||x.comment||"")}</p><span class="tag">${esc(x.status||"در انتظار تأیید")}</span><button data-review="${esc(d.id)}|approved">تأیید</button><button class="danger" data-review="${esc(d.id)}|rejected">رد</button></div>`;}).join("");el.querySelectorAll("[data-review]").forEach(b=>b.onclick=async()=>{const [id,status]=b.dataset.review.split("|");await updateDoc(doc(db,"reviews",id),{status,moderatedAt:serverTimestamp()});loadReviews();});}catch(e){el.textContent="دریافت نظرات ناموفق بود.";}
}
async function loadSupport(){
  const el=$("supportList");try{const s=await getDocs(collection(db,"supportTickets"));el.innerHTML=s.empty?"درخواستی ثبت نشده است.":s.docs.map(d=>{const x=d.data();return `<div class="item"><b>${esc(x.subject||x.title||"درخواست پشتیبانی")}</b><p>${esc(x.message||x.description||"")}</p><span class="tag">${esc(x.status||"جدید")}</span><button data-ticket="${esc(d.id)}">بستن درخواست</button></div>`;}).join("");el.querySelectorAll("[data-ticket]").forEach(b=>b.onclick=async()=>{await updateDoc(doc(db,"supportTickets",b.dataset.ticket),{status:"closed",closedAt:serverTimestamp()});loadSupport();});}catch(e){el.textContent="دریافت درخواست‌ها ناموفق بود.";}
}
$("addLoyalty").onclick=async()=>{
  const title=$("loyaltyTitle").value.trim();if(!title){alert("عنوان کمپین را وارد کن.");return;}
  try{await addDoc(collection(db,"loyalty"),{title,description:$("loyaltyDescription").value,active:true,createdAt:serverTimestamp()});await loadGeneric("loyalty","loyaltyList");$("loyaltyTitle").value="";$("loyaltyDescription").value="";}
  catch(e){alert("ثبت کمپین ناموفق بود.");}
};

function makeReport(){
  const from=$("reportFrom").value?new Date($("reportFrom").value+"T00:00:00"):null;
  const to=$("reportTo").value?new Date($("reportTo").value+"T23:59:59"):null;
  getDocs(collection(db,"orders")).then(s=>{
    reportCache=s.docs.map(d=>({id:d.id,...d.data()})).filter(o=>{
      const date=o.createdAt?.toDate?o.createdAt.toDate():null;
      return (!from||!date||date>=from)&&(!to||!date||date<=to);
    });
    const paid=reportCache.filter(o=>o.paid===true||["paid","completed","delivered"].includes(o.paymentStatus));
    const total=paid.reduce((n,o)=>n+Number(o.total??o.totalAmount??o.amount??0),0);
    $("reportResult").textContent=`تعداد سفارش‌ها: ${reportCache.length} | سفارش‌های پرداخت‌شده: ${paid.length} | مجموع فروش ثبت‌شده: ${money(total)}. سود تقریبی تا زمان ثبت بهای تمام‌شده قابل محاسبه نیست.`;
  }).catch(()=>msg("reportResult","گزارش در دسترس نیست؛ دسترسی orders را بررسی کن."));
}
$("makeReport").onclick=makeReport;
$("exportReport").onclick=()=>{
  const rows=[["شماره سفارش","نام مشتری","مبلغ","وضعیت","تاریخ"]];
  reportCache.forEach(o=>rows.push([o.orderNumber||o.id,o.customerName||o.name||"",o.total??o.totalAmount??o.amount??"",o.status||"",o.createdAt?.toDate?o.createdAt.toDate().toISOString():""]));
  const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="elora-orders-report.csv";a.click();URL.revokeObjectURL(a.href);
};

$("downloadBackup").onclick=async()=>{
  msg("backupMessage","در حال تهیه نسخه پشتیبان...");
  try{const backup={app:"ELORA",createdAt:new Date().toISOString(),data:{}};
    for(const c of collections){const s=await getDocs(collection(db,c));backup.data[c]=s.docs.map(d=>({id:d.id,...d.data()}));}
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="ELORA-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(a.href);msg("backupMessage","نسخه پشتیبان آماده شد.");
  }catch(e){msg("backupMessage","پشتیبان‌گیری ناموفق بود؛ دسترسی همه مجموعه‌ها لازم است.");}
};
$("restoreBackup").onclick=async()=>{
  const file=$("restoreFile").files[0];if(!file){msg("backupMessage","ابتدا فایل پشتیبان را انتخاب کن.");return;}
  if(!confirm("بازیابی، اسناد هم‌شناسه را جایگزین می‌کند. ادامه می‌دهی؟"))return;
  try{const data=JSON.parse(await file.text());if(data.app!=="ELORA"||!data.data)throw new Error("فایل پشتیبان معتبر نیست.");
    for(const c of collections){for(const item of (data.data[c]||[])){const {id,...fields}=item;if(id)await setDoc(doc(db,c,id),fields,{merge:true});}}
    msg("backupMessage","بازیابی انجام شد. صفحه را تازه‌سازی کن.");
  }catch(e){msg("backupMessage",e.message||"بازیابی ناموفق بود.");}
};


let generatedAiProductId="",generatedPosterData="";
$("generateAiImage")?.addEventListener("click",async()=>{
 const productId=$("aiProduct").value,caption=$("aiPrompt").value.trim(),btn=$("generateAiImage");
 const product=productCache.find(p=>p.id===productId);
 if(!product){msg("aiImageMessage","ابتدا محصول را انتخاب کن.");return;}
 const source=product.imageData||product.imageUrl;
 if(!source){msg("aiImageMessage","برای این محصول ابتدا عکس اصلی ثبت کن.");return;}
 btn.disabled=true;msg("aiImageMessage","در حال طراحی پوستر روی همین دستگاه…");
 try{
  const img=new Image();img.crossOrigin="anonymous";
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=source;});
  const canvas=document.createElement("canvas");canvas.width=1000;canvas.height=1200;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#f5f1e7";ctx.fillRect(0,0,1000,1200);
  ctx.fillStyle="#4e5940";ctx.fillRect(0,0,1000,105);
  ctx.fillStyle="#fffefa";ctx.font="bold 42px Tahoma";ctx.textAlign="center";ctx.fillText("ELORA",500,68);
  const pad=75,boxW=850,boxH=780,ratio=Math.min(boxW/img.width,boxH/img.height);
  const w=img.width*ratio,h=img.height*ratio,x=(1000-w)/2,y=150+(boxH-h)/2;
  ctx.fillStyle="#fffefa";ctx.fillRect(55,130,890,820);
  ctx.drawImage(img,x,y,w,h);
  ctx.fillStyle="#303329";ctx.textAlign="center";ctx.font="bold 42px Tahoma";
  const title=String(product.name||"محصول ELORA").slice(0,38);ctx.fillText(title,500,1030);
  ctx.fillStyle="#687252";ctx.font="bold 34px Tahoma";ctx.fillText(money(product.finalPrice??product.price),500,1090);
  ctx.fillStyle="#77776d";ctx.font="24px Tahoma";ctx.fillText((caption||"انتخابی خاص برای سلیقه تو").slice(0,55),500,1145);
  ctx.fillStyle="#77776d";ctx.font="18px Tahoma";ctx.fillText("ELORA OFFICIAL STORE",500,1180);
  let quality=.78;generatedPosterData=canvas.toDataURL("image/jpeg",quality);while(generatedPosterData.length>620000&&quality>.35){quality-=.08;generatedPosterData=canvas.toDataURL("image/jpeg",quality);}if(generatedPosterData.length>620000)throw new Error("پوستر بیش از حد بزرگ است؛ عکس کوچک‌تری انتخاب کن.");generatedAiProductId=productId;
  $("aiImagePreview").src=generatedPosterData;$("aiImagePreview").classList.remove("hidden");$("applyAiImage").disabled=false;
  msg("aiImageMessage","پوستر آماده شد؛ این ابزار از عکس واقعی محصول استفاده می‌کند و تصویر مولد هوش مصنوعی نیست.");
 }catch(e){console.error(e);msg("aiImageMessage","ساخت پوستر ناموفق بود؛ ممکن است لینک عکس اجازه استفاده در ویرایشگر را ندهد. عکس را مستقیماً در محصول بارگذاری کن.");}
 finally{btn.disabled=false;}
});
$("applyAiImage")?.addEventListener("click",async()=>{
 if(!generatedPosterData||!generatedAiProductId)return;
 const btn=$("applyAiImage");btn.disabled=true;
 try{
  await updateDoc(doc(db,"products",generatedAiProductId),{promoImageData:generatedPosterData,updatedAt:serverTimestamp()});
  msg("aiImageMessage","پوستر در محصول ذخیره شد. تصویر اصلی محصول تغییر نکرد.");
  generatedPosterData="";generatedAiProductId="";$("aiImagePreview").classList.add("hidden");await loadProducts();
 }catch(e){console.error(e);msg("aiImageMessage","ذخیره پوستر ناموفق بود؛ قوانین Firestore را بررسی کن.");}
 finally{btn.disabled=false;}
});
$("writeProductText")?.addEventListener("click",()=>{
 const p=productCache.find(x=>x.id===$("aiProduct").value);if(!p){msg("aiImageMessage","ابتدا محصول را انتخاب کن.");return;}
 const title=p.name||"محصول ELORA",description=p.description||"برای این محصول هنوز توضیحی ثبت نشده است.";
 $("aiCopyResult").value=title+"\n\n"+description+"\n\nقیمت: "+money(p.finalPrice??p.price)+(Number(p.installmentPrice)>0?"\nهر قسط: "+money(p.installmentPrice):"")+"\nبرای مشاهده و ثبت سفارش وارد فروشگاه ELORA شوید.";
});
$("copyProductText")?.addEventListener("click",async()=>{
 const text=$("aiCopyResult").value;if(!text){msg("aiImageMessage","ابتدا متن معرفی را بساز.");return;}
 try{await navigator.clipboard.writeText(text);msg("aiImageMessage","متن معرفی کپی شد.");}catch{msg("aiImageMessage","کپی خودکار در این مرورگر در دسترس نیست.");}
});
