"""Build both seasonal stages into one offline page. No dates or production saves."""
from pathlib import Path
import json
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/"en"))
from pack_next import build

rows=json.loads((HERE/"stages.json").read_text())
JA = dict(lang="ja", title="春のキラキラ発掘", series="ひな祭りとお花見　／　試遊版",
          intro="掘りたい列をタップ。指を横に動かして進み、油を取って灯りを守ろう。",
          reach="目標を達成して地下300mまで進もう。", note="いつでも遊べる試遊版です。星と結晶はこのページの中だけで、閉じると消えます。",
          menu="面を選ぶ", start="掘り始める", pause="休む", paused="ひと休み", resume="続ける",
          oil="灯り", skill="技", ready="技を使う", win="クリア！", empty="灯りが消えました",
          miss="地下300mに到着。次は目標をねらおう！", retry="もう一度", next="お花見へ",
          best="最長連鎖", stars="星", end="やめて面を選ぶ", tap="列をタップ", chain="連鎖",
          tip="技のボタンが光ったら、押して灯りを回復できます。",
          names=[[r["name"],r["season"]["goal"],r["season"]["hint"],r["season"]["short"]] for r in rows])
if __name__=="__main__":
    build(JA,rows,"spring.html")
