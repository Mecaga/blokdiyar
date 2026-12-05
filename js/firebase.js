<script type="module">
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getDatabase, ref, onValue, set, update } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDwl_VxSJrrR0HsaiSsnvntkH_AnWl8ZWc",
  authDomain: "blokdiyari-d5b1a.firebaseapp.com",
  databaseURL: "https://blokdiyari-d5b1a-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "blokdiyari-d5b1a",
  storageBucket: "blokdiyari-d5b1a.firebasestorage.app",
  messagingSenderId: "955339543826",
  appId: "1:955339543826:web:0f3d29bfafa0d7f70dcfcb"
};

const app = initializeApp(firebaseConfig);
const rtdb = getDatabase(app);
const dbRef = ref(rtdb, "blokdiyari/db");

const seed = {
  users: [
    { id: "u1", name: "admin", role: "Baş Yönetici", pass: "blockzone123", posts: 2, comments: 4, status: "Aktif", joined: Date.now() - 90000000 },
    { id: "u2", name: "CraftTR", role: "Operatör", pass: "craft123", posts: 1, comments: 2, status: "Aktif", joined: Date.now() - 80000000 },
    { id: "u3", name: "RedstonePro", role: "Üye", pass: "redstone123", posts: 1, comments: 1, status: "Aktif", joined: Date.now() - 70000000 }
  ],
  posts: [
    {
      id: "p1", user: "admin", title: "BlokDiyarı’na hoş geldin!",
      body: "YouTube videolarını, oyun projelerini, geliştirme günlüklerini ve topluluk duyurularını burada paylaşabilirsin.",
      type: "Duyuru", eventMeta: "", spoiler: false, url: "", image: "",
      created: Date.now() - 500000, updated: null, pinned: true, score: 8, votesBy: {},
      comments: [{ id: "c1", user: "CraftTR", text: "Hayırlı olsun! 🟩", created: Date.now() - 300000, edited: null }]
    }
  ],
  polls: [
    { id: "v1", title: "Bir sonraki topluluk etkinliği ne olsun?", options: ["Build Battle", "BedWars turnuvası", "Hayatta kalma yarışması"], votes: [2, 4, 3], voters: {}, created: Date.now() - 2000000 }
  ],
  reports: [],
  logs: []
};

window.db = structuredClone(seed);
window.current = null;
window.page = "home";
window.adminTab = "reports";
window.revealedSpoilers = {};
let toastTimer = null;
let initializedOnce = false;

function normalizeDb(raw) {
  const d = raw && typeof raw === "object" ? raw : structuredClone(seed);
  const users = Array.isArray(d.users) ? d.users : Object.values(d.users || {});
  const posts = Array.isArray(d.posts) ? d.posts : Object.values(d.posts || {});
  const polls = Array.isArray(d.polls) ? d.polls : Object.values(d.polls || {});
  const reports = Array.isArray(d.reports) ? d.reports : Object.values(d.reports || {});
  const logs = Array.isArray(d.logs) ? d.logs : Object.values(d.logs || {});

  return {
    users: users.map(u => ({ status: "Aktif", posts: 0, comments: 0, ...u })),
    posts: posts.map(p => ({
      votesBy: {},
      eventMeta: "",
      spoiler: false,
      comments: Array.isArray(p.comments) ? p.comments : Object.values(p.comments || {}),
      ...p
    })),
    polls: polls.map(pl => ({
      options: Array.isArray(pl.options) ? pl.options : Object.values(pl.options || []),
      votes: Array.isArray(pl.votes) ? pl.votes : Object.values(pl.votes || {}),
      voters: typeof pl.voters === "object" && !Array.isArray(pl.voters) && pl.voters ? pl.voters : {},
      ...pl
    })),
    reports,
    logs
  };
}

window.save = function () {
  return set(dbRef, window.db).catch(err => {
    console.error(err);
    window.toast("Firebase kayıt hatası");
  });
};

window.esc = function (s = "") {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
};

window.date = function (t) {
  return new Date(t || Date.now()).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });
};

window.role = function () {
  return window.current?.role || "Misafir";
};

window.rank = function (r) {
  return ({ "Baş Yönetici": 5, "Yönetici": 4, "Operatör": 3, "Üye": 1, "Misafir": 0 })[r] || 0;
};

window.can = function (min = 1) {
  return window.rank(window.role()) >= min;
};

window.getUser = function (name) {
  return window.db.users.find(u => u.name.toLowerCase() === String(name || "").toLowerCase());
};

window.log = function (action, detail) {
  window.db.logs.unshift({ user: window.current?.name || "Sistem", action, detail, time: Date.now() });
  window.db.logs = window.db.logs.slice(0, 150);
  window.save();
};

window.toast = function (s) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = s;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2300);
};

window.modal = function (content) {
  document.getElementById("modalBox").innerHTML = content;
  document.getElementById("modal").classList.remove("hidden");
};

window.closeModal = function () {
  document.getElementById("modal").classList.add("hidden");
};

window.login = function () {
  window.modal(`
    <h2>BlokDiyarı giriş</h2>
    <div class="field"><label>Kullanıcı adı</label><input id="loginName" placeholder="Kullanıcı adın"></div>
    <div class="field"><label>Şifre</label><input id="loginPass" type="password" placeholder="Şifren"></div>
    <div class="actions">
      <button class="primary" onclick="doLogin()">Giriş yap</button>
      <button onclick="guest()">Misafir devam et</button>
      <button class="ghost" onclick="closeModal()">Vazgeç</button>
    </div>
    <p class="small muted">Demo hesaplar: admin / blockzone123 · CraftTR / craft123 · RedstonePro / redstone123</p>
    <hr>
    <h3>Yeni üyelik (Kullanıcı Adı + Şifre)</h3>
    <div class="field"><label>Kullanıcı adı</label><input id="regName" placeholder="En az 3 karakter"></div>
    <div class="field"><label>Şifre</label><input id="regPass" type="password" placeholder="En az 4 karakter"></div>
    <button onclick="register()">Üye ol</button>
  `);
};

window.doLogin = function () {
  const n = document.getElementById("loginName").value.trim();
  const p = document.getElementById("loginPass").value;
  const u = window.db.users.find(x => x.name.toLowerCase() === n.toLowerCase() && x.pass === p);
  if (!u) return window.toast("Kullanıcı adı veya şifre hatalı");
  if (u.status === "Banlı") return window.toast("Bu hesap banlanmıştır");
  window.current = u;
  window.closeModal();
  window.refresh();
  window.toast("Hoş geldin " + u.name);
  window.log("Giriş yaptı", "Oturum açıldı");
};

window.guest = function () {
  window.current = null;
  window.closeModal();
  window.refresh();
  if (typeof window.go === "function") window.go("feed");
};

window.register = function () {
  const n = document.getElementById("regName").value.trim();
  const p = document.getElementById("regPass").value;
  if (n.length < 3 || p.length < 4) return window.toast("Kullanıcı adı/şifre çok kısa");
  if (window.db.users.some(u => u.name.toLowerCase() === n.toLowerCase())) return window.toast("Bu kullanıcı adı alınmış");
  const u = { id: "u" + Date.now(), name: n, role: "Üye", pass: p, posts: 0, comments: 0, status: "Aktif", joined: Date.now() };
  window.db.users.push(u);
  window.current = u;
  window.save();
  window.closeModal();
  window.refresh();
  window.toast("Üyeliğin oluşturuldu");
  window.log("Üye kaydı", n);
};

window.refresh = function () {
  if (window.current) {
    const fresh = window.getUser(window.current.name);
    window.current = fresh || null;
  }
  const who = document.getElementById("who");
  if (who) who.textContent = window.current ? `${window.current.name} · ${window.current.role}${window.current.status !== "Aktif" ? " (" + window.current.status + ")" : ""}` : "Misafir";
  document.getElementById("loginBtn")?.classList.toggle("hidden", !!window.current);
  document.getElementById("logoutBtn")?.classList.toggle("hidden", !window.current);
  document.getElementById("adminNav")?.classList.toggle("hidden", !window.can(3));
  document.getElementById("newPollBtn")?.classList.toggle("hidden", !window.can(3));
  if (typeof window.renderHome === "function") window.renderHome();
  if (window.page === "feed" && typeof window.renderFeed === "function") window.renderFeed();
  if (window.page === "polls" && typeof window.renderPolls === "function") window.renderPolls();
  if (window.page === "leaderboard" && typeof window.renderLeaders === "function") window.renderLeaders();
  if (window.page === "admin" && typeof window.renderAdmin === "function") window.renderAdmin();
};

document.getElementById("loginBtn").onclick = window.login;
document.getElementById("logoutBtn").onclick = () => {
  window.current = null;
  window.refresh();
  if (typeof window.go === "function") window.go("home");
  window.toast("Çıkış yapıldı");
};

onValue(dbRef, (snapshot) => {
  const val = snapshot.val();
  if (!val) {
    if (!initializedOnce) {
      initializedOnce = true;
      set(dbRef, seed);
    }
    window.db = structuredClone(seed);
  } else {
    initializedOnce = true;
    window.db = normalizeDb(val);
  }
  window.refresh();
});
</script>
