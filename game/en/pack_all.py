"""python3 game/en/pack_all.py --preview NEW.html — independent of production saves."""
import argparse,json,subprocess
from pathlib import Path
from pack_next import EN, GAME, render, BONUSES
from pack_ja import words, rows, deep

seasons=sum([json.loads((GAME/f/"stages.json").read_text()) for f in ("spring","festivals")],[])
translations=[
 ["Festival Diamonds","Make 3 chains of at least 3 gems","A longer chain still counts as one.","Chains","Diamond Cake Crystal"],
 ["Cherry Blossom Rocks","Crack 3 rocks with light","Every third gem in a chain sends out light. Aim next to the rocks.","Rocks","Petal Crystal"],
 ["Summer Fireworks","Dig up 13 groups of 8 or more gems","Look for large groups of matching gems joined along their edges.","Fireworks","Firework Crystal"],
 ["Moonlit Dumplings","Dig up 4 groups of 5 or more from the center","Aim down the middle column to stack the dumplings.","Dumplings","Full Moon Crystal"],
 ["Halloween Lanterns","Collect 10 drops of oil during chains of 10 or more","Follow a string of gems with oil to light a lantern.","Lanterns","Pumpkin Crystal"],
 ["Christmas Tree","Collect gems in all 7 columns in 5 sections","Check the column numbers before each 50 m section ends.","Sections","Starlight Crystal"]]
def page():
    more=json.loads(subprocess.check_output(["node","-p","JSON.stringify(require('./stage-core').moreStages)"],cwd=GAME))
    levels=rows+deep+more+seasons
    assert len(levels)==36 and len({s['id'] for s in levels})==36
    japanese=[[s["name"],s["season"]["goal"],s["season"]["hint"],s["season"]["short"]] for s in seasons]
    added=[[s['name'],s['goal']['text'],s['goal']['hint'],s['goal']['label']] for s in more]
    ja=dict(words,series="地下300mへ　／　全30面",names=words['names']+added+japanese,gems=[s['season']['gem'] for s in seasons],
            note="試遊の星と結晶はこのファイル専用です。通常版とお正月の記録は変わりません。")
    en=dict(EN,series="FIELD GUIDE   /   01–30",names=EN["names"]+[s["en"] for s in more]+[t[:4] for t in translations],gems=[t[4] for t in translations],
            note="These stars and crystals are for this preview only. Your main game and New Year records stay as they are.")
    return render(ja,levels,library=dict(ja=ja,en=en,bonus=BONUSES))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--preview",required=True,action="store_true")
    p.add_argument("target",type=Path)
    f=p.parse_args().target
    if f.suffix!=".html" or f.exists():p.error("Choose a new HTML file")
    f.write_text(page(),encoding="utf-8")
    print(f,f.stat().st_size)
