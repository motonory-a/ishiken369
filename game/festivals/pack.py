"""Four playable events in a standalone page. No release calendar or storage."""
from pathlib import Path
import json, sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'spring'))
from pack_spring import JA, build

rows=json.loads((HERE/'stages.json').read_text())
words=dict(JA,title='季節のキラキラ発掘',series='夏祭りからクリスマスまで',next='次の季節へ',
           names=[[r['name'],r['season']['goal'],r['season']['hint'],r['season']['short']] for r in rows])
if __name__=='__main__':
    build(words,rows,"festivals.html")
