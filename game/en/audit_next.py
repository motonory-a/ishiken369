"""Before sharing a review archive, compare all ten stages and assets with their sources."""
import json,hashlib,re
from pathlib import Path
from zipfile import ZipFile
g=Path(__file__).resolve().parents[1]
path=g.parent/'ai-reports/codex/Ishiken-Gem-Dig-EN-Preview.zip'
with ZipFile(path) as z:
    assert z.testzip() is None
    source=json.loads((g/'stages.json').read_text())[:5]+json.loads((g/'stages-next.json').read_text())
    js=z.read('bundle.js').decode()
    stages=json.loads(js.split('=',1)[1].split(';\n',1)[0])
    assert len(source)==len(stages)==10
    for ja,en in zip(source,stages):
        assert ja.pop('name')!=en.pop('name')
        assert ja['goal'].pop('text')!=en['goal'].pop('text')
        if ja['id'] in (1,10):
            assert ja['mechanics'].pop('line')!=en['mechanics'].pop('line')
        assert ja==en,ja['id']
        assert ja['background'] in z.namelist()
    for f in z.namelist():
        if f.endswith('.webp'):
            assert z.read(f)==(g/f).read_bytes(),f
    assert not re.search(r'[ぁ-龥]|https?://|fetch\(|localStorage|serviceWorker',js)
    print(len(stages),len(z.namelist()),hashlib.sha256(path.read_bytes()).hexdigest())
