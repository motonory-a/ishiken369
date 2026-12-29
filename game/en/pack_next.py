"""python game/en/pack.py [path.zip] – reproducible, no remote assets."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys,json,re
here=Path(__file__).resolve().parent
game=here.parent
names=[('Below the Schoolyard','Rescue Ameria'),('Crystal Cave','Make a chain of 5'),
       ('Emerald Passage','Finish with 50% light'),('Underground Lake','Break 3 cracked rocks'),
       ('Violet Cavern','Break 2 giant gems with 30% light left')]
rows=json.loads((game/'stages.json').read_text())[:5]
assert [r['id'] for r in rows]==[1,2,3,4,5]
if '--preview' not in sys.argv: sys.exit('Review only. Pass --preview. Do not publish before the Japanese edition.')
sys.argv.remove('--preview')
rows.extend(json.loads((game/'stages-next.json').read_text()))
assert [r['id'] for r in rows]==list(range(1,11))
names.extend([('Three Colors','Fill 2 boxes with all 3 colors'),('Dark Tunnel','Chain 5 twice and finish with 40% light'),('Rainbow Bridge','Light up 5 wild gems'),('Obsidian Crater','Break 10 dark crystals'),('Friends in Stone','Free 3 friends from the rocks')])
assert rows[-1]['mechanics']['friends']==[3,6,8]
rows[-1]['mechanics']['line']='Your light reached me. Thank you!'
for row,(title,goal) in zip(rows,names):
    assert row['status']=='playable' and not row.get('start') and not row.get('end')
    row['name']=title
    row['goal']['text']=goal
rows[0]['mechanics']['line']='Thanks for finding me!'
assert '"name":"アメリア","stone":"アメジスト"' in (game.parent/'data/chars.js').read_text().split('"n":2,')[1][:64]
faces={i:'img/stage-face/'+i+'.webp' for i in 'normal smile joy surprise sweat hurt focus regret'.split()}
assets=[*faces.values(),*(r['background'] for r in rows),'img/b0.webp','img/parts.webp','img/parts2.webp']
files={file:(game/file).read_bytes() for file in assets}
files['index.html']='''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Ishiken! Gem Dig</title><link rel="stylesheet" href="stage.css"></head>
<body><script src="bundle.js"></script></body></html>'''
files['stage.css']=(game/'stage.css').read_text()+'''
#mine .hint {font-size:clamp(12px,3.65vw,14px);line-height:1.2}
#mine .choices small {font-size:clamp(11px,3.4vw,14px)}
#mine .objective {font-size:clamp(11px,3.45vw,14px);line-height:1.2}
#mine .objective span:first-child {max-width:49%}
#mine .hero-title {font-size:clamp(24px,7vw,32px)}
#mine .panel {max-height:96dvh;overflow-y:auto}
#mine .tile {max-height:none}
'''
files['stage.css']=re.sub(r'/\*.*?\*/','',files['stage.css'],flags=re.S)
core=(game/'stage-core.js').read_text()
core=core[:core.index('  function seasonStage')]+core[core.index('  class Run'):].replace('lanes, seasonStage','lanes')
core=re.sub(r'//[^\n]*','',core.replace('形がちがう','Invalid record'))
fx=(game/'sound.js').read_text().splitlines()
assert 'const fx' in fx[36] and 'play(k' in fx[92]
sound='\n'.join(fx[1:12]+fx[13:37]+fx[38:41]+fx[53:55]+['return {init,']+fx[91:93]+['};})();'])
files['bundle.js']='window.stageOffline='+json.dumps(rows,ensure_ascii=False)+';\nwindow.stageFaces='+json.dumps(faces)+';\nwindow.CHARS=[null,[2,"Ameria","Amethyst"],[3,"Roze","Rose Quartz"],null,null,[6,"Ruri","Lapis Lazuli"],null,[8,"Shitora","Citrine"]];\n'+core+'\n'+sound+'\n'+(here/'next.js').read_text()
target=Path(sys.argv[1]) if len(sys.argv)>1 else game.parent/'ai-reports/codex/Ishiken-Gem-Dig-EN-Preview.zip'
target.parent.mkdir(exist_ok=True,parents=True)
with ZipFile(target,'w') as out:
    for key,payload in files.items():
        if isinstance(payload,str):
            assert 'Amelia' not in payload
            assert not re.search(r'[ぁ-龥]|https?://|fetch\(|localStorage|serviceWorker',payload),key
        out.writestr(ZipInfo(key),payload,compress_type=ZIP_DEFLATED)
print(target.name,len(files),target.stat().st_size)
