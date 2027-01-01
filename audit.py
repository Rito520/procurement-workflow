"""Run the reconciliation query on the simulated request and event ledger."""
import csv,json,sqlite3,sys
from pathlib import Path
base=Path(__file__).parent
source=Path(sys.argv[1]) if len(sys.argv)>1 else base/'example.json'
rows=json.loads(source.read_text(encoding='utf8'))
db=sqlite3.connect(':memory:')
db.executescript('''
CREATE TABLE requests(id TEXT PRIMARY KEY,dept TEXT,status TEXT,price INTEGER,qty INTEGER,received INTEGER,po TEXT);
CREATE TABLE events(id TEXT,action TEXT,units INTEGER);
''')
db.executemany('insert into requests values(:id,:dept,:status,:price,:qty,:received,:po)',rows)
db.executemany('insert into events values(?,?,?)',[(r['id'],h['action'],h['units']) for r in rows for h in r['history']])
cur=db.execute((base/'audit.sql').read_text(encoding='utf8'))
report=cur.fetchall()
with (base/'audit.csv').open('w',encoding='utf-8-sig',newline='') as f:
    csv.writer(f).writerows([[c[0] for c in cur.description]]+report)
for r in report:print(*r)
if any(r[-1] for r in report):raise SystemExit('Receipt discrepancy')
if len(sys.argv)==1:
    assert sum(r[3] for r in report)==20400
    assert sum(r[4] for r in report)==9600
    assert sum(r[5] for r in report)==10800
