"""Check the embedded English goals, captions and board code against the Japanese build."""
from pathlib import Path
import json
import re
import subprocess
import sys

from pack_next import GAME, render

page=Path(sys.argv[1]).read_text()
data=json.loads(page.split("const preview=",1)[1].split(";\n",1)[0])
assert data["deep"]
assert data["rows"]==json.loads((GAME/"stages.json").read_text())[:5]
for source in ["core.js","stage-core.js"]:
    assert (GAME/source).read_text() in page, source
assert page==render(data["words"],data["rows"],True)
rows=data["rows"]+json.loads(subprocess.check_output(
    ["node","-p","JSON.stringify(require('./stage-core').deepStages)"],cwd=GAME))
assert [r["id"] for r in rows]==list(range(1,21))
goals=[(r["goal"]["type"],r["goal"].get("count"),r["goal"].get("lampPercent")) for r in rows]
assert goals==[("rescue",1,None),("chain",5,None),("lamp",None,50),("crack",3,None),("large",2,30),
               ("oil",18,None),("triples",9,None),("clusters",29,None),("skills",7,None),("bands",5,None)] + [('rim', 78, None), ('heart', 5, None), ('palette', 18, None), ('dim', 2, None), ('oilstreak', 11, None), ('wide', 16, None), ('stone', 38, None), ('deepchain', 3, None), ('skillzones', 6, None), ('seven', 5, None)]
assert all(r["background"] in data["images"] for r in rows)
assert not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]",json.dumps([data["words"],data["bonus"]],ensure_ascii=False))
assert len(data["words"]["names"])==20
for i,(_,label,hint,_) in enumerate(data["words"]["names"]):
    assert label.strip() and hint.strip()
    for n in goals[i][1:]:
        if n and n>1:
            assert str(n) in label
print("20/20 goals, 2/2 engine sources, all English labels, reproducible HTML")
