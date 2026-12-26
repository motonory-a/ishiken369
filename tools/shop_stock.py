"""Generate a local draft from public BASE product pages. No credentials or publishing."""
from html.parser import HTMLParser
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError
import json
import sys
import time

ITEMS = {"95353011":"アイリスクォーツ","95353610":"オニキス","95353230":"アマゾナイト",
         "95352983":"ヒマラヤ水晶","95352932":"シュンガイト","95353588":"淡水パール"}


class ProductPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.blocks = []
        self.ld = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href"))
        if tag == "script" and a.get("type") == "application/ld+json":
            self.ld = True

    def handle_data(self, data):
        if self.ld:
            self.blocks.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag == "script":
            self.ld = False


def url(item):
    return "https://kojigen.base.shop/items/" + item


def available(html, item):
    page = ProductPage()
    page.feed(html)
    page.close()
    if page.canonical != [url(item)]:
        return False
    products = [p for p in page.blocks if isinstance(p, dict) and p.get("@type") == "Product"]
    if len(products) != 1 or ITEMS[item] not in products[0].get("name", ""):
        return False
    product = products[0]
    if product.get("url", url(item)) != url(item):
        return False
    offer = product.get("offers")
    return (isinstance(offer, dict) and offer.get("@type") == "Offer"
            and offer.get("url") == url(item)
            and offer.get("availability") == "https://schema.org/InStock")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(item):
    request = Request(url(item), headers={"Cache-Control": "no-cache"})
    with build_opener(NoRedirect).open(request, timeout=5) as r:
        if r.status != 200 or r.geturl() != url(item) or int(r.headers.get("Age", "0")) != 0:
            return ""
        return r.read(2_000_000).decode("utf8")


def snapshot(reader):
    out = {"version": 1, "checkedAt": int(time.time()*1000), "products": []}
    for item,stone in ITEMS.items():
        try:
            if available(reader(item), item):
                out["products"].append({"item":item, "stone":stone, "available":True})
        except HTTPError as err:
            if err.code in (403,429):
                out["products"] = []
                break
        except (OSError, ValueError, TypeError):
            continue
    return out


if __name__ == "__main__":
    if sys.argv[1:] != ["--read-public"]:
        sys.exit("To check the six public pages and print a draft use --read-public")
    print(json.dumps(snapshot(read),ensure_ascii=False))
