"""Pack a temporary Japanese trial of all current stages, without touching local saves."""
import json, sys, subprocess
from pathlib import Path
from pack_next import GAME, build
sys.path.insert(0,str(GAME/"spring"))
from pack_spring import JA

rows=json.loads((GAME/"stages.json").read_text())[:5]
deep=json.loads(subprocess.check_output(["node","-p","JSON.stringify(require('./stage-core').deepStages)"],cwd=GAME))
first=[("光る原石の列に進もう。","救出"),("同じ色をまとめて掘ろう。","連鎖"),
       ("油の列をねらい、灯りを半分残そう。","灯り"),("3連鎖の光で近くのひび岩が割れます。","ひび岩"),
       ("同じ色の大きな塊を掘って、灯りも3割残そう。","大結晶")]
names=[[r["name"],r["goal"]["text"],*h] for r,h in zip(rows,first)]
names.extend([r["name"],r["goal"]["text"],r["goal"]["hint"],r["goal"]["label"]] for r in deep)
words=dict(JA,title="キラキラ発掘",series="地下300mへ　／　全20面",note="試遊版の星はページを閉じると消えます。",names=names,next="次の面へ")
if __name__=="__main__":
    build(words,rows,"kira-ja.html",True)
