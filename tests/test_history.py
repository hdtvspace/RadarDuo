"""Regression tests for the active-minute counter with old and current row formats."""
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest

MONITOR = Path(__file__).resolve().parents[1] / "monitor.py"

class HistoryTest(unittest.TestCase):
    def test_existing_rows_with_missing_rate(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)
            (base / "config.json").write_text(json.dumps({
                "name": "Fixture", "host": "fixture",
                "zone": "Europe/Berlin", "lat": 50.0, "lon": 8.0,
            }))
            (base / "input").mkdir()
            (base / "web").mkdir()
            t = int(time.time() // 60) * 60
            # 2.1 rows have 16 fields; older rows end at index 13.
            with sqlite3.connect(base / "history.sqlite") as db:
                db.execute("create table minutes(t integer primary key, metrics text, planes text)")
                for i, tail in enumerate([[True, 20, 12.3], [False, 21, None], [True]], 1):
                    stamp = t - i * 60
                    db.execute("insert into minutes values(?,?,?)",
                               (stamp, json.dumps([stamp] + [None] * 12 + tail), "[]"))
            env = dict(os.environ, APS_ONCE="1", READSB=str(base / "input"))
            p = subprocess.run([sys.executable, str(MONITOR), "config.json", "web"],
                               cwd=base, env=env, capture_output=True, text=True, timeout=50)
            self.assertEqual(p.returncode, 0, p.stderr)
            history = json.loads((base / "web/history.json").read_text())
            self.assertEqual(history["local"]["ok"], 2)
            self.assertEqual(history["local"]["coverage"], 4)
            self.assertEqual(len(history["series"]), 4)
            self.assertEqual(history["series"][-1][13], False)

if __name__ == "__main__":
    unittest.main()
