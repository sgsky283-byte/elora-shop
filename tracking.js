import {db} from "./firebase-config.js";
import {doc,getDoc} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const $=id=>document.getElementById(id);
const initialOrder=new URLSearchParams(location.search).get("order");if(initialOrder)$("orderNumber").value=initialOrder;
const labels={pending:"سفارش ثبت شده",paid:"پرداخت تأیید شده",preparing:"در حال آماده‌سازی",posted:"تحویل به پست",completed:"تحویل سفارش تکمیل شده",cancelled:"سفارش لغو شده"};
const steps=["pending","paid","preparing","posted","completed"];
$("trackForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const id=$("orderNumber").value.trim().toUpperCase();
 $("trackMessage").textContent="در حال بررسی سفارش…";
 $("trackResult").hidden=true;
 try{
  const snap=await getDoc(doc(db,"orderTracking",id));
  if(!snap.exists())throw new Error("سفارشی با این شماره پیدا نشد. شماره را دوباره بررسی کن.");
  const data=snap.data(),status=data.status||"pending",index=steps.indexOf(status);
  const progress=steps.map((key,i)=>'<div class="track-step '+(status==="cancelled"?"":(index>=i?"done":""))+'">'+labels[key]+'</div>').join("");
  $("trackResult").innerHTML='<div class="track-status">'+(labels[status]||"وضعیت: "+status)+'</div><div class="track-meta"><div><small>شماره سفارش</small><b dir="ltr">'+escapeHtml(data.orderNumber||id)+'</b></div><div><small>کد رهگیری پستی</small><b dir="ltr">'+(data.trackingCode?escapeHtml(data.trackingCode):"هنوز ثبت نشده")+'</b></div></div><div class="track-steps">'+progress+'</div><p class="muted">این صفحه فقط وضعیت سفارش و کد رهگیری را نمایش می‌دهد؛ اطلاعات شخصی مشتری نمایش داده نمی‌شود.</p>';
  $("trackResult").hidden=false;$("trackMessage").textContent="";
 }catch(err){$("trackMessage").textContent=err.message||"دریافت اطلاعات سفارش ممکن نشد.";$("trackMessage").className="track-error"}
});
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
