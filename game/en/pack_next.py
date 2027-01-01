"""Offline review build. Run python3 game/en/pack_next.py --preview [output.html]."""
import argparse
from base64 import b64encode
from html import escape
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
GAME = HERE.parent
EN = dict(lang="en", title="Crystal Dig", series="FIELD GUIDE   /   01–20",
          intro="Tap a column to dig. Slide to steer. Collect oil to keep your lamp lit.",
          reach="Reach 300 m and meet the goal.", note="Offline preview · Progress lasts until you close this page.",
          menu="Choose a stage", start="Start digging", pause="Pause", paused="Paused", resume="Resume",
          oil="Lamp", skill="Skill", ready="Use skill", win="Stage clear!", empty="Your lamp went out.",
          miss="You reached the bottom. Try the goal again!", retry="Try again", next="Next stage",
          best="Best chain", stars="Stars", end="End dig", tap="Tap a column", chain="Chain",
          tip="Tap Use skill when the meter fills to refill your lamp.",
          names=[
              ["Below the Schoolyard","Rescue Ameria","Find the glowing stone at 300 m. Tap its column to free Ameria.","Rescued"],
              ["Crystal Cave","Make a chain of 5","Collect gems in quick succession to keep your chain going.","Best chain"],
              ["Emerald Passage","Finish with at least 50% light","Steer toward oil before your lamp gets low.","Light"],
              ["Underground Lake","Break 3 rocks with light","Every third gem in a chain sends light into adjacent hard rocks.","Rocks"],
              ["Violet Cavern","Break 2 giant gems and keep 30% light","Dig through two 3 × 3 blocks of matching gems below 210 m. Keep collecting oil.","Giant gems"],
              ["Lantern Canal","Collect 18 drops of oil","Look ahead and steer into the column with oil.","Oil"],
              ["Echo Cave","Make 9 chains of 3 or more","Each chain counts once, even if you keep it going.","Chains"],
              ["Crystal Hall","Break 29 groups of 5 or more","Dig into matching gems joined along their edges.","Groups"],
              ["Prism Vein","Use your skill 7 times","Gems charge your skill. Tap Use skill as soon as it lights up.","Skills"],
              ["Lake of Six Lights","Reach a chain of 20 in 5 sections","Each 50 m is a section. Keep a chain of 20 or more going as you cross into the next one.","Sections"]
          ] + [
    [
        "Outer Banks",
        "Collect 78 gems in the two outer columns",
        "Aim for either edge. Gems in a group count too.",
        "Edge gems"
    ],
    [
        "Crystal Heart",
        "Start 5 groups in the middle column",
        "Start each group of five or more in the center column.",
        "Center"
    ],
    [
        "Three Hues",
        "Collect 18 sets of three colors",
        "Find three distinct colors. A completed set starts a new one.",
        "Sets"
    ],
    [
        "Second Wind",
        "Use a skill 2 times at 80% light or less",
        "Wait until your lamp is at 80% or lower before tapping.",
        "Low light"
    ],
    [
        "Oil Trail",
        "Collect 11 oil drops during chains of 10 or more",
        "Pick up oil while your chain is still active.",
        "Chain oil"
    ],
    [
        "Boulder Valley",
        "Break 16 groups of at least 8 gems",
        "Follow large groups of matching gems.",
        "Big groups"
    ],
    [
        "Stone Passage",
        "Break 38 hard rocks",
        "Drill into hard rocks or catch them in a blast.",
        "Rocks"
    ],
    [
        "Deep Glow",
        "Hit a chain of 15 below 150 m, 3 times",
        "Reach the fifteenth gem at 150 m or deeper.",
        "Deep chains"
    ],
    [
        "Prism Stations",
        "Use a skill in 6 sections",
        "Each 50 m section counts once. Save the next charge.",
        "Sections"
    ],
    [
        "Seven Currents",
        "Collect gems in all 7 columns in 5 sections",
        "Groups count. Cover every column before the next 50 m section.",
        "Sections"
    ]
])
TEXT = {"個！":"! ", "さいこう！！":"Brilliant!", "すごい！":"Great!", "いいね！":"Nice!", "個":"×",
        "共鳴！":"Echo!", "ランプ回復":"Light up!", "いたっ！":"Ouch!"}
BONUSES = dict(drill="Turbo drill", lamp="Big lamp", magnet="Magnet", chain="Long chain",
               bomb="Blast drill", coin="Double shards", spark="Quick charge", radar="Friend finder")


def render(copy, rows, deep=False, library=None):
    def asset(path):
        return "data:image/webp;base64," + b64encode((GAME/path).read_bytes()).decode()
    paths = ["img/parts.webp","img/parts2.webp","img/f0.webp"]+[f"img/lay{i}.webp" for i in range(7)]
    config = dict(words=copy, rows=rows, deep=deep, images={f:asset(f) for f in paths})
    draw = (GAME/"draw.js").read_text()
    if library:
        config["library"]=library
        for old,new in TEXT.items():
            if repr(old) not in draw:raise ValueError(old)
            draw=draw.replace(repr(old),"(preview.words.lang==='en'?"+repr(new)+":"+repr(old)+")")
    elif copy["lang"]=="en":
        config["bonus"] = BONUSES
        for old,new in TEXT.items():
            if repr(old) not in draw:
                raise ValueError(old)
            draw = draw.replace(repr(old), repr(new))
    draw,n = re.subn(r"\.src = (['" + chr(96) + r"]img/[^;]+);",r".src = preview.images[\1];",draw)
    if n != 5:
        raise ValueError("Check the image list")
    source = ["const preview="+json.dumps(config,ensure_ascii=False).replace("<",r"\u003c")]
    source.extend((GAME/f).read_text() for f in ("core.js","stage-core.js"))
    source.extend((draw, (HERE/"next.js").read_text()))
    script = ";\n".join(source)
    if "</script" in script.lower():
        raise ValueError("Unexpected script terminator")
    return f"""<!doctype html>
<html lang="{copy['lang']}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(copy['title'])}</title><style>{(HERE/'next.css').read_text()}</style></head>
<body><main><section id="field" hidden>
<header><div><b id="lay"></b><div id="depth"></div></div>
<button id="bpau"></button></header><div id="banner"></div>
<canvas id="cv" tabindex="0"></canvas>
<footer><div><b id="light"></b><meter max="100" id="fuel"></meter></div><button id="skill"></button></footer>
</section><section id="overlay"></section></main>
<script>{script}</script></body></html>
"""


def build(copy, rows, default, deep=False):
    parser=argparse.ArgumentParser()
    parser.add_argument("--preview", required=True, action="store_true")
    parser.add_argument("output", nargs="?", default=default, type=Path)
    target=parser.parse_args().output
    if target.suffix!=".html" or target.exists():
        parser.error("Choose a new .html file")
    target.write_text(render(copy,rows,deep),encoding="utf-8")
    print(target,target.stat().st_size)


if __name__=="__main__":
    base=json.loads((GAME/"stages.json").read_text())[:5]
    assert [r["id"] for r in base]==[1,2,3,4,5]
    build(EN,base,"crystal-dig.html",True)
