from pathlib import Path
import sys
from pack import rows, words
from pack_next import render
from test_next import run
if __name__=='__main__':
    assert Path(sys.argv[1]).read_text()==render(words,rows)
    run(sys.argv[1],"ja",{r["id"]:2 for r in rows})
