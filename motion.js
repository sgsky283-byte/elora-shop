(()=>{"use strict";
const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const progress=document.createElement("div");progress.className="motion-progress";progress.setAttribute("aria-hidden","true");progress.innerHTML="<span></span>";document.body.append(progress);
const bar=$("span",progress),top=document.createElement("button");top.className="motion-top";top.type="button";top.setAttribute("aria-label","بازگشت به بالای صفحه");top.textContent="↑";document.body.append(top);
top.addEventListener("click",()=>window.scrollTo({top:0,behavior:reduce?"auto":"smooth"}));
let ticking=false;
function onScroll(){if(ticking)return;ticking=true;requestAnimationFrame(()=>{const max=document.documentElement.scrollHeight-innerHeight,ratio=max>0?scrollY/max:0;bar.style.width=(ratio*100)+"%";top.classList.toggle("visible",scrollY>520);const header=$(".site-header");if(header)header.classList.toggle("is-scrolled",scrollY>12);ticking=false})}
window.addEventListener("scroll",onScroll,{passive:true});window.addEventListener("resize",onScroll,{passive:true});onScroll();
const selector=".hero-copy,.hero-art,.section-heading,.category-tile,.product-card,.editorial-art,.editorial-copy,.newsletter,.about-section,.policy-section,.track-card,.account-panel,.admin-card,.order-card,.compare-table-wrap";
const seen=new WeakSet();
const observer=("IntersectionObserver"in window)?new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.12,rootMargin:"0px 0px -35px 0px"}):null;
function prepare(root=document){const targets=[];if(root.nodeType===1&&root.matches(selector))targets.push(root);if(root.querySelectorAll)targets.push(...$$(selector,root));targets.forEach((el,i)=>{if(seen.has(el))return;seen.add(el);if(reduce||!observer){el.classList.add("is-visible");return}el.classList.add("motion-reveal");if(el.matches(".category-tile,.product-card"))el.style.setProperty("--motion-delay",(i%4)*65+"ms");if(el.matches(".hero-art,.editorial-art"))el.dataset.motion="fade";observer.observe(el)})}
prepare();
if(observer&&"MutationObserver"in window){const watch=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)prepare(node)})));watch.observe(document.body,{childList:true,subtree:true})}
if(!reduce&&window.matchMedia("(hover:hover) and (pointer:fine)").matches){let active=null;document.addEventListener("pointermove",e=>{const card=e.target.closest?.(".product-card");if(active&&active!==card)active.style.removeProperty("transform");active=card;if(!card)return;const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.transform="translateY(-7px) rotateX("+(-y*2.2)+"deg) rotateY("+(x*2.2)+"deg)"},{passive:true});document.addEventListener("pointerout",e=>{if(active&&!e.relatedTarget?.closest?.(".product-card")){active.style.removeProperty("transform");active=null}},{passive:true})}
document.documentElement.classList.add("motion-ready");
})();