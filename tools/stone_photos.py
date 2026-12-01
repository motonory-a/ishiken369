# 担当の石の写真を、ウィキペディア(日本語)の記事の代表写真から集める(自由に使える写真だけ)
# 結果: img/stone/NNN.webp と data/stone_photos.js (撮影者・ライセンスつき)、data/stone_missing.json (見つからなかった石)
import json, os, re, time, io, urllib.parse, urllib.request
from PIL import Image

UA = {"User-Agent": "ishiken369-stone-photos/1.0 (https://motonory-a.github.io/ishiken369/; akimoto@ryuride.co.jp)"}
OK_LIC = re.compile(r"^(cc0|public domain|pd|cc[ -]by(-sa)?[ -]?\d(\.\d)?.*|cc[ -]by(-sa)?)$", re.I)

def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except Exception as e:
            time.sleep(2 + i * 3)
    return None

def api(host, **q):
    q.update(format="json", formatversion="2")
    b = get(f"https://{host}/w/api.php?" + urllib.parse.urlencode(q))
    return json.loads(b) if b else {}

def strip(html):
    return re.sub(r"<[^>]+>", "", html or "").strip()

def page_image(title):
    d = api("ja.wikipedia.org", action="query", titles=title, redirects=1, prop="pageimages", piprop="name", pilicense="free")
    for p in d.get("query", {}).get("pages", []):
        if p.get("missing"): continue
        if p.get("pageimage"): return p["pageimage"], p["title"]
    return None, None

def info(fname):
    d = api("commons.wikimedia.org", action="query", titles="File:" + fname, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth="640")
    for p in d.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [None])[0]
        if not ii: return None
        m = ii.get("extmetadata", {})
        lic = strip(m.get("LicenseShortName", {}).get("value"))
        return {"thumb": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionshorturl") or ii.get("descriptionurl"),
                "by": strip(m.get("Artist", {}).get("value"))[:80], "lic": lic}
    return None

BAD = {10,112,143,184,201,202,228,279,333,362}  # 石でない写真が出た番号(手で確認済み)

def main():
    js = open("data/chars.js", encoding="utf8").read()
    chars = json.loads(js[js.index("["): js.rindex("]") + 1])
    os.makedirs("img/stone", exist_ok=True)
    out, miss = {}, []
    if os.path.exists("data/stone_photos.js"):
        t = open("data/stone_photos.js", encoding="utf8").read()
        out = {int(k): v for k, v in json.loads(t[t.index("{"): t.rindex("}") + 1]).items()}
    for c in chars:
        n, stone = c["n"], c["stone"]
        if n in BAD: miss.append({"n": n, "stone": stone, "why": "wrong_photo"}); continue
        if n in out and os.path.exists(f"img/stone/{n}.webp"): continue
        fname, title = page_image(stone)
        if not fname or fname.lower().endswith((".svg", ".gif")) or re.search(r"map|地図|structure|構造|logo", fname, re.I):
            miss.append({"n": n, "stone": stone, "why": "no_image"}); continue
        meta = info(fname)
        if not meta or not OK_LIC.match(meta["lic"] or ""):
            miss.append({"n": n, "stone": stone, "why": "license:" + (meta or {}).get("lic", "?")}); continue
        b = get(meta["thumb"])
        if not b:
            miss.append({"n": n, "stone": stone, "why": "download"}); continue
        im = Image.open(io.BytesIO(b)).convert("RGB")
        im.thumbnail((560, 560))
        im.save(f"img/stone/{n}.webp", "WEBP", quality=80)
        out[n] = {"src": f"img/stone/{n}.webp", "by": meta["by"] or "不明", "lic": meta["lic"], "url": meta["page"], "wiki": title, "file": fname}
        time.sleep(0.3)
    with open("data/stone_photos.js", "w", encoding="utf8") as f:
        f.write("// 担当の石の写真(ウィキメディア・コモンズ)。撮影者とライセンスを表示すること\nwindow.STONEPH = " + json.dumps({str(k): out[k] for k in sorted(out)}, ensure_ascii=False, indent=0) + ";\n")
    json.dump(miss, open("data/stone_missing.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(out), "photos,", len(miss), "missing")

main()
