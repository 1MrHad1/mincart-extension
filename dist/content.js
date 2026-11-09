"use strict";(()=>{function v(t){let n=String(t).trim(),e=/^(\d+)(?:\.(\d{1,2}))?$/.exec(n);if(!e)return NaN;let o=Number(e[1]),r=(e[2]??"0").padEnd(2,"0");return o*100+Number(r)}function C(t){return Math.round(t)}function f(t,n="\u20B9"){let e=t<0?"-":"",o=Math.abs(t),r=tt(Math.floor(o/100)),a=o%100,c=a===0?"":`.${String(a).padStart(2,"0")}`;return`${e}${n}${r}${c}`}function tt(t){let n=String(t);if(n.length<=3)return n;let e=n.slice(-3),o=n.slice(0,-3),r=[];for(;o.length>2;)r.unshift(o.slice(-2)),o=o.slice(0,-2);return o&&r.unshift(o),`${r.join(",")},${e}`}function A(t){let n=t.replace(/[,\s₹]/g,"");if(!n)return null;let e=v(n);return Number.isFinite(e)?e:null}function H(t,n){if(n<t.thresholdMinor)return 0;let e=t.kind==="flat"?t.flatMinor??0:Math.floor(n*(t.percent??0)/100),o=t.capMinor??0,r=o>0?Math.min(e,o):e;return Math.min(r,n)}function z(t,n){return n-H(t,n)}function O(t){return`${t.kind==="flat"?`${f(t.flatMinor??0)} off`:t.capMinor&&t.capMinor>0?`${t.percent}% off up to ${f(t.capMinor)}`:`${t.percent}% off`} above ${f(t.thresholdMinor)}`}function B(t){let{gapMinor:n,maxPerPrice:e=3,maxItems:o=6,alternatives:r=4}=t;if(n<=0)return[{totalMinor:0,overshootMinor:0,slots:[],count:0}];let a=[...new Set(t.pricesMinor.filter(m=>m>0))].sort((m,x)=>m-x);if(a.length===0)return[];let c=a.reduce((m,x)=>et(m,x)),u=a[a.length-1],s=Math.ceil(n/c),p=Math.ceil(u/c)+Math.ceil(u*2/c),l=s+p;if((l+1)*a.length>4e6)return[];let h=new Int32Array(l+1).fill(1073741824);h[0]=0;let j=a.map(()=>new Int16Array(l+1));for(let m=0;m<a.length;m++){let x=a[m]/c,Q=j[m],P=Int32Array.from(h);for(let k=0;k<=l;k++){let q=h[k];if(!(q>=1073741824))for(let y=1;y<=e;y++){let E=k+x*y;if(E>l)break;let L=q+y;if(L>o)break;L<P[E]&&(P[E]=L,Q[E]=y)}}h.set(P)}let $=[];for(let m=s;m<=l&&$.length<r;m++)h[m]>=1073741824||$.push(nt(m,c,a,j,n));return $}function nt(t,n,e,o,r){let a=[],c=t,u=0;for(let p=e.length-1;p>=0;p--){let l=o[p][c];l>0&&(a.unshift({priceMinor:e[p],qty:l}),u+=l,c-=e[p]/n*l)}let s=t*n;return{totalMinor:s,overshootMinor:s-r,slots:a,count:u}}function et(t,n){for(;n!==0;){let e=t%n;t=n,n=e}return t}function V(){return window.Shopify?!0:document.querySelector('script[src*="cdn.shopify.com"]')!==null}async function I(){let t=await fetch("/cart.js",{headers:{Accept:"application/json"},credentials:"same-origin"});if(!t.ok)throw new Error(`cart.js returned ${t.status}`);let n=await t.json();return{lines:(n.items??[]).map(e=>({variantId:e.id,productTitle:e.product_title,variantTitle:e.variant_title??null,quantity:e.quantity,unitMinor:C(e.price),lineMinor:C(e.line_price),url:e.url,image:e.image??null})),subtotalMinor:C(n.items_subtotal_price??n.total_price??0),currency:n.currency??"INR",itemCount:n.item_count??0}}async function D(t=12,n){let e=[];for(let o=1;o<=t;o++){let r=await fetch(`/products.json?limit=250&page=${o}`,{headers:{Accept:"application/json"},credentials:"same-origin"});if(!r.ok)break;let c=(await r.json()).products??[];if(c.length===0)break;for(let u of c){let s=u.images?.[0]?.src??null;for(let p of u.variants??[]){let l=v(p.price);!Number.isFinite(l)||l<=0||e.push({variantId:p.id,productId:u.id,title:u.title,variantTitle:p.title==="Default Title"?null:p.title,priceMinor:l,handle:u.handle,image:p.featured_image?.src??s,productType:u.product_type??"",available:p.available!==!1})}}if(n?.(e.length),c.length<250)break}return e.filter(o=>o.available)}async function U(t){let n=await fetch("/cart/add.js",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},credentials:"same-origin",body:JSON.stringify({items:t.map(e=>({id:e.variantId,quantity:e.quantity}))})});if(!n.ok){let e=await n.json().catch(()=>null);throw new Error(e?.description??e?.message??`add to cart failed (${n.status})`)}return I()}function _(t){let n=new Map;for(let e of t){let o=n.get(e.priceMinor);o?o.push(e):n.set(e.priceMinor,[e])}return n}var M=String.raw`(?:₹|rs\.?|inr)?\s*([\d][\d,]{2,})`,ot=[new RegExp(String.raw`(?:above|over|across|on orders? (?:above|over|of)|min(?:imum)?(?:\s+(?:order|cart|purchase))?(?:\s+value)?(?:\s+of)?)\s*${M}`,"i"),new RegExp(String.raw`${M}\s*(?:&|and)?\s*(?:above|over|\+)`,"i"),new RegExp(String.raw`shop\s+(?:for\s+)?${M}`,"i")],rt=/(\d{1,2})\s*%\s*off/i,it=new RegExp(String.raw`flat\s*${M}\s*off`,"i"),at=new RegExp(String.raw`up\s*to\s*${M}`,"i"),st=/\b(?:use\s+)?code[:\s]+([A-Z0-9][A-Z0-9_-]{2,19})\b/;function ct(){return(document.body?.innerText??"").split(/[\n.!|•]+/).map(n=>n.trim()).filter(n=>n.length>8&&n.length<180).filter(n=>/off|discount|code|above|minimum|min\.|flat|save/i.test(n)).slice(0,400)}function Y(){let t=[],n=new Set;for(let e of ct()){let o=pt(e);if(o===null)continue;let r=rt.exec(e),a=it.exec(e);if(!r&&!a)continue;let c=at.exec(e),u=st.exec(e.toUpperCase()),s=r?{code:u?.[1]??"OFFER",thresholdMinor:o,kind:"percent",percent:Number(r[1]),...c?{capMinor:N(c[1])}:{}}:{code:u?.[1]??"OFFER",thresholdMinor:o,kind:"flat",flatMinor:N(a[1])};if((s.kind==="flat"?s.flatMinor??0:0)>=o||s.kind==="percent"&&(s.percent??0)>90)continue;let l=`${s.kind}:${s.thresholdMinor}:${s.percent??s.flatMinor}`;if(!n.has(l)&&(n.add(l),t.push({coupon:s,evidence:e}),t.length>=6))break}return t}function pt(t){for(let n of ot){let e=n.exec(t);if(e?.[1]){let o=N(e[1]);if(o>=1e4)return o}}return null}function N(t){return v(t.replace(/,/g,""))}var K=`
:host { all: initial; }
* { box-sizing: border-box; margin: 0; padding: 0; }

.panel {
  position: fixed;
  top: 16px;
  right: 16px;
  width: 384px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #18181b;
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0,0,0,.16);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  z-index: 2147483647;
  overflow: hidden;
}

@media (prefers-color-scheme: dark) {
  .panel { background: #141417; color: #fafafa; border-color: #2a2a30; }
  .sub, .muted { color: #a6a6b0 !important; }
  .card, .field input, .field select { background: #1c1c21 !important; border-color: #2a2a30 !important; color: #fafafa !important; }
  .chip { background: #1c1c21 !important; border-color: #2a2a30 !important; color: #a6a6b0 !important; }
  .rule { background: #2a2a30 !important; }
  .ghost { color: #a6a6b0 !important; }
}

.head { display: flex; align-items: center; gap: 8px; padding: 14px 14px 10px 16px; }
.brand { font-weight: 650; letter-spacing: -.2px; font-size: 15px; }
.spacer { flex: 1; }
.icon-btn {
  width: 32px; height: 32px; border: 0; border-radius: 8px;
  background: transparent; color: inherit; cursor: pointer;
  font-size: 17px; line-height: 1; opacity: .55;
}
.icon-btn:hover { opacity: 1; background: rgba(127,127,127,.12); }

.body { overflow-y: auto; padding: 0 16px 16px; }

.label { font-size: 10.5px; font-weight: 650; letter-spacing: .85px; text-transform: uppercase; color: #52525b; margin: 18px 0 8px; }
.sub { color: #52525b; font-size: 13px; }
.muted { color: #52525b; }
.money { font-variant-numeric: tabular-nums; font-weight: 560; }
.big { font-size: 27px; font-weight: 650; letter-spacing: -.7px; font-variant-numeric: tabular-nums; }
.good { color: #166534; }
.bad { color: #b91c1c; }
.rule { height: 1px; background: #e4e4e7; margin: 14px 0; border: 0; }

.card { border: 1px solid #e4e4e7; border-radius: 12px; padding: 12px; background: #fff; }
.card + .card { margin-top: 10px; }
.card.picked { border-color: #1d4ed8; box-shadow: 0 0 0 1px #1d4ed8; }
.card.tappable { cursor: pointer; }

.row { display: flex; align-items: center; gap: 10px; }
.row.between { justify-content: space-between; }
.col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.grow { flex: 1; min-width: 0; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.chip {
  border: 1px solid #e4e4e7; background: #f7f7f8; color: #52525b;
  border-radius: 999px; padding: 5px 10px; font-size: 12px; cursor: pointer;
  font-family: inherit; text-align: left;
}
.chip:hover { border-color: #1d4ed8; color: #1d4ed8; }

.field { display: flex; flex-direction: column; gap: 5px; }
.field > span { font-size: 12px; font-weight: 550; }
.field input, .field select {
  font: inherit; font-size: 13.5px; color: inherit;
  padding: 8px 10px; border: 1px solid #e4e4e7; border-radius: 9px;
  background: #fff; width: 100%; font-family: inherit;
}
.field input:focus, .field select:focus { outline: 2px solid #1d4ed8; outline-offset: -1px; border-color: #1d4ed8; }

.btn {
  font: inherit; font-size: 14px; font-weight: 600; font-family: inherit;
  border: 0; border-radius: 10px; padding: 0 16px; min-height: 44px;
  background: #1d4ed8; color: #fff; cursor: pointer; width: 100%;
}
.btn:hover { background: #1a43bd; }
.btn[disabled] { opacity: .45; cursor: default; }
.btn.quiet { background: transparent; color: #1d4ed8; min-height: 36px; font-size: 13px; }
.btn.quiet:hover { background: rgba(29,78,216,.08); }

.ghost { font-size: 12.5px; color: #52525b; }
.thumb { width: 38px; height: 46px; border-radius: 6px; object-fit: cover; background: #f1f1f3; flex: none; }
.pick { display: flex; align-items: center; gap: 9px; padding: 7px 0; }
.pick select { font-size: 13px; padding: 6px 8px; }

.banner { border-radius: 10px; padding: 10px 12px; font-size: 13px; }
.banner.ok { background: rgba(22,101,52,.09); border-left: 3px solid #166534; }
.banner.warn { background: rgba(133,77,14,.09); border-left: 3px solid #854d0e; }
.banner.err { background: rgba(185,28,28,.09); border-left: 3px solid #b91c1c; }

.spin { display: inline-block; width: 13px; height: 13px; border: 2px solid rgba(127,127,127,.3); border-top-color: #1d4ed8; border-radius: 50%; animation: spin .7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }
`;var F="mincart-root",i={cart:null,catalogue:[],suggestions:[],coupon:null,plans:[],chosenPlan:0,picks:[],status:"loading",error:null},S=null;async function W(){let t=document.getElementById(F);if(t){t.remove();return}let n=document.createElement("div");n.id=F,S=n.attachShadow({mode:"open"});let e=document.createElement("style");if(e.textContent=K,S.append(e,document.createElement("div")),document.documentElement.append(n),b(),!V()){i.status="ready",i.error="This does not look like a Shopify store, so there is no cart or catalogue to read. It works on any Shopify storefront.",b();return}try{let[o,r]=await Promise.all([I(),D()]);i.cart=o,i.catalogue=r,i.suggestions=Y(),i.coupon=i.suggestions[0]?.coupon??null,i.status="ready",w()}catch(o){i.status="ready",i.error=o instanceof Error?o.message:String(o)}b()}function w(){let{cart:t,coupon:n,catalogue:e}=i;if(i.plans=[],i.chosenPlan=0,i.picks=[],!t||!n)return;let o=n.thresholdMinor-t.subtotalMinor;o<=0||(i.plans=B({gapMinor:o,pricesMinor:e.map(r=>r.priceMinor),alternatives:4}),G(0))}function G(t){i.chosenPlan=t;let n=i.plans[t];if(i.picks=[],!n)return;let e=_(i.catalogue);for(let o of n.slots){let r=e.get(o.priceMinor)??[];for(let a=0;a<o.qty;a++)i.picks.push(r[a%Math.max(r.length,1)]?.variantId??0)}}function lt(){let t=i.plans[i.chosenPlan];if(!t)return[];let n=_(i.catalogue),e=[];for(let o of t.slots){let r=(n.get(o.priceMinor)??[]).slice(0,60);for(let a=0;a<o.qty;a++)e.push({priceMinor:o.priceMinor,options:r})}return e}function b(){if(!S)return;let t=S.lastElementChild;t.innerHTML="",t.append(dt())}function dt(){let t=d("div","panel");t.append(ut());let n=d("div","body");if(t.append(n),i.status==="loading")return n.append(ft()),t;if(i.error)return n.append(T("err",i.error)),t;if(n.append(mt()),n.append(gt()),!i.coupon)return n.append(X("Set the offer above and it will work out the cheapest way to reach it.")),t;let e=i.cart,o=i.coupon.thresholdMinor-e.subtotalMinor;return o<=0?(n.append(T("ok",`Your cart already clears ${f(i.coupon.thresholdMinor)}. Adding anything else only costs you more.`)),t):(n.append(X(`${f(o)} short. Cheapest ways to clear it, nearest first.`)),n.append(bt()),t)}function ut(){let t=d("div","head"),n=d("div","brand");n.textContent="MinCart";let e=d("button","icon-btn");return e.textContent="\xD7",e.title="Close",e.setAttribute("aria-label","Close MinCart"),e.onclick=()=>document.getElementById(F)?.remove(),t.append(n,d("div","spacer"),e),t}function ft(){let t=d("div","row");return t.style.padding="18px 0",t.append(d("span","spin"),g("span","sub","Reading the cart and the catalogue")),t}function mt(){let t=i.cart,n=d("div");n.append(R("Your cart"));let e=d("div","card"),o=d("div","row between");return o.append(g("div","sub",t.itemCount===0?"Empty":`${t.itemCount} ${t.itemCount===1?"item":"items"} \xB7 ${i.catalogue.length} products in store`),g("div","money",f(t.subtotalMinor))),e.append(o),n.append(e),n}function gt(){let t=d("div");if(t.append(R("The offer")),i.suggestions.length>0){let r=d("div","wrap");r.style.marginBottom="10px";for(let a of i.suggestions.slice(0,4)){let c=d("button","chip");c.textContent=O(a.coupon),c.title=`Found on this page: "${a.evidence}"`,c.onclick=()=>{i.coupon={...a.coupon},w(),b()},r.append(c)}t.append(r)}let n=i.coupon??{code:"",thresholdMinor:0,kind:"percent",percent:20},e=d("div","card"),o=d("div","row");return o.style.alignItems="flex-end",o.append(Z("Spend at least",J(n.thresholdMinor),r=>{let a=A(r);i.coupon={...n,thresholdMinor:a??0},w(),b()}),vt("Type",n.kind,[["percent","% off"],["flat","Flat off"]],r=>{i.coupon={...n,kind:r},w(),b()}),Z(n.kind==="percent"?"Percent":"Amount",n.kind==="percent"?String(n.percent??0):J(n.flatMinor??0),r=>{i.coupon=n.kind==="percent"?{...n,percent:Number(r)||0}:{...n,flatMinor:A(r)??0},w(),b()})),e.append(o),t.append(e),t}function bt(){let t=d("div");return i.plans.length===0?(t.append(T("warn","Nothing in this catalogue reaches that minimum within a sensible number of items. Check the amount, or the offer may need more than this store sells.")),t):(i.plans.forEach((n,e)=>{t.append(ht(n,e))}),t.append(d("hr","rule")),t.append(xt()),t.append(yt()),t)}function ht(t,n){let e=i.cart,o=i.coupon,r=n===i.chosenPlan,a=e.subtotalMinor+t.totalMinor,c=z(o,a),u=e.subtotalMinor-c,s=d("div",`card tappable${r?" picked":""}`);s.onclick=()=>{G(n),b()};let p=d("div","row between");p.append(g("div","col","")),p.firstElementChild.append(g("div","money",`Add ${f(t.totalMinor)}`),g("div","sub",`${t.count} ${t.count===1?"item":"items"} \xB7 `+(t.overshootMinor===0?"lands exactly on it":`${f(t.overshootMinor)} over`))),p.append(g("div","big",f(c))),s.append(p);let l=d("div","sub");if(l.style.marginTop="8px",u>0?(l.className="sub good",l.textContent=`You get ${t.count} more ${t.count===1?"item":"items"} and pay ${f(u)} less than the ${f(e.subtotalMinor)} you would pay now.`):(l.className="sub bad",l.textContent=`Costs ${f(-u)} more than just paying ${f(e.subtotalMinor)} for what you have.`),s.append(l),r){let h=d("div","ghost");h.style.marginTop="8px",h.textContent=`${f(a)} subtotal, less ${f(H(o,a))} from ${o.code||"the code"}.`,s.append(h)}return s}function xt(){let t=d("div");return t.append(R("Which ones")),lt().forEach((e,o)=>{let r=d("div","pick"),a=i.catalogue.find(p=>p.variantId===i.picks[o]),c=document.createElement("img");c.className="thumb",c.alt="",a?.image&&(c.src=a.image),r.append(c);let u=d("div","grow"),s=document.createElement("select");for(let p of e.options){let l=document.createElement("option");l.value=String(p.variantId),l.textContent=p.variantTitle?`${p.title} (${p.variantTitle})`:p.title,p.variantId===i.picks[o]&&(l.selected=!0),s.append(l)}s.onchange=()=>{i.picks[o]=Number(s.value),b()},s.onclick=p=>p.stopPropagation(),u.append(s),u.append(g("div","ghost",`${f(e.priceMinor)} \xB7 ${e.options.length} to choose from`)),r.append(u),t.append(r)}),t}function yt(){let t=d("div");if(t.style.marginTop="12px",i.status==="added")return t.append(T("ok",`Added. Your cart is now ${f(i.cart.subtotalMinor)}. Apply ${i.coupon?.code||"the code"} at checkout.`)),t;let n=d("button","btn"),e=i.status==="adding";return n.disabled=e||i.picks.length===0,n.textContent=e?"Adding":"Add these to the cart",n.onclick=async()=>{i.status="adding",i.error=null,b();try{let o=new Map;for(let r of i.picks)o.set(r,(o.get(r)??0)+1);i.cart=await U([...o].map(([r,a])=>({variantId:r,quantity:a}))),i.status="added"}catch(o){i.status="ready",i.error=o instanceof Error?o.message:String(o)}b()},t.append(n),t}function d(t,n=""){let e=document.createElement(t);return n&&(e.className=n),e}function g(t,n,e){let o=d(t,n);return o.textContent=e,o}function R(t){return g("div","label",t)}function X(t){let n=g("div","sub",t);return n.style.margin="14px 0 10px",n}function T(t,n){let e=g("div",`banner ${t}`,n);return e.style.marginTop="14px",e}function Z(t,n,e){let o=d("label","field grow");o.append(g("span","",t));let r=document.createElement("input");return r.value=n,r.inputMode="decimal",r.onchange=()=>e(r.value),r.onclick=a=>a.stopPropagation(),o.append(r),o}function vt(t,n,e,o){let r=d("label","field");r.style.width="104px",r.append(g("span","",t));let a=document.createElement("select");for(let[c,u]of e){let s=document.createElement("option");s.value=c,s.textContent=u,c===n&&(s.selected=!0),a.append(s)}return a.onchange=()=>o(a.value),r.append(a),r}function J(t){return t?String(Math.round(t/100)):""}W();})();
