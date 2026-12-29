// 高次元SHOP。商品対応表だけでは在庫ありと判定しない。
(() => {
  const maxAge = 5 * 60 * 1000;
  // 台帳と個別紹介の両方で材質が合う候補に限定する。販売可否は別に確認。
  const pairs = new Map([
    ["アイリスクォーツ", [19, "95353011"]],
    ["オニキス", [43, "95353610"]],
    ["アマゾナイト", [78, "95353230"]],
    ["ヒマラヤ水晶", [209, "95352983"]],
    ["シュンガイト", [321, "95352932"]],
    ["淡水パール", [332, "95353588"]]
  ]);
  let active, timer, request;
  function clear() {
    clearTimeout(timer);
    request?.abort();
    request = null;
    active?.replaceChildren();
    active = null;
  }
  async function mount() {
    clear();
    const slot = document.querySelector("[data-stock-stone]");
    if (!slot || !navigator.onLine || document.hidden) return;
    const stone = slot.dataset.stockStone;
    const [n, item] = pairs.get(stone) || [];
    if (!item || window.SHOP?.[n]?.item !== item || !window.CHARS?.some(c => c.n === n && c.stone === stone)) return;
    const current = new AbortController();
    request = current;
    active = slot;
    const timeout = setTimeout(() => current.abort(), 3500);
    try {
      // 石名・人物・閲覧履歴は渡さない。応答にURLや表示文があっても使わない。
      const r = await fetch("data/shop-stock.json", {cache:"no-store", credentials:"omit",
        referrerPolicy:"no-referrer", redirect:"error", signal:current.signal});
      if (!r.ok) return;
      const feed = await r.json();
      if (current.signal.aborted || current !== request || !slot.isConnected || !navigator.onLine || document.hidden) return;
      if (feed?.version !== 1 || !Number.isSafeInteger(feed.checkedAt) || !Array.isArray(feed.products)) return;
      const found = feed.products.filter(p => p?.item === item);
      if (found.length !== 1 || found[0].stone !== stone || found[0].available !== true) return;
      const until = feed.checkedAt + maxAge;
      if (Date.now() < feed.checkedAt || Date.now() >= until) return;
      const a = document.createElement("a");
      a.className = "btn";
      a.textContent = "この石の実物を見る ›";
      a.href = "https://kojigen.base.shop/items/" + item;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      const note = document.createElement("p");
      note.className = "muted";
      note.textContent = "高次元SHOP（外部サイト）で、" + stone + "を使った品の写真と在庫を確認できます。";
      a.addEventListener("click", e => {
        if (request !== current || !navigator.onLine || Date.now() >= until || Date.now() < feed.checkedAt) {
          e.preventDefault();
          mount();
        }
      });
      slot.replaceChildren(note, a);
      timer = setTimeout(mount, until - Date.now());
    } catch { /* 取得失敗時は案内を出さない */ }
    finally { clearTimeout(timeout); }
  }
  window.mountStoneShop = mount;
  window.addEventListener("offline",clear);
  window.addEventListener("online",mount);
  window.addEventListener("pagehide",clear);
  window.addEventListener("pageshow",e=>{if(e.persisted)mount()});
  document.addEventListener("visibilitychange",mount);
})();
