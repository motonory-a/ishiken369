import sys,json
from pathlib import Path
from urllib.error import HTTPError
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from shop_stock import snapshot, url, ITEMS

def fixture(item,stone=None,availability='InStock',wrong=False):
    u = url(item)
    p = {"@type":"Product", "name":stone or ITEMS[item],"offers":{
        "@type":"Offer","url":u if not wrong else u+"9","availability":"https://schema.org/"+availability}}
    return f'<link rel="canonical" href="{u}"><script type="application/ld+json">{json.dumps(p)}</script>'

assert len(snapshot(fixture)["products"])==6
for reader in [lambda i:fixture(i,availability="OutOfStock"),lambda i:fixture(i,wrong=True),
               lambda i:fixture(i,stone="別の石"),lambda i:fixture(i)*2,lambda i:"",lambda i:fixture(i)[:-12]]:
    assert not snapshot(reader)["products"]
def limited(item):
    if item=="95353610": raise HTTPError(url(item),429,"limited",{},None)
    return fixture(item)
assert not snapshot(limited)["products"]
print("PASS six products and seven closed states")
