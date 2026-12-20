"""Check bundled visual evidence against a local, pinned PetitMaker checkout.

Developer-only; no download, no game asset extraction, no runtime dependency.
Usage: python scripts/verify-catalog-images.py /path/to/PetitMaker
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
root = Path(__file__).resolve().parents[1]
catalog = root / "skills/outdoor-planning/references/catalog"
upstream = Path(sys.argv[1])
expected = "b334d02681a93476af30f55582883b2c6470b141"
revision = subprocess.check_output(
    ["git", "-C", str(upstream), "rev-parse", "HEAD"], text=True
).strip()
if revision != expected:
    raise SystemExit(f"Different upstream: {revision}; expected {expected}. Refresh required.")

def records(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]

names = ("furniture", "decoration", "utility", "greenery", "outdoor", "fixture", "other")
items = {x["id"]: x for name in names for x in records(catalog / (name + ".jsonl"))}
evidence = {x["id"]: x for x in records(catalog / "image-provenance.jsonl")}
assert items.keys() == evidence.keys()
bad = []
for item_id, item in items.items():
    path = upstream / "src/assets/icons/catalog" / (item["icon"] + ".png")
    actual = hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None
    if actual != evidence[item_id]["sha256"]:
        bad.append(item_id)
if bad:
    raise SystemExit("Missing/changed images; visual re-review needed:\n" + "\n".join(bad))
print(f"PASS: {len(items)} source images match pinned hashes")
