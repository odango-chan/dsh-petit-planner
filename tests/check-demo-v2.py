"""Check the actual exported map's geometry (not game breeding probability)."""
import json
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "examples/cottage-garden-v2.json").read_text())
assert data["templateId"] == "hexia"
by_cell = {}
for o in data["objects"]:
    by_cell.setdefault((o["x"], o["y"]), []).append(o["catalogId"])
assert Counter(o["catalogId"] for o in data["objects"])["building-myhouse"] == 1
for j, y in enumerate((81, 82)):
    for i, x in enumerate(range(115, 125)):
        assert by_cell[x, y] == ["flower-daisy" if (i+j)%2 == 0 else "flower-daisy-yellow"]
for y in (89, 90):
    for x in range(115,125):
        assert by_cell[x,y] == ["flower-daisy-cyan"]
for y in (80,83,88,91,96,97,98,99):
    for x in range(115,125):
        assert not by_cell.get((x,y)), (x,y)
for y in (71,73,75):
    for x in range(115,125):
        assert "crop-carrot" in by_cell[x,y]
for y in (80,82,86,88):
    for x in range(103,109):
        assert by_cell[x,y] == ["flower-daisy" if y in (80,86) else "flower-daisy-yellow"]
print("PASS: 40 breeding parents, 24 ornamental flowers, 30 crops; 40 empty offspring slots and 40 reserved parent/offspring slots; exported geometry only")
