from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"en"))
from test_next import run

if __name__=="__main__":
    run(sys.argv[1],"ja",{"hina-2027":2,"hanami-2027":1})
