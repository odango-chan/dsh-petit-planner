"""Validate the pinned bundled item catalog and its visual-evidence links."""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
refs = root / "skills/outdoor-planning/references"
catalog = refs / "catalog"
counts = dict(furniture=212, decoration=251, utility=88, greenery=57,
              outdoor=59, fixture=13, other=8)
ids = set()
reviewed = set()
matched = set()
unmatched = set()
for category, count in counts.items():
    path = catalog / (category + ".jsonl")
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    assert len(rows) == count, category
    for row in rows:
        assert set(row) == {"id", "name", "en", "part", "series", "mainColors",
                            "icon", "visual", "wiki"}, row
        assert row["id"] and row["name"] and row["icon"]
        assert row["id"] not in ids, row["id"]
        ids.add(row["id"])
        assert isinstance(row["mainColors"], list)
        assert row["visual"] in {"REVIEWED_THUMBNAIL", "UNREVIEWED"}
        if row["visual"] == "REVIEWED_THUMBNAIL":
            reviewed.add(row["id"])
        assert row["wiki"] in {"EXACT_NAME_CANDIDATE", "NO_EXACT_NAME"}
        if row["wiki"] == "EXACT_NAME_CANDIDATE":
            matched.add(row["name"])
        else:
            unmatched.add(row["id"])

visual_doc = (refs / "item-aesthetics.md").read_text(encoding="utf-8")
visual_ids = re.findall(r"\| `([\w-]+)` /", visual_doc)
assert len(ids) == 688
assert len(visual_ids) == len(reviewed) == 53
assert set(visual_ids) == reviewed
assert len(matched) == 668 and len(unmatched) == 20
assert 688 - len(reviewed) == 635
index = (catalog / "README.md").read_text(encoding="utf-8")
for category in counts:
    assert f"./{category}.jsonl" in index
for item_id in unmatched:
    assert f"`{item_id}`" in index
assert "references/catalog/README.md" in (refs.parent / "SKILL.md").read_text(encoding="utf-8")
print("PASS: 688 unique catalog IDs; 53 linked thumbnail reviews; 668 exact-name candidates; 20 unresolved")
