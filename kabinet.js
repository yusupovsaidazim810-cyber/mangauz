const $ = id => document.getElementById(id);
const fmt = n => Number(n || 0).toLocaleString("uz-UZ");

// ── STORAGE ──
const USERS_KEY = "mangauz_users";
const ORDERS_KEY = "mangauz_orders";
const SESSION_LS = "mangauz_session";
const SESSION_SS = "mangauz_session";
const THEME_KEY = "mangauz_theme";

function getUsers() { try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; } }
function saveUsers(u) { localStorage.setItem(USERS_KEY, JSON.stringify(u)); }
function getOrders() { try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch { return []; } }
function getUserOrders(uid) { return getOrders().filter(o => o.userId === uid); }
function getWishlist(uid) { try { return JSON.parse(localStorage.getItem("wl_" + uid)) || []; } catch { return []; } }
function saveWishlist(uid, list) { localStorage.setItem("wl_" + uid, JSON.stringify(list)); }

function hashPass(p) { let h = 0; for (let i = 0; i < p.length; i++) { h = Math.imul(31, h) + p.charCodeAt(i) | 0; } return h.toString(36); }

function getSession() {
    try {
        const ls = JSON.parse(localStorage.getItem(SESSION_LS));
        if (ls) return ls;
        return JSON.parse(sessionStorage.getItem(SESSION_SS)) || null;
    } catch { return null; }
}
function clearSession() { localStorage.removeItem(SESSION_LS); sessionStorage.removeItem(SESSION_SS); }
function updateUserData(id, data) {
    const users = getUsers(), idx = users.findIndex(u => u.id === id);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...data };
    saveUsers(users);
    const rem = !!localStorage.getItem(SESSION_LS);
    (rem ? localStorage : sessionStorage).setItem(SESSION_LS, JSON.stringify(users[idx]));
    return users[idx];
}

// ── TOAST ──
function toast(msg, type = "") {
    const t = $("kToast");
    t.textContent = msg; t.className = "toast show" + (type ? " " + type : "");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 3500);
}

// ── THEME ──
function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem(THEME_KEY, t);
    const b = $("themeBtn");
    if (b) b.textContent = t === "dark" ? "🌙" : "☀️";
}
function toggleTheme() {
    const cur = localStorage.getItem(THEME_KEY) || "dark";
    applyTheme(cur === "dark" ? "light" : "dark");
}

// ── AUTH CHECK ──
const currentUser = getSession();
if (!currentUser) {
    sessionStorage.setItem("kab_redirect", "1");
    window.location.href = "index.html";
    throw new Error("not logged in");
}
// Always get fresh user data
const user = getUsers().find(u => u.id === currentUser.id) || currentUser;

// ── FILL HEADER ──
function fillHeader() {
    const u = getUsers().find(x => x.id === user.id) || user;
    const ini = (u.name || "?")[0].toUpperCase();
    const orders = getUserOrders(u.id);
    const wl = getWishlist(u.id);
    const spent = orders.reduce((s, o) => s + o.total, 0);

    $("ucAvatar").textContent = ini;
    $("ucName").textContent = (u.name || "") + (u.surname ? " " + u.surname : "");
    $("ucEmail").textContent = u.email || "";
    const level = spent > 500000 ? "🥇 Gold a'zo" : spent > 200000 ? "🥈 Silver a'zo" : "🌟 Oddiy a'zo";
    $("ucLevel").textContent = level;
    $("ucSOrders").textContent = orders.length;
    $("ucSWl").textContent = wl.length;
    $("ucSSpent").textContent = fmt(spent);

    // Topbar
    $("tbAvatar").textContent = ini;
    $("tbName").textContent = u.name || "";

    // Badges
    const pending = orders.filter(o => o.status === "pending").length;
    const snBadge = $("snBadgeOrders");
    if (snBadge) { snBadge.textContent = orders.length; snBadge.style.display = orders.length ? "inline-flex" : "none"; }
    const snWl = $("snBadgeWl");
    if (snWl) { snWl.textContent = wl.length; snWl.style.display = wl.length ? "inline-flex" : "none"; }
}

// ── TAB SWITCHING ──
let activeTab = "overview";
function switchTab(tab) {
    document.querySelectorAll(".sn-item").forEach(i => i.classList.toggle("active", i.dataset.tab === tab));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === "kp-" + tab));
    activeTab = tab;
    if (tab === "overview") renderOverview();
    if (tab === "orders") renderOrders("all");
    if (tab === "wishlist") renderWishlist();
    if (tab === "profile") fillProfile();
    if (tab === "settings") { };
    // update URL hash
    history.replaceState(null, "", "#" + tab);
}
document.querySelectorAll(".sn-item").forEach(i => i.addEventListener("click", () => switchTab(i.dataset.tab)));

// ── OVERVIEW ──
function renderOverview() {
    const orders = getUserOrders(user.id);
    const wl = getWishlist(user.id);
    $("ovName").textContent = user.name || "";
    $("ovOrders").textContent = orders.length;
    $("ovPending").textContent = orders.filter(o => o.status === "pending").length;
    $("ovDelivered").textContent = orders.filter(o => o.status === "delivered").length;
    $("ovWishlist").textContent = wl.length;

    // Activity
    const el = $("activityList");
    const recent = orders.slice(0, 6);
    if (!recent.length) {
        el.innerHTML = `<div class="empty-state"><span class="es-icon">📭</span><div class="es-title">Hozircha faoliyat yo'q</div><div class="es-sub">Do'konga o'tib birinchi buyurtmangizni bering!</div><a href="index.html#store" class="btn btn-p">Do'konga o'tish →</a></div>`;
        return;
    }
    const statusColors = { pending: "rgba(255,193,7,.1)", confirmed: "rgba(76,175,80,.1)", delivered: "rgba(33,150,243,.1)" };
    const statusIcons = { pending: "⏳", confirmed: "🟢", delivered: "✅" };
    el.innerHTML = recent.map(o => `
    <div class="al-item">
      <div class="al-icon" style="background:${statusColors[o.status]}">${statusIcons[o.status]}</div>
      <div>
        <div class="al-title">${o.id} — ${o.items.length} ta kitob</div>
        <div class="al-sub">${o.date} · 💳 ${o.pay}</div>
      </div>
      <div class="al-amount">${fmt(o.total)} so'm</div>
    </div>`).join("");
}

// ── ORDERS ──
const STATUS_LABEL = { pending: "⏳ Kutilmoqda", confirmed: "🟢 Tasdiqlandi", delivered: "✅ Yetkazildi" };
const STATUS_COLORS = { pending: "pending", confirmed: "confirmed", delivered: "delivered" };

function renderOrders(filter = "all") {
    const u = getUsers().find(x => x.id === user.id) || user;
    let orders = getUserOrders(u.id);
    if (filter !== "all") orders = orders.filter(o => o.status === filter);
    const el = $("ordersList");
    if (!orders.length) {
        el.innerHTML = `<div class="empty-state"><span class="es-icon">📦</span><div class="es-title">Buyurtmalar yo'q</div><div class="es-sub">Hali hech narsa buyurtma qilmadingiz</div><a href="index.html#store" class="btn btn-p" style="margin-top:.5rem">Do'konga o'tish →</a></div>`;
        return;
    }
    const steps = ["pending", "confirmed", "delivered"];
    el.innerHTML = orders.map(o => {
        const cur = steps.indexOf(o.status);
        return `<div class="order-card status-${o.status}">
      <div class="oc-top">
        <div><div class="oc-id">${o.id}</div><div class="oc-date">${o.date}</div></div>
        <div class="oc-status ${STATUS_COLORS[o.status]}">${STATUS_LABEL[o.status]}</div>
      </div>
      <div class="order-progress">
        ${steps.map((s, i) => `<div class="op-step ${i <= cur ? "done" : ""} ${i === cur ? "active" : ""}"><div class="op-dot"></div></div>`).join("")}
      </div>
      <div class="op-labels">
        <span class="op-lbl ${cur >= 0 ? "active" : ""}">📬 Qabul</span>
        <span class="op-lbl ${cur >= 1 ? "active" : ""}">✅ Tasdiqlandi</span>
        <span class="op-lbl ${cur >= 2 ? "active" : ""}">📦 Yetkazildi</span>
      </div>
      <div class="oc-items">${o.items.map(i => `<div class="oc-chip">${i.cover} ${i.title}</div>`).join("")}</div>
      <div class="oc-foot">
        <div><div class="oc-total">${fmt(o.total)} so'm</div><div style="font-size:.76rem;color:var(--mute);margin-top:2px">📍 ${o.address}</div></div>
        <div class="oc-pay">💳 ${o.pay}</div>
      </div>
    </div>`;
    }).join("");
}

document.querySelectorAll(".of-btn").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".of-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    renderOrders(b.dataset.of);
}));

// ── WISHLIST ──
function renderWishlist() {
    const u = getUsers().find(x => x.id === user.id) || user;
    const wl = getWishlist(u.id);
    const el = $("wishlistGrid");
    if (!wl.length) {
        el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><span class="es-icon">❤️</span><div class="es-title">Sevimlilar ro'yxati bo'sh</div><div class="es-sub">Kitobga ❤️ bosib saqlang</div><a href="index.html#store" class="btn btn-p" style="margin-top:.5rem">Do'konga o'tish →</a></div>`;
        return;
    }
    el.innerHTML = wl.map(p => `
    <div class="wl-card">
      <div class="wl-cover" style="background:${p.bg}">
        <span style="font-size:3rem">${p.cover}</span>
        <button class="wl-rm" onclick="removeWl(${p.id})">✕</button>
      </div>
      <div class="wl-info">
        <div class="wl-title">${p.title}</div>
        <div class="wl-vol">${p.volume}</div>
        <div class="wl-price">${fmt(p.price)} so'm</div>
        <button class="wl-add" onclick="wlToCart(${p.id})">🛒 Savatchaga</button>
      </div>
    </div>`).join("");
}

function removeWl(pid) {
    const u = getUsers().find(x => x.id === user.id) || user;
    saveWishlist(u.id, getWishlist(u.id).filter(x => x.id !== pid));
    fillHeader(); renderWishlist();
    toast("💔 Sevimlilardan olib tashlandi");
}
function wlToCart(pid) {
    sessionStorage.setItem("kab_add_cart", pid);
    window.location.href = "index.html#store";
}

// ── PROFILE ──
function fillProfile() {
    const u = getUsers().find(x => x.id === user.id) || user;
    $("pf-name").value = u.name || "";
    $("pf-surname").value = u.surname || "";
    $("pf-email").value = u.email || "";
    $("pf-phone").value = u.phone || "";
    $("pf-address").value = u.address || "";
    $("pf-bio").value = u.bio || "";
}

$("saveProfileBtn").addEventListener("click", () => {
    const u = getUsers().find(x => x.id === user.id) || user;
    updateUserData(u.id, {
        name: $("pf-name").value.trim() || u.name,
        surname: $("pf-surname").value.trim(),
        phone: $("pf-phone").value.trim(),
        address: $("pf-address").value.trim(),
        bio: $("pf-bio").value.trim(),
    });
    fillHeader();
    $("profileSaved").classList.add("show");
    setTimeout(() => $("profileSaved").classList.remove("show"), 3000);
    toast("✅ Profil saqlandi!", "ok");
});

// Password strength
$("pf-new-pass").addEventListener("input", function () {
    const v = this.value;
    let s = 0;
    if (v.length >= 6) s++; if (v.length >= 10) s++; if (/[A-Z]/.test(v)) s++; if (/[0-9]/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    const c = ["#e91e63", "#ff9800", "#ffc107", "#4caf50", "#00bcd4"];
    const l = ["Zaif", "O'rtacha", "Yaxshi", "A'lo", "Zo'r!"];
    $("psFill").style.width = (s * 20) + "%";
    $("psFill").style.background = c[Math.max(s - 1, 0)];
    $("psLabel").textContent = v ? l[Math.min(s - 1, 4)] : "";
    $("psLabel").style.color = c[Math.max(s - 1, 0)];
});

function togglePass(id, btn) { const el = $(id); el.type = el.type === "password" ? "text" : "password"; btn.textContent = el.type === "password" ? "👁" : "🙈"; }

$("changePassBtn").addEventListener("click", () => {
    const u = getUsers().find(x => x.id === user.id) || user;
    const old = $("pf-old-pass").value;
    const np = $("pf-new-pass").value;
    const np2 = $("pf-new-pass2").value;
    if (!old || !np) { toast("⚠️ Maydonlarni to'ldiring", "warn"); return; }
    if (np.length < 6) { toast("⚠️ Parol 6+ belgi bo'lsin", "warn"); return; }
    if (np !== np2) { toast("⚠️ Parollar mos kelmadi", "warn"); return; }
    if (u.passHash !== hashPass(old)) { toast("❌ Eski parol noto'g'ri!", "warn"); $("pf-old-pass").classList.add("shake"); setTimeout(() => $("pf-old-pass").classList.remove("shake"), 500); return; }
    updateUserData(u.id, { passHash: hashPass(np) });
    [$("pf-old-pass"), $("pf-new-pass"), $("pf-new-pass2")].forEach(el => el.value = "");
    $("psFill").style.width = "0"; $("psLabel").textContent = "";
    toast("🔒 Parol o'zgartirildi!", "ok");
});

// ── LOGOUT ──
$("logoutBtn").addEventListener("click", () => {
    clearSession(); toast("👋 Hisobdan chiqdingiz");
    setTimeout(() => window.location.href = "index.html", 1200);
});

// ── DELETE ACCOUNT ──
$("deleteAccountBtn").addEventListener("click", () => {
    if (!confirm("Hisobingizni o'chirasizmi? Barcha ma'lumotlar yo'qoladi!")) return;
    const u = getUsers().find(x => x.id === user.id) || user;
    saveUsers(getUsers().filter(x => x.id !== u.id));
    localStorage.removeItem("wl_" + u.id);
    clearSession();
    toast("🗑️ Hisob o'chirildi");
    setTimeout(() => window.location.href = "index.html", 1500);
});

// ── INIT ──
applyTheme(localStorage.getItem(THEME_KEY) || "dark");
$("themeBtn").addEventListener("click", toggleTheme);
$("logoutBtnTop").addEventListener("click", () => { clearSession(); window.location.href = "index.html"; });
fillHeader();
// URL hash routing
const initTab = location.hash.replace("#", "");
const validTabs = ["overview", "orders", "wishlist", "profile", "settings"];
switchTab(validTabs.includes(initTab) ? initTab : "overview");