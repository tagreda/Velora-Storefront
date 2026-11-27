/* Velora storefront — static frontend. Shared catalog/settings are read from JSON files. */
const CART_KEY = "velora_cart_v2";
const WISHLIST_KEY = "velora_wishlist_v1";
const $ = (id) => document.getElementById(id);
const assetUrl = (path) => path ? new URL(path, document.baseURI).href : "";
let data = { settings: {}, products: [] };
let cart = readJSON(CART_KEY, {});
let wishlist = new Set(readJSON(WISHLIST_KEY, []));
let activeCategory = "الكل";
let activeProduct = null;
let checkoutOrder = null;

function readJSON(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
}
function persistCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
function persistWishlist() { localStorage.setItem(WISHLIST_KEY, JSON.stringify([...wishlist])); }
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function money(value) { return `${Number(value || 0).toLocaleString("en-US")} ${escapeHtml(data.settings.currency || "ج.م")}`; }
function priceOf(product) { return Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price) ? Number(product.salePrice) : Number(product.price || 0); }
function toast(message) { const node = $("toast"); node.textContent = message; node.classList.add("show"); window.setTimeout(() => node.classList.remove("show"), 2800); }
function safeExternalUrl(value) { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } }
function productImage(product) {
  const src = product.image ? assetUrl(product.image) : "";
  return src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="placeholder-art" hidden>V</div>` : `<div class="placeholder-art">V</div>`;
}
function activeProducts() { return data.products.filter(p => p.available !== false); }
function renderCategories() {
  const categories = ["الكل", ...new Set(data.products.map(p => p.category).filter(Boolean))];
  $("categoryList").innerHTML = categories.map(c => `<button class="category-chip ${c === activeCategory ? "active" : ""}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  $("categoryList").querySelectorAll("[data-category]").forEach(button => button.addEventListener("click", () => { activeCategory = button.dataset.category; renderCategories(); renderProducts(); }));
}
function filteredProducts() {
  const query = $("searchInput").value.trim().toLocaleLowerCase("ar");
  const min = Number($("minPrice").value || 0), max = Number($("maxPrice").value || Infinity);
  const result = data.products.filter(p => (activeCategory === "الكل" || p.category === activeCategory) && priceOf(p) >= min && priceOf(p) <= max && (!query || [p.name,p.code,p.category,p.description].join(" ").toLocaleLowerCase("ar").includes(query)));
  const sort = $("sortSelect").value;
  if (sort === "low") result.sort((a,b) => priceOf(a)-priceOf(b));
  if (sort === "high") result.sort((a,b) => priceOf(b)-priceOf(a));
  if (sort === "name") result.sort((a,b) => a.name.localeCompare(b.name,"ar"));
  if (sort === "featured" && activeCategory === "الكل" && !query) result.sort((a,b) => Number(b.featured)-Number(a.featured));
  return result;
}
function renderProducts() {
  const products = filteredProducts();
  $("productTotal").textContent = `${products.length} منتج`;
  $("productGrid").innerHTML = products.map(p => {
    const oldPrice = priceOf(p) < Number(p.price) ? `<del>${money(p.price)}</del>` : "";
    const flags = [p.featured ? "اختيار مميز" : "", p.bestSeller ? "الأكثر مبيعًا" : "", p.newArrival ? "وصل حديثًا" : ""].filter(Boolean);
    return `<article class="product-card" data-id="${escapeHtml(p.id)}"><div class="product-image">${productImage(p)}<div class="product-actions"><button type="button" data-view="${escapeHtml(p.id)}">عرض سريع</button><button type="button" data-wish="${escapeHtml(p.id)}" class="wish-btn ${wishlist.has(p.id)?"is-wished":""}" aria-label="إضافة للمفضلة">${wishlist.has(p.id)?"♥":"♡"}</button></div>${flags.length?flags.map((flag,index)=>`<span class="featured-tag" style="top:${12+index*30}px">${escapeHtml(flag)}</span>`).join(""):""}${p.available===false?'<span class="featured-tag unavailable-tag">غير متاح</span>':""}</div><div class="product-info"><span class="product-code">${escapeHtml(p.code || "")}</span><h3>${escapeHtml(p.name)}</h3><div class="product-desc">${escapeHtml(p.description || "")}</div><div class="product-bottom"><span class="price">${money(priceOf(p))} ${oldPrice}</span><button class="quick-add" type="button" data-add="${escapeHtml(p.id)}" aria-label="إضافة للسلة" ${p.available===false?"disabled":""}>+</button></div></div></article>`;
  }).join("");
  $("emptyState").classList.toggle("hidden", products.length !== 0);
  $("productGrid").querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); addToCart(b.dataset.add); }));
  $("productGrid").querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); openProduct(b.dataset.view); }));
  $("productGrid").querySelectorAll("[data-wish]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); toggleWishlist(b.dataset.wish); }));
  $("productGrid").querySelectorAll(".product-card").forEach(card => card.addEventListener("click", e => { if (!e.target.closest("button")) openProduct(card.dataset.id); }));
}
function toggleWishlist(id) { wishlist.has(id) ? wishlist.delete(id) : wishlist.add(id); persistWishlist(); $("wishlistCount").textContent = wishlist.size; renderProducts(); toast(wishlist.has(id) ? "تمت الإضافة إلى المفضلة" : "تمت الإزالة من المفضلة"); }
function openWishlist() {
  $("wishlistItems").innerHTML = [...wishlist].map(id => data.products.find(p => p.id === id)).filter(Boolean).map(p => `<div class="wishlist-row"><b>${escapeHtml(p.name)}</b><span>${money(priceOf(p))}</span><button data-wish-view="${escapeHtml(p.id)}">عرض المنتج</button><button data-wish-remove="${escapeHtml(p.id)}">إزالة</button></div>`).join("") || '<p class="empty-state">قائمة المفضلة فارغة حاليًا.</p>';
  $("wishlistModal").classList.remove("hidden"); $("overlay").classList.remove("hidden");
  $("wishlistItems").querySelectorAll("[data-wish-view]").forEach(b => b.onclick = () => { closeWishlist(); openProduct(b.dataset.wishView); });
  $("wishlistItems").querySelectorAll("[data-wish-remove]").forEach(b => b.onclick = () => { toggleWishlist(b.dataset.wishRemove); openWishlist(); });
}
function closeWishlist() { $("wishlistModal").classList.add("hidden"); hideOverlayIfIdle(); }
function openProduct(id) {
  const p = data.products.find(x => x.id === id); if (!p) return; activeProduct = id;
  const gallery = [p.image, ...(p.gallery || [])].filter(Boolean);
  const related = data.products.filter(item => item.id !== p.id && item.category === p.category).slice(0,3);
  $("modalContent").innerHTML = `<div class="modal-product"><div class="product-image">${productImage(p)}</div><div><span class="product-code">${escapeHtml(p.code || "")}</span><h2>${escapeHtml(p.name)}</h2><p>${escapeHtml(p.description || "")}</p><h3 class="price">${money(priceOf(p))}</h3>${p.available===false?'<p>غير متاح حاليًا</p>':`<button class="primary-btn" id="modalAdd" type="button">إضافة إلى السلة</button>`}${gallery.length>1?`<div class="product-gallery">${gallery.map(src=>`<img src="${escapeHtml(assetUrl(src))}" alt="${escapeHtml(p.name)}" loading="lazy">`).join("")}</div>`:""}</div></div>${related.length?`<section class="related-products"><h3>منتجات من نفس المجموعة</h3><div>${related.map(item=>`<button type="button" data-related="${escapeHtml(item.id)}"><span>${escapeHtml(item.name)}</span><b>${money(priceOf(item))}</b></button>`).join("")}</div></section>`:""}`;
  $("productModal").classList.remove("hidden"); $("overlay").classList.remove("hidden");
  if ($("modalAdd")) $("modalAdd").onclick = () => { addToCart(id); closeModal(); };
  $("modalContent").querySelectorAll("[data-related]").forEach(button=>button.onclick=()=>openProduct(button.dataset.related));
}
function closeModal() { $("productModal").classList.add("hidden"); hideOverlayIfIdle(); }
function addToCart(id) { const p = data.products.find(x => x.id === id); if (!p || p.available === false) return toast("هذا المنتج غير متاح حاليًا"); cart[id] = (cart[id] || 0) + 1; persistCart(); renderCart(); toast("تمت إضافة المنتج إلى السلة"); }
function cartEntries() { return Object.entries(cart).filter(([id,q]) => Number(q)>0 && data.products.some(p => p.id === id)); }
function subtotal() { return cartEntries().reduce((sum,[id,q]) => sum + priceOf(data.products.find(p=>p.id===id))*Number(q), 0); }
function deliveryFee(amount=subtotal()) { const fee = Math.max(0, Number(data.settings.deliveryFee || 0)); const threshold = Number(data.settings.freeDeliveryThreshold || 0); return threshold > 0 && amount >= threshold ? 0 : fee; }
function renderCart() {
  const entries = cartEntries();
  $("cartCount").textContent = entries.reduce((sum,[,q]) => sum + Number(q), 0);
  $("cartTotal").textContent = money(subtotal());
  $("cartItems").innerHTML = entries.length ? entries.map(([id,q]) => { const p=data.products.find(x=>x.id===id); return `<div class="cart-row"><div><b>${escapeHtml(p.name)}</b><small>${money(priceOf(p))} · ${escapeHtml(p.code||"")}</small></div><div class="qty-controls"><button type="button" data-dec="${escapeHtml(id)}" aria-label="تقليل الكمية">−</button><b>${q}</b><button type="button" data-inc="${escapeHtml(id)}" aria-label="زيادة الكمية" ${p.available===false?"disabled":""}>+</button></div></div>`; }).join("") : '<div class="empty-state">السلة فارغة.. حان وقت اختيار المنتجات ✦</div>';
  $("cartItems").querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{const p=data.products.find(x=>x.id===b.dataset.inc);if(p?.available===false)return toast("المنتج غير متاح حاليًا");cart[b.dataset.inc]++;persistCart();renderCart();});
  $("cartItems").querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{const id=b.dataset.dec;cart[id]--;if(cart[id]<=0)delete cart[id];persistCart();renderCart();});
}
function openCart() { $("cartDrawer").classList.add("open"); $("overlay").classList.remove("hidden"); }
function closeCart() { $("cartDrawer").classList.remove("open"); hideOverlayIfIdle(); }
function hideOverlayIfIdle() { if ($("cartDrawer").classList.contains("open") || !$("productModal").classList.contains("hidden") || !$("wishlistModal").classList.contains("hidden") || !$("checkoutModal").classList.contains("hidden")) return; $("overlay").classList.add("hidden"); }
function openCheckout() {
  const entries=cartEntries(); if(!entries.length) return toast("السلة فارغة");
  const unavailable=entries.filter(([id])=>data.products.find(p=>p.id===id)?.available===false);
  if(unavailable.length) return toast("يوجد منتج في السلة غير متاح. حدّث السلة أولًا.");
  const sub=subtotal(), fee=deliveryFee(sub), total=sub+fee;
  $("checkoutSummary").innerHTML=`<div><span>قيمة المنتجات</span><b>${money(sub)}</b></div><div><span>التوصيل</span><b>${fee===0?"مجاني":money(fee)}</b></div><div class="grand-total"><span>الإجمالي النهائي</span><b>${money(total)}</b></div>`;
  $("checkoutModal").classList.remove("hidden"); $("overlay").classList.remove("hidden");
}
function closeCheckout() { $("checkoutModal").classList.add("hidden"); hideOverlayIfIdle(); }
function makeOrderReference() { const date=new Date(); const stamp=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join(""); const random=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0,5); return `VL-${stamp}-${random}`; }
function submitCheckout(event) {
  event.preventDefault();
  const form=event.currentTarget; if(!form.reportValidity()) return;
  const whatsapp=String(data.settings.whatsapp||"").replace(/\D/g,"");
  if(!/^\d{10,15}$/.test(whatsapp)) return toast("رقم واتساب المتجر غير مضبوط. يرجى التواصل مع المتجر.");
  const entries=cartEntries(); if(!entries.length) return toast("السلة فارغة");
  const stale=entries.filter(([id])=>{const p=data.products.find(x=>x.id===id);return !p || p.available===false;});
  if(stale.length) return toast("أحد المنتجات لم يعد متاحًا. أعد مراجعة السلة.");
  const name=$("customerName").value.trim(), phone=$("customerPhone").value.trim(), governorate=$("customerGovernorate").value.trim(), city=$("customerCity").value.trim(), address=$("customerAddress").value.trim(), notes=$("customerNotes").value.trim();
  const customerDigits=phone.replace(/\D/g,""); if(customerDigits.length<8 || customerDigits.length>15) return toast("يرجى إدخال رقم هاتف صحيح من 8 إلى 15 رقمًا.");
  const sub=subtotal(), fee=deliveryFee(sub), total=sub+fee, reference=makeOrderReference();
  const lines=entries.map(([id,q])=>{const p=data.products.find(x=>x.id===id);return `• ${p.name} (${p.code||"بدون كود"})\n  الكمية: ${q} × ${money(priceOf(p))} = ${money(priceOf(p)*q)}`;});
  const message=[`طلب جديد من ${data.settings.storeName||"Velora"}`,`رقم الطلب: ${reference}`,"",`اسم العميل: ${name}`,`رقم واتساب العميل: ${phone}`,`العنوان: ${governorate} - ${city} - ${address}`,"","المنتجات:",...lines,"",`المجموع الفرعي: ${money(sub)}`,`رسوم التوصيل: ${fee===0?"مجاني":money(fee)}`,`الإجمالي النهائي: ${money(total)}`,notes?`ملاحظات: ${notes}`:"", "", "يرجى مراجعة التوافر وتأكيد الطلب."].filter(Boolean).join("\n");
  const url=`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
  const opened=window.open(url,"_blank");
  if(opened) opened.opener=null;
  if(!opened) { toast("تعذر فتح واتساب. اسمح بالنوافذ المنبثقة وحاول مجددًا."); return; }
  checkoutOrder=reference;
  $("checkoutModal").innerHTML=`<button class="close-btn modal-close" id="checkoutCloseDone" type="button" aria-label="إغلاق">×</button><h2>تم تجهيز رسالة الطلب</h2><p>رقم الطلب: <strong>${escapeHtml(reference)}</strong></p><p>تم فتح واتساب برسالة الطلب. الطلب <strong>قيد التأكيد</strong> حتى يراجع المتجر التفاصيل ويؤكد التوافر والسعر.</p><button class="primary-btn full" id="finishOrder" type="button">حسنًا</button>`;
  $("checkoutCloseDone").onclick=finishCheckout; $("finishOrder").onclick=finishCheckout;
}
function finishCheckout() { closeCheckout(); toast("تم تجهيز الرسالة. أرسلها من واتساب وانتظر تأكيد المتجر."); }
function applySettings() {
  const announcement=data.settings.announcement;
  if(announcement) { const heroP=document.querySelector(".hero-copy p"); if(heroP) heroP.textContent=announcement; }
  const contact=$("footerContact"); if(contact) contact.title=data.settings.openingHours||"";
  const instagram=safeExternalUrl(data.settings.instagram); const facebook=safeExternalUrl(data.settings.facebook);
  const footerArea=document.querySelector(".footer-links > div:last-child");
  if(footerArea) {
    if(data.settings.contactPhone) footerArea.insertAdjacentHTML("beforeend",`<span>هاتف التواصل: ${escapeHtml(data.settings.contactPhone)}</span>`);
    if(data.settings.openingHours) footerArea.insertAdjacentHTML("beforeend",`<span>مواعيد العمل: ${escapeHtml(data.settings.openingHours)}</span>`);
    if(instagram) footerArea.insertAdjacentHTML("beforeend",`<a href="${escapeHtml(instagram)}" target="_blank" rel="noopener">Instagram</a>`);
    if(facebook) footerArea.insertAdjacentHTML("beforeend",`<a href="${escapeHtml(facebook)}" target="_blank" rel="noopener">Facebook</a>`);
  }
}
function refresh() { renderCategories(); renderProducts(); renderCart(); $("wishlistCount").textContent=wishlist.size; }
function wireEvents() {
  $("searchInput").addEventListener("input",()=>{ $("headerSearch").value=$("searchInput").value; renderProducts(); });
  $("headerSearch").addEventListener("input",()=>{ $("searchInput").value=$("headerSearch").value; renderProducts(); });
  $("sortSelect").addEventListener("change",renderProducts); $("applyFilters").onclick=renderProducts;
  $("clearFilters").onclick=()=>{ $("minPrice").value="";$("maxPrice").value="";$("searchInput").value="";$("headerSearch").value="";activeCategory="الكل";renderCategories();renderProducts(); };
  document.querySelectorAll(".category-feature").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;renderCategories();renderProducts();document.querySelector("#catalog").scrollIntoView({behavior:"smooth"});});
  $("wishlistOpen").onclick=openWishlist;$("wishlistClose").onclick=closeWishlist;$("cartOpen").onclick=openCart;$("cartClose").onclick=closeCart;
  $("overlay").onclick=()=>{closeCart();closeModal();closeWishlist();closeCheckout();};$("modalClose").onclick=closeModal;
  $("checkoutBtn").onclick=openCheckout;$("checkoutClose").onclick=closeCheckout;$("checkoutForm").onsubmit=submitCheckout;
  $("footerContact").onclick=()=>{const phone=String(data.settings.whatsapp||"").replace(/\D/g,"");if(phone){const waWindow=window.open(`https://wa.me/${phone}`,"_blank");if(waWindow)waWindow.opener=null;}else{toast("سيتم إضافة رقم التواصل قريبًا.");}};
  $("newsletterForm").onsubmit=e=>{e.preventDefault();toast("شكرًا لاهتمامك بـ Velora! الاشتراك البريدي غير مفعّل في النسخة الثابتة.");e.target.reset();};
  $("menuOpen").onclick=()=>document.querySelector("#catalog").scrollIntoView({behavior:"smooth"});
}
async function init() {
  try {
    const [productsResponse,settingsResponse]=await Promise.all([fetch(assetUrl("data/products.json"),{cache:"no-store"}),fetch(assetUrl("data/settings.json"),{cache:"no-store"})]);
    if(!productsResponse.ok || !settingsResponse.ok) throw new Error("تعذر تحميل بيانات المتجر");
    const [productsData,settings]=await Promise.all([productsResponse.json(),settingsResponse.json()]);
    if(!Array.isArray(productsData.products)) throw new Error("ملف المنتجات غير صالح");
    data={products:productsData.products,settings};
    applySettings();wireEvents();refresh();
  } catch(error) {
    console.error(error); $("productGrid").innerHTML='<div class="empty-state">تعذر تحميل الكتالوج. حدّث الصفحة أو حاول لاحقًا.</div>';
    $("productTotal").textContent="تعذر تحميل المنتجات";
  }
  $("year").textContent=new Date().getFullYear();
}
init();
