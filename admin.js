import {db,auth} from "./firebase-config.js";
import {signInWithEmailAndPassword,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {collection,getDocs,getDoc,addDoc,updateDoc,deleteDoc,doc,serverTimestamp,writeBatch,setDoc,Timestamp,query,where} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const ADMIN_UID="8HKNXCaTDzPBsUrocjqoB6R6jqw2";
const $=id=>document.getElementById(id);
let products=[],orders=[],loyaltySettings={active:false,spendPerPoint:10000,pointsPerStep:1,tierSilver:100,tierGold:500,tierPlatinum:1500};
const money=n=>Number(n||0).toLocaleString("fa-IR")+" تومان";
const statuses={pending:"جدید",paid:"پرداخت‌شده",preparing:"در حال آماده‌سازی",posted:"تحویل به پست",completed:"تکمیل‌شده",cancelled:"لغوشده"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function uploadMediaFile(file,kind){
 const max=kind==="model"?25*1024*1024:8*1024*1024;
 if(!file||file.size>max)throw Error(kind==="model"?"مدل سه‌بعدی باید کمتر از ۲۵ مگابایت باشد.":"تصویر باید کمتر از ۸ مگابایت باشد.");
 if(kind==="image"&&!file.type.startsWith("image/"))throw Error("فایل انتخاب‌شده تصویر معتبر نیست.");
 if(kind==="model"&&!/\.glb$/i.test(file.name))throw Error("فقط فایل سه‌بعدی با پسوند GLB پذیرفته می‌شود.");
 const user=auth.currentUser;
 if(!user||user.uid!==ADMIN_UID)throw Error("ابتدا با حساب مدیر وارد شو.");
 const token=await user.getIdToken();
 const form=new FormData();form.append("file",file);form.append("kind",kind);
 const response=await fetch("https://rilfxxcgupkbwyhccwgu.supabase.co/functions/v1/elora-media-upload",{method:"POST",headers:{Authorization:"Bearer "+token},body:form});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.url)throw Error(result.error||"بارگذاری فایل ناموفق بود.");
 return result.url;
}
function show(user){$("loginPanel").classList.toggle("hidden",!!user);$("dashboard").classList.toggle("hidden",!user)}
$("loginBtn").type="button";
$("loginBtn").onclick=async()=>{
 const button=$("loginBtn"),message=$("loginMessage");
 button.disabled=true;button.textContent="در حال بررسی…";message.textContent="در حال اتصال به سرویس ورود…";
 try{
  const email=$("email").value.trim(),password=$("password").value;
  if(!email||!password)throw Error("ایمیل و رمز عبور را وارد کن.");
  const r=await signInWithEmailAndPassword(auth,email,password);
  if(r.user.uid!==ADMIN_UID){await signOut(auth);throw Error("این حساب مدیر اصلی ELORA نیست؛ ورود رد شد.");}
  message.textContent="ورود موفق؛ در حال بازکردن پنل…";
 }catch(e){
  const messages={"auth/invalid-credential":"ایمیل یا رمز عبور اشتباه است.","auth/user-not-found":"این ایمیل در Firebase ثبت نشده است.","auth/wrong-password":"رمز عبور اشتباه است.","auth/invalid-email":"فرمت ایمیل معتبر نیست.","auth/network-request-failed":"اتصال اینترنت یا دسترسی به Firebase مشکل دارد.","auth/too-many-requests":"تلاش‌های ورود زیاد بوده؛ کمی بعد دوباره امتحان کن.","auth/unauthorized-domain":"دامنه سایت در Firebase مجاز نشده است."};
  message.textContent=messages[e.code]||("ورود ناموفق: "+(e.message||e.code||"خطای ناشناخته"));
 }finally{button.disabled=false;button.textContent="ورود به پنل";}
};
$("logoutBtn").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{const isAdmin=u?.uid===ADMIN_UID;show(isAdmin?u:null);if(isAdmin){await Promise.allSettled([loadProducts(),loadOrders(),loadLoyaltySettings(),loadShippingSettings(),loadCoupons(),loadBanners(),loadPages(),loadSupportTickets(),loadReviewQueue(),loadStockAlerts()])}});
async function loadProducts(){try{const s=await getDocs(collection(db,"products"));products=s.docs.map(d=>({id:d.id,...d.data()}));$("metricProducts").textContent=products.length.toLocaleString("fa-IR");$("products").innerHTML=products.map(p=>`<div class="admin-item">${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="">`:""}<span>${esc(p.name)} · ${money(p.finalPrice??p.price)} · ${p.stockQty===null||p.stockQty===undefined?"موجودی نامحدود":p.stockQty===0?"ناموجود":"موجودی: "+p.stockQty}</span><span><button data-edit="${p.id}">ویرایش</button> <button class="danger" data-del="${p.id}">حذف</button></span></div>`).join("")||"محصولی ثبت نشده است.";
document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const p=products.find(x=>x.id===b.dataset.edit);$("productId").value=p.id;$("name").value=p.name||"";$("category").value=p.category||"other";$("price").value=p.price||"";$("finalPrice").value=p.finalPrice??p.price??"";$("installmentPrice").value=p.installmentPrice||"";$("variants").value=(p.variants||[]).join("، ");$("stockQty").value=Number.isFinite(p.stockQty)?p.stockQty:"";$("description").value=p.description||"";window.scrollTo({top:0,behavior:"smooth"})});
document.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("محصول حذف شود؟")){await deleteDoc(doc(db,"products",b.dataset.del));loadProducts()}})}catch(e){$("products").textContent="دریافت محصولات ناموفق بود: "+e.message}}
function dateText(v){try{const d=v?.toDate?v.toDate():v?.seconds?new Date(v.seconds*1000):new Date(v);return isNaN(d)? "—":d.toLocaleString("fa-IR")}catch{return "—"}}
function filteredOrders(){const q=$("orderSearch").value.trim().toLowerCase(),st=$("orderFilter").value;return orders.filter(o=>{const hay=[o.orderNumber,o.id,o.customerName,o.phone,o.address].join(" ").toLowerCase();return(!q||hay.includes(q))&&(!st||((o.status||"pending")===st))})}
function renderOrders(){const list=filteredOrders();$("orderCount").textContent=list.length.toLocaleString("fa-IR")+" سفارش";$("metricOrders").textContent=orders.length.toLocaleString("fa-IR");$("metricPending").textContent=orders.filter(o=>(o.status||"pending")==="pending").length.toLocaleString("fa-IR");$("metricSales").textContent=money(orders.filter(o=>["paid","preparing","posted","completed"].includes(o.status)).reduce((s,o)=>s+Number(o.total||0),0));renderFinancialReport();
$("orders").innerHTML=list.map(o=>{const s=o.status||"pending";return `<article class="order-card"><div class="order-main"><div><b class="order-number">${esc(o.orderNumber||o.id)}</b><small>${esc(o.customerName||"مشتری")} · ${dateText(o.createdAt)}</small><small>${(o.items||[]).length.toLocaleString("fa-IR")} قلم کالا · ${money(o.total)}</small></div><span class="status-chip">${statuses[s]||esc(s)}</span></div><div class="order-actions"><button type="button" data-open-order="${esc(o.id)}">جزئیات سفارش</button><label>وضعیت<select data-status-for="${esc(o.id)}">${Object.entries(statuses).map(([k,v])=>`<option value="${k}" ${s===k?"selected":""}>${v}</option>`).join("")}</select></label><button type="button" class="primary-btn" data-save-order="${esc(o.id)}">ثبت تغییرات</button></div><div class="order-detail" id="order-detail-${esc(o.id)}" hidden></div></article>`}).join("")||'<p class="empty-state">سفارشی مطابق جست‌وجو پیدا نشد.</p>';
document.querySelectorAll("[data-open-order]").forEach(b=>b.onclick=()=>toggleDetail(b.dataset.openOrder));
document.querySelectorAll("[data-save-order]").forEach(b=>b.onclick=()=>saveOrder(b.dataset.saveOrder));
}
function toggleDetail(id){const box=$("order-detail-"+id),o=orders.find(x=>x.id===id);if(!box||!o)return;if(!box.hidden){box.hidden=true;return}
box.innerHTML=`<div class="detail-grid"><div><b>گیرنده</b><p>${esc(o.customerName||"—")}</p></div><div><b>شماره تماس</b><p>${esc(o.phone||"—")}</p></div><div class="wide"><b>نشانی</b><p>${esc(o.address||"—")}</p></div><div><b>روش پرداخت</b><p>${esc(o.paymentType||"—")}</p></div><div><b>وضعیت پرداخت</b><p>${esc(o.paymentStatus||"unpaid")}</p></div></div><b>اقلام سفارش</b><ul class="order-lines">${(o.items||[]).map(i=>`<li>${esc(i.name)} × ${Number(i.quantity||1).toLocaleString("fa-IR")} — ${money(Number(i.price||0)*Number(i.quantity||1))}</li>`).join("")}</ul><label class="tracking-field">کد رهگیری پستی<input id="tracking-${esc(id)}" value="${esc(o.trackingCode||"")}" placeholder="کد رهگیری را وارد کن"></label><div class="order-actions"><button type="button" data-print-order="${esc(id)}">چاپ فاکتور</button><button type="button" class="primary-btn" data-save-tracking="${esc(id)}">ثبت کد رهگیری</button></div><p class="muted" id="order-msg-${esc(id)}"></p>`;
box.hidden=false;box.querySelector("[data-print-order]").onclick=()=>printInvoice(o);box.querySelector("[data-save-tracking]").onclick=()=>saveOrder(id,true)}
async function saveOrder(id,trackingOnly=false){const o=orders.find(x=>x.id===id);if(!o)return;const msg=$("order-msg-"+id)||$("status");const tracking=$("tracking-"+id)?.value.trim()??o.trackingCode??"";const status=trackingOnly?(o.status||"pending"):document.querySelector('[data-status-for="'+CSS.escape(id)+'"]')?.value||(o.status||"pending");
if(!trackingOnly&&o.status==="cancelled"&&status!=="cancelled"){if(msg)msg.textContent="سفارش لغوشده قابل فعال‌سازی مجدد نیست؛ سفارش تازه ثبت کن.";return}
try{const batch=writeBatch(db);const orderUpdate={...(trackingOnly?{}:{status,...(status==="paid"?{paymentStatus:"paid"}:{})}),trackingCode:tracking,updatedAt:serverTimestamp()};
if(!trackingOnly&&status==="paid"&&o.status!=="paid"&&!o.inventoryDeducted){
 const ids=[...new Set((o.items||[]).map(x=>x.productId).filter(Boolean))];
 const snaps=await Promise.all(ids.map(pid=>getDoc(doc(db,"products",pid))));
 const map=new Map(snaps.map(s=>[s.id,s]));
 const totals=new Map();for(const item of (o.items||[])){if(item.productId)totals.set(item.productId,(totals.get(item.productId)||0)+Math.max(1,Number(item.quantity||1)))}for(const [pid,qty] of totals){const snap=map.get(pid);if(!snap?.exists())throw Error("یکی از محصولات سفارش دیگر وجود ندارد؛ پرداخت را تأیید نکن.");const p=snap.data();if(Number.isFinite(p.stockQty)){if(p.stockQty<qty)throw Error("موجودی "+(p.name||"محصول")+" برای این سفارش کافی نیست.");batch.update(doc(db,"products",pid),{stockQty:p.stockQty-qty,updatedAt:serverTimestamp()})}}
 orderUpdate.inventoryDeducted=true;
}
if(!trackingOnly&&status==="cancelled"&&o.inventoryDeducted&&!o.inventoryRestocked){
 const ids=[...new Set((o.items||[]).map(x=>x.productId).filter(Boolean))];
 const snaps=await Promise.all(ids.map(pid=>getDoc(doc(db,"products",pid))));
 const map=new Map(snaps.map(s=>[s.id,s]));
 const totals=new Map();for(const item of (o.items||[])){if(item.productId)totals.set(item.productId,(totals.get(item.productId)||0)+Math.max(1,Number(item.quantity||1)))}for(const [pid,qty] of totals){const snap=map.get(pid);if(!snap?.exists())continue;const p=snap.data();if(Number.isFinite(p.stockQty))batch.update(doc(db,"products",pid),{stockQty:p.stockQty+qty,updatedAt:serverTimestamp()})}
 orderUpdate.inventoryRestocked=true;
}if(!trackingOnly&&status==="paid"&&o.paymentStatus!=="paid"&&loyaltySettings.active&&o.customerUid&&!o.pointsAwarded){const customerRef=doc(db,"customers",o.customerUid);const customerSnap=await getDoc(customerRef);const currentPoints=Number(customerSnap.exists()?customerSnap.data().points||0:0);const earned=Math.floor(Number(o.total||0)/Number(loyaltySettings.spendPerPoint||10000))*Number(loyaltySettings.pointsPerStep||1);if(earned>0){const nextPoints=currentPoints+earned;const tier=nextPoints>=loyaltySettings.tierPlatinum?"پلاتینیوم":nextPoints>=loyaltySettings.tierGold?"طلایی":nextPoints>=loyaltySettings.tierSilver?"نقره‌ای":"برنزی";batch.set(customerRef,{points:nextPoints,tier,updatedAt:serverTimestamp()},{merge:true});orderUpdate.pointsAwarded=true;orderUpdate.pointsEarned=earned}}if(!trackingOnly&&status!==o.status&&o.customerUid){const labels={paid:"پرداخت سفارش تأیید شد",preparing:"سفارش در حال آماده‌سازی است",posted:"سفارش به پست تحویل داده شد",completed:"سفارش تکمیل شد",cancelled:"وضعیت سفارش لغو شد"};if(labels[status])batch.set(doc(collection(db,"notifications")),{customerUid:o.customerUid,orderId:id,title:"به‌روزرسانی سفارش ELORA",message:labels[status]+" · شماره سفارش "+(o.orderNumber||id),read:false,createdAt:serverTimestamp()})}batch.update(doc(db,"orders",id),orderUpdate);batch.set(doc(db,"orderTracking",o.orderNumber||id),{orderNumber:o.orderNumber||id,status,trackingCode:tracking,updatedAt:serverTimestamp()},{merge:true});await batch.commit();if(orderUpdate.pointsAwarded){o.pointsAwarded=true;o.pointsEarned=orderUpdate.pointsEarned}o.status=status;o.trackingCode=tracking;if(msg)msg.textContent=trackingOnly?"کد رهگیری ثبت شد.":"وضعیت سفارش و کد رهگیری ذخیره شد.";else $("status").textContent="تغییرات سفارش ذخیره شد.";renderOrders()}catch(e){if(msg)msg.textContent="ذخیره ناموفق بود: "+e.message;else $("status").textContent="ذخیره ناموفق بود: "+e.message}}
function printInvoice(o){const rows=(o.items||[]).map(i=>`<tr><td>${esc(i.name)}</td><td>${Number(i.quantity||1)}</td><td>${money(i.price)}</td><td>${money(Number(i.price||0)*Number(i.quantity||1))}</td></tr>`).join("");const w=window.open("","_blank","width=800,height=700");if(!w){alert("اجازه بازشدن پنجره چاپ را بده.");return}w.document.write(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>فاکتور ELORA</title><style>body{font-family:Tahoma,Arial;padding:35px;color:#263328}h1{color:#53634a}table{width:100%;border-collapse:collapse;margin-top:25px}td,th{border:1px solid #ddd;padding:12px;text-align:right}.total{font-size:20px;margin-top:25px}small{color:#777}</style><h1>ELORA SHOP</h1><h2>فاکتور سفارش ${esc(o.orderNumber||o.id)}</h2><p>نام گیرنده: ${esc(o.customerName||"—")}</p><p>تلفن: ${esc(o.phone||"—")}</p><p>نشانی: ${esc(o.address||"—")}</p><p>تاریخ: ${dateText(o.createdAt)}</p><table><thead><tr><th>محصول</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead><tbody>${rows}</tbody></table><p class="total">مبلغ نهایی: <b>${money(o.total)}</b></p><small>از خرید شما سپاسگزاریم.</small><script>window.onload=()=>window.print()<\/script></html>`);w.document.close()}
function exportOrders(){const list=filteredOrders();const cell=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const lines=[["شماره سفارش","نام مشتری","موبایل","نشانی","تاریخ","وضعیت","پرداخت","مبلغ","کد رهگیری"],...list.map(o=>[o.orderNumber||o.id,o.customerName,o.phone,o.address,dateText(o.createdAt),statuses[o.status||"pending"],o.paymentStatus,o.total,o.trackingCode])];const csv="\uFEFF"+lines.map(r=>r.map(cell).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="elora-orders.csv";a.click();URL.revokeObjectURL(url)}

async function exportOrdersExcel(){const button=$("exportOrdersXlsx");button.disabled=true;try{const XLSX=await import("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm");const rows=[["شماره سفارش","نام مشتری","موبایل","نشانی","تاریخ","وضعیت","پرداخت","مبلغ","کد رهگیری"],...filteredOrders().map(o=>[o.orderNumber||o.id,o.customerName||"",o.phone||"",o.address||"",dateText(o.createdAt),statuses[o.status||"pending"],o.paymentStatus||"",Number(o.total||0),o.trackingCode||""])];const sheet=XLSX.utils.aoa_to_sheet(rows);sheet["!cols"]=[{wch:20},{wch:24},{wch:15},{wch:40},{wch:22},{wch:18},{wch:14},{wch:18},{wch:22}];const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,"سفارش‌ها");XLSX.writeFile(book,"elora-orders.xlsx")}catch(e){alert("ساخت فایل Excel انجام نشد. اتصال اینترنت را بررسی کن.");console.error(e)}finally{button.disabled=false}}

async function loadOrders(){try{const s=await getDocs(collection(db,"orders"));orders=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>{const ta=a.createdAt?.seconds||0,tb=b.createdAt?.seconds||0;return tb-ta});renderOrders();renderFinancialReport()}catch(e){$("orders").textContent="دریافت سفارش‌ها ناموفق بود: "+e.message}}
$("orderSearch").oninput=renderOrders;$("orderFilter").onchange=renderOrders;$("refreshOrders").onclick=loadOrders;$("exportOrders").onclick=exportOrders;$("exportOrdersXlsx").onclick=exportOrdersExcel;
async function loadSupportTickets(){try{const s=await getDocs(collection(db,"supportTickets"));$("supportTickets").innerHTML=s.empty?"پیامی ثبت نشده است.":s.docs.map(d=>{const x=d.data();return '<article class="order-card"><b>'+esc(x.subject||"پیام مشتری")+'</b><p>'+esc(x.message||"")+'</p><small>'+esc(x.customerName||"مشتری")+' · '+esc(x.status||"new")+'</small><label>پاسخ مدیر<textarea id="reply-'+d.id+'" rows="2">'+esc(x.adminReply||"")+'</textarea></label><div class="order-actions"><button data-reply-ticket="'+d.id+'">ثبت پاسخ</button><button data-close-ticket="'+d.id+'">بستن تیکت</button></div></article>'}).join("");document.querySelectorAll("[data-reply-ticket]").forEach(b=>b.onclick=async()=>{const id=b.dataset.replyTicket;const reply=$("reply-"+id).value.trim();await updateDoc(doc(db,"supportTickets",id),{adminReply:reply,status:"answered",updatedAt:serverTimestamp()});const ticket=(await getDoc(doc(db,"supportTickets",id))).data();if(ticket.customerUid)await addDoc(collection(db,"notifications"),{customerUid:ticket.customerUid,title:"پاسخ پشتیبانی ELORA",message:"پاسخ پیام شما در حساب کاربری ثبت شد.",read:false,createdAt:serverTimestamp()});loadSupportTickets()});document.querySelectorAll("[data-close-ticket]").forEach(b=>b.onclick=async()=>{await updateDoc(doc(db,"supportTickets",b.dataset.closeTicket),{status:"closed",updatedAt:serverTimestamp()});loadSupportTickets()})}catch(e){$("supportTickets").textContent="دریافت پیام‌ها ناموفق بود: "+e.message}}
async function loadReviewQueue(){try{const s=await getDocs(collection(db,"reviews"));const rows=s.docs.filter(d=>d.data().status!=="approved"&&d.data().status!=="rejected");$("reviewQueue").innerHTML=rows.length?rows.map(d=>{const x=d.data();return '<article class="order-card"><b>'+esc(x.productName||x.productId||"محصول")+'</b><p>'+esc(x.text||"")+'</p><small>'+esc(x.customerName||"مشتری")+'</small><div class="order-actions"><button data-approve-review="'+d.id+'">تأیید و انتشار</button><button data-reject-review="'+d.id+'">رد دیدگاه</button></div></article>'}).join(""):"دیدگاه در انتظار بررسی وجود ندارد.";document.querySelectorAll("[data-approve-review]").forEach(b=>b.onclick=async()=>{await updateDoc(doc(db,"reviews",b.dataset.approveReview),{status:"approved",moderatedAt:serverTimestamp()});loadReviewQueue()});document.querySelectorAll("[data-reject-review]").forEach(b=>b.onclick=async()=>{await updateDoc(doc(db,"reviews",b.dataset.rejectReview),{status:"rejected",moderatedAt:serverTimestamp()});loadReviewQueue()})}catch(e){$("reviewQueue").textContent="دریافت دیدگاه‌ها ناموفق بود: "+e.message}}
const backupCollections=["products","orders","orderTracking","coupons","banners","pages","settings","customers","reviews","supportTickets","notifications","loyalty"];
$("backupExport").onclick=async()=>{const b=$("backupExport");b.disabled=true;$("backupMessage").textContent="در حال آماده‌سازی پشتیبان…";try{const backup={format:"ELORA_BACKUP_V1",createdAt:new Date().toISOString(),collections:{}};for(const name of backupCollections){const s=await getDocs(collection(db,name));backup.collections[name]=s.docs.map(d=>({id:d.id,data:d.data()}))}const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="elora-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);$("backupMessage").textContent="فایل پشتیبان آماده شد."}catch(e){$("backupMessage").textContent="پشتیبان‌گیری ناموفق بود: "+e.message}finally{b.disabled=false}};
$("backupRestore").onclick=async()=>{const file=$("backupFile").files[0];if(!file){$("backupMessage").textContent="ابتدا فایل پشتیبان را انتخاب کن.";return}if(!confirm("بازیابی اطلاعات انجام شود؟ اسناد هم‌شناسه جایگزین می‌شوند."))return;const b=$("backupRestore");b.disabled=true;try{const data=JSON.parse(await file.text());if(data.format!=="ELORA_BACKUP_V1"||!data.collections)throw Error("ساختار فایل پشتیبان معتبر نیست.");let batch=writeBatch(db),count=0;const restoreValue=v=>{if(Array.isArray(v))return v.map(restoreValue);if(v&&typeof v==="object"){if(Number.isInteger(v.seconds)&&Number.isInteger(v.nanoseconds))return Timestamp.fromMillis(v.seconds*1000+v.nanoseconds/1000000);return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,restoreValue(x)]))}return v};for(const name of backupCollections){for(const row of data.collections[name]||[]){if(!row.id||!row.data)continue;batch.set(doc(db,name,row.id),restoreValue(row.data),{merge:true});count++;if(count%400===0){await batch.commit();batch=writeBatch(db)}}}if(count%400)await batch.commit();$("backupMessage").textContent=count.toLocaleString("fa-IR")+" سند بازیابی شد."}catch(e){$("backupMessage").textContent="بازیابی کامل نشد: "+e.message}finally{b.disabled=false}};
async function load(){await Promise.all([loadProducts(),loadOrders(),loadPages(),loadShippingSettings(),loadCoupons(),loadBanners(),loadLoyaltySettings(),loadSupportTickets(),loadReviewQueue()])}
onAuthStateChanged(auth,u=>{if(u?.uid===ADMIN_UID)load()});
$("saveProduct").onclick=async()=>{const b=$("saveProduct");b.disabled=true;try{const data={name:$("name").value.trim(),category:$("category").value,price:Number($("price").value),finalPrice:Number($("finalPrice").value||$("price").value),installmentPrice:Number($("installmentPrice").value||0),variants:$("variants").value.split(/[،,]/).map(v=>v.trim()).filter(Boolean),stockQty:$("stockQty").value===""?null:Math.max(0,Math.floor(Number($("stockQty").value))),description:$("description").value.trim(),updatedAt:serverTimestamp()};if(!data.name||data.price<=0)throw Error("نام و قیمت معتبر وارد کن.");const f=$("photo").files[0];if(f){data.imageUrl=await uploadMediaFile(f,"image")}const m=$("model").files[0];if(m){data.modelUrl=await uploadMediaFile(m,"model")}let savedProductId=$("productId").value;if(savedProductId)await updateDoc(doc(db,"products",savedProductId),data);else{data.createdAt=serverTimestamp();const created=await addDoc(collection(db,"products"),data);savedProductId=created.id}
if(Number.isFinite(data.stockQty)&&data.stockQty>0){
 const alerts=await getDocs(query(collection(db,"stockAlerts"),where("productId","==",savedProductId),where("status","==","new")));
 if(!alerts.empty){
  const pending=alerts.docs;
  for(let offset=0;offset<pending.length;offset+=200){
   const batch=writeBatch(db);
   for(const a of pending.slice(offset,offset+200)){
    const x=a.data();
    if(x.customerUid)batch.set(doc(collection(db,"notifications")),{customerUid:x.customerUid,title:"محصول دوباره موجود شد",message:(data.name||"محصول مورد علاقه‌ات")+" دوباره در الورا موجود شده است.",read:false,createdAt:serverTimestamp()});
    batch.update(a.ref,{status:"notified",notifiedAt:serverTimestamp()});
   }
   await batch.commit();
  }
 }
}
$("saveMessage").textContent="محصول ذخیره شد.";$("productId").value="";loadProducts()}catch(e){$("saveMessage").textContent=e.message||"ذخیره ناموفق بود."}finally{b.disabled=false}};
$("resetForm").onclick=()=>{["productId","name","price","finalPrice","installmentPrice","variants","stockQty","description","photo","model"].forEach(x=>$(x).value="")};

async function loadLoyaltySettings(){
try{const s=await getDoc(doc(db,"loyalty","config"));if(s.exists())loyaltySettings={...loyaltySettings,...s.data()};
$("loyaltyActive").checked=!!loyaltySettings.active;$("loyaltySpend").value=loyaltySettings.spendPerPoint;$("loyaltyPoints").value=loyaltySettings.pointsPerStep;$("tierSilver").value=loyaltySettings.tierSilver;$("tierGold").value=loyaltySettings.tierGold;$("tierPlatinum").value=loyaltySettings.tierPlatinum;
const c=await getDocs(collection(db,"customers"));$("loyaltyMembers").textContent=c.size.toLocaleString("fa-IR");$("loyaltyTotalPoints").textContent=c.docs.reduce((sum,d)=>sum+Number(d.data().points||0),0).toLocaleString("fa-IR")
}catch(e){$("loyaltyMessage").textContent="دریافت تنظیمات باشگاه ناموفق بود: "+e.message}}
$("saveLoyalty").onclick=async()=>{try{const spendPerPoint=Number($("loyaltySpend").value),pointsPerStep=Number($("loyaltyPoints").value),tierSilver=Number($("tierSilver").value),tierGold=Number($("tierGold").value),tierPlatinum=Number($("tierPlatinum").value);
if(![spendPerPoint,pointsPerStep,tierSilver,tierGold,tierPlatinum].every(Number.isFinite)||spendPerPoint<1||pointsPerStep<1||tierSilver<0||tierGold<=tierSilver||tierPlatinum<=tierGold)throw Error("مقادیر امتیاز و آستانه سطح‌ها را درست وارد کن.");
loyaltySettings={active:$("loyaltyActive").checked,spendPerPoint,pointsPerStep,tierSilver,tierGold,tierPlatinum,updatedAt:serverTimestamp()};await setDoc(doc(db,"loyalty","config"),loyaltySettings,{merge:true});$("loyaltyMessage").textContent="تنظیمات باشگاه ذخیره شد."
}catch(e){$("loyaltyMessage").textContent=e.message||"ذخیره تنظیمات ناموفق بود."}};
async function loadShippingSettings(){try{const s=await getDoc(doc(db,"settings","store"));if(s.exists()){const d=s.data();$("shippingFeeSetting").value=d.shippingFee??0;$("freeShippingSetting").value=d.freeShippingThreshold??0;$("cardNumberSetting").value=d.cardNumber||"5022291602874214";$("cardHolderSetting").value=d.cardHolder||"اشرف دهقان"}}catch(e){$("shippingMessage").textContent="دریافت تنظیمات ناموفق بود: "+e.message}}
$("saveShippingSettings").onclick=async()=>{try{const shippingFee=Math.max(0,Number($("shippingFeeSetting").value||0)),freeShippingThreshold=Math.max(0,Number($("freeShippingSetting").value||0)),cardNumber=$("cardNumberSetting").value.replace(/\D/g,""),cardHolder=$("cardHolderSetting").value.trim();if(cardNumber.length!==16||!cardHolder)throw Error("شماره کارت ۱۶ رقمی و نام صاحب کارت را کامل وارد کن.");await setDoc(doc(db,"settings","store"),{shippingFee,freeShippingThreshold,cardNumber,cardHolder,updatedAt:serverTimestamp()},{merge:true});$("shippingMessage").textContent="تنظیمات ارسال ذخیره شد."}catch(e){$("shippingMessage").textContent="ذخیره ناموفق بود: "+e.message}};
async function loadCoupons(){try{const s=await getDocs(collection(db,"coupons"));const list=s.docs.map(d=>({id:d.id,...d.data()}));$("couponAdminList").innerHTML=list.map(c=>`<div class="admin-item"><span><b>${esc(c.code)}</b> · ${c.type==="percent"?Number(c.value)+"٪":money(c.value)} · ${c.active?"فعال":"غیرفعال"}</span><button class="danger" data-delete-coupon="${esc(c.id)}">حذف</button></div>`).join("")||"کدی ثبت نشده است.";document.querySelectorAll("[data-delete-coupon]").forEach(b=>b.onclick=async()=>{if(confirm("این کد حذف شود؟")){await deleteDoc(doc(db,"coupons",b.dataset.deleteCoupon));loadCoupons()}})}catch(e){$("couponAdminList").textContent="دریافت کدها ناموفق بود: "+e.message}}
$("saveCouponAdmin").onclick=async()=>{try{const code=$("couponCodeAdmin").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"");const type=$("couponTypeAdmin").value,value=Number($("couponValueAdmin").value);if(code.length<3||!Number.isFinite(value)||value<=0||(type==="percent"&&value>100))throw Error("کد و مقدار تخفیف معتبر وارد کن.");const endDate=$("couponEndAdmin").value||"";await addDoc(collection(db,"coupons"),{code,type,value,endDate,active:true,createdAt:serverTimestamp()});$("couponAdminMessage").textContent="کد تخفیف ثبت شد."; $("couponCodeAdmin").value="";$("couponValueAdmin").value="";loadCoupons()}catch(e){$("couponAdminMessage").textContent=e.message||"ثبت کد ناموفق بود."}};
function reportDate(o){return o.createdAt?.toDate?o.createdAt.toDate():o.createdAt?.seconds?new Date(o.createdAt.seconds*1000):new Date(o.createdAt||0)}
function renderFinancialReport(){const period=$("reportPeriod").value,cutoff=period==="all"?0:Date.now()-Number(period)*86400000;const list=orders.filter(o=>reportDate(o).getTime()>=cutoff);const paid=list.filter(o=>["paid","preparing","posted","completed"].includes(o.status));const sales=paid.reduce((s,o)=>s+Number(o.total||0),0);$("reportOrders").textContent=list.length.toLocaleString("fa-IR");$("reportSales").textContent=money(sales);$("reportAverage").textContent=money(paid.length?sales/paid.length:0);$("reportPending").textContent=list.filter(o=>(o.status||"pending")==="pending").length.toLocaleString("fa-IR")}
$("reportPeriod").onchange=renderFinancialReport;
async function loadBanners(){try{const s=await getDocs(collection(db,"banners"));const list=s.docs.map(d=>({id:d.id,...d.data()}));$("bannerList").innerHTML=list.map(b=>`<div class="admin-item"><span><b>${esc(b.title||"بدون عنوان")}</b><small> · ${b.active?"فعال":"غیرفعال"}</small></span><div><button type="button" data-edit-banner="${esc(b.id)}">ویرایش</button> <button type="button" class="danger" data-delete-banner="${esc(b.id)}">حذف</button></div></div>`).join("")||"هنوز بنری ثبت نشده است.";document.querySelectorAll("[data-edit-banner]").forEach(b=>b.onclick=()=>{const x=list.find(z=>z.id===b.dataset.editBanner);$("bannerId").value=x.id;$("bannerTitle").value=x.title||"";$("bannerSubtitle").value=x.subtitle||"";$("bannerImageUrl").value=x.imageUrl||"";$("bannerLinkUrl").value=x.linkUrl||"";$("bannerStart").value=x.startAt||"";$("bannerEnd").value=x.endAt||"";$("bannerPriority").value=x.priority||0;$("bannerActive").checked=x.active!==false;$("bannerMessage").textContent="بنر برای ویرایش بارگذاری شد."});document.querySelectorAll("[data-delete-banner]").forEach(b=>b.onclick=async()=>{if(confirm("این بنر حذف شود؟")){await deleteDoc(doc(db,"banners",b.dataset.deleteBanner));loadBanners()}})}catch(e){$("bannerMessage").textContent="دریافت بنرها ناموفق بود: "+e.message}}
$("resetBanner").onclick=()=>{["bannerId","bannerTitle","bannerSubtitle","bannerImageUrl","bannerLinkUrl","bannerStart","bannerEnd","bannerImageFile"].forEach(id=>$(id).value="");$("bannerPriority").value="0";$("bannerActive").checked=true};
$("saveBanner").onclick=async()=>{const b=$("saveBanner");b.disabled=true;try{const title=$("bannerTitle").value.trim();if(!title)throw Error("عنوان کمپین را وارد کن.");let imageUrl=$("bannerImageUrl").value.trim();const file=$("bannerImageFile").files[0];if(file){if(file.size>8*1024*1024||!file.type.startsWith("image/"))throw Error("تصویر باید کمتر از ۸ مگابایت باشد.");imageUrl=await uploadMediaFile(file,"image")}const data={title,subtitle:$("bannerSubtitle").value.trim(),imageUrl,linkUrl:$("bannerLinkUrl").value.trim()||"#allProducts",startAt:$("bannerStart").value,endAt:$("bannerEnd").value,priority:Number($("bannerPriority").value||0),active:$("bannerActive").checked,updatedAt:serverTimestamp()};if($("bannerId").value)await updateDoc(doc(db,"banners",$("bannerId").value),data);else{data.createdAt=serverTimestamp();await addDoc(collection(db,"banners"),data)}$("bannerMessage").textContent="بنر ذخیره شد."; $("resetBanner").click();loadBanners()}catch(e){$("bannerMessage").textContent=e.message||"ذخیره بنر ناموفق بود."}finally{b.disabled=false}};
async function loadPages(){try{const s=await getDoc(doc(db,"pages","siteContent"));if(s.exists()){const d=s.data();$("pageAbout").value=d.about||"";$("pageRules").value=d.rules||"";$("pageShipping").value=d.shipping||"";$("pageContact").value=d.contact||""}}catch(e){$("pagesMessage").textContent="دریافت محتوا ناموفق بود: "+e.message}}
$("savePages").onclick=async()=>{try{await setDoc(doc(db,"pages","siteContent"),{about:$("pageAbout").value.trim(),rules:$("pageRules").value.trim(),shipping:$("pageShipping").value.trim(),contact:$("pageContact").value.trim(),updatedAt:serverTimestamp()},{merge:true});$("pagesMessage").textContent="محتوای صفحات ذخیره شد."}catch(e){$("pagesMessage").textContent="ذخیره ناموفق بود: "+e.message}};

async function loadStockAlerts(){try{const s=await getDocs(collection(db,"stockAlerts"));const rows=s.docs.map(d=>({id:d.id,...d.data()}));$("stockAlerts").innerHTML=rows.length?rows.map(x=>'<div class="admin-item"><span>'+esc(x.productName||x.productId)+' · '+esc(x.email||"بدون ایمیل")+' · '+dateText(x.createdAt)+'</span><button class="danger" data-stock-delete="'+esc(x.id)+'">حذف</button></div>').join(""):"درخواستی ثبت نشده است.";document.querySelectorAll("[data-stock-delete]").forEach(b=>b.onclick=async()=>{await deleteDoc(doc(db,"stockAlerts",b.dataset.stockDelete));loadStockAlerts()})}catch(e){$("stockAlerts").textContent="دریافت درخواست‌ها ناموفق بود: "+e.message}}
$("refreshStockAlerts").onclick=loadStockAlerts;

window.__eloraAdminReady=true;


// Quick navigation: each row scrolls to its matching admin section.
(()=>{
 const items=[
  ["ثبت / ویرایش محصول","ثبت / ویرایش محصول"],
  ["نمای کلی فروشگاه","نمای کلی فروشگاه"],
  ["تنظیمات ارسال","تنظیمات ارسال"],
  ["کدهای تخفیف","مدیریت کدهای تخفیف"],
  ["باشگاه مشتریان","باشگاه مشتریان ELORA"],
  ["بنرها و کمپین‌ها","مدیریت بنرها و کمپین‌ها"],
  ["گزارش مالی","گزارش مالی دوره‌ای"],
  ["پشتیبانی مشتریان","مرکز پشتیبانی مشتریان"],
  ["درخواست‌های موجودی","درخواست‌های اطلاع از موجودی"],
  ["مدیریت دیدگاه‌ها","مدیریت دیدگاه‌ها"],
  ["پشتیبان‌گیری","پشتیبان‌گیری و بازیابی"],
  ["محتوای سایت","مدیریت محتوای سایت"],
  ["محصولات ثبت‌شده","محصولات ثبت‌شده"],
  ["مدیریت سفارش‌ها","مدیریت سفارش‌ها"]
 ];
 const dashboard=$("dashboard");
 if(!dashboard||dashboard.querySelector("#adminQuickNav"))return;
 const style=document.createElement("style");
 style.textContent="#adminQuickNav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#adminQuickNav button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:13px 15px;border:1px solid #e6e0d4;background:#f8f6f0;color:#263328;font:inherit;text-align:right;cursor:pointer;transition:background .2s,border-color .2s}#adminQuickNav button:active,#adminQuickNav button:focus{background:#e9eee5;border-color:#53634a;outline:none}#adminQuickNav button span:last-child{color:#78836f;font-size:18px}@media(max-width:650px){#adminQuickNav{grid-template-columns:1fr}}";
 document.head.append(style);
 const card=document.createElement("section");card.className="admin-card";card.id="adminQuickNavCard";
 const title=document.createElement("h2");title.textContent="دسترسی سریع به بخش‌ها";
 const note=document.createElement("p");note.className="muted";note.textContent="برای رفتن مستقیم به هر قسمت، روی ردیف آن بزن.";
 const nav=document.createElement("div");nav.id="adminQuickNav";
 for(const [label,heading] of items){
  const button=document.createElement("button");button.type="button";button.innerHTML="<span></span><span>↙</span>";button.firstElementChild.textContent=label;
  button.addEventListener("click",()=>{
   const target=[...dashboard.querySelectorAll("h2")].find(h=>h.textContent.trim()===heading);
   const section=target?.closest(".admin-card");
   if(section){section.scrollIntoView({behavior:"smooth",block:"start"});section.style.scrollMarginTop="18px"}
  });
  nav.append(button);
 }
 card.append(title,note,nav);
 const first=dashboard.querySelector(":scope > .admin-card");
 if(first)first.after(card);else dashboard.prepend(card);
})();
