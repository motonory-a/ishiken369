/* 高次元SHOP(BASE)に実際にある、キャラの石と同じ石のブレスレット。売り切れ・別の石の商品はここに入れない(2026-11-29 確認)。
   値段・在庫はBASEの表示に任せる。ここにない子は「オーダーメイドで相談」(LINE)へ。 */
window.SHOP = {
  19: { item: "95353011", title: "ヒマラヤ産アイリスクォーツ 10mm玉" },
  43: { item: "95353610", title: "オニキスの多面カット12mm玉連珠+ヒマラヤ水晶" },
  78: { item: "95353230", title: "アフリカ産アマゾナイト 10mm玉" },
  168: { item: "86348185", title: "北投石ブレスレット 10ミリ" },
  209: { item: "95352983", title: "ヒマラヤ水晶 12mm玉" },
  321: { item: "95352932", title: "シュンガイト(マット) 10mm玉" },
  329: { item: "95353246", title: "ピンク珊瑚 10mm玉" },
  332: { item: "95353588", title: "淡水パール 9mm玉" }
};
window.shopUrl = (n, from) => `https://kojigen.base.shop/items/${window.SHOP[n].item}?utm_source=ishiken&utm_medium=${from}&utm_campaign=c${n}`;
