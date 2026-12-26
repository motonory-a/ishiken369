/* 図鑑の静かなページ用。送るのは決まった言葉だけ（入力・名前・番号は送らない） */
(() => {
  "use strict";
  const btn = document.getElementById("menuBtn"), drawer = document.getElementById("drawer");
  const close = () => { drawer.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  btn.addEventListener("click", () => { drawer.hidden = !drawer.hidden; btn.setAttribute("aria-expanded", String(!drawer.hidden)); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  // iPhone は App Store、Android は Google Play だけを見せる。パソコンは両方
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const hide = ios ? "google_play" : /android/i.test(ua) ? "app_store" : "";
  if (hide) document.querySelectorAll(`[data-talkbtn="${hide}"]`).forEach(a => { a.hidden = true; });
  const STORES = ["app_store", "google_play"];
  document.addEventListener("click", e => {
    const a = e.target.closest?.("[data-talkbtn]");
    if (!a || typeof window.gtag !== "function") return;
    const store = STORES.includes(a.dataset.talkbtn) ? a.dataset.talkbtn : "";
    if (!store) return;
    try { window.gtag("event", "talk_button_click", { send_to: "G-CX2WH9VGQ5", talk_entry: "zukan_page", talk_store: store }); } catch (err) { /* 計測は動作を止めない */ }
  }, true);
})();
