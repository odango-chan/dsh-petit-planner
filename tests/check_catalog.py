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
contact = set()
palettes = {}
matched = set()
unmatched = set()
for category, count in counts.items():
    path = catalog / (category + ".jsonl")
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    assert len(rows) == count, category
    for row in rows:
        assert set(row) == {"id", "name", "en", "part", "series", "mainColors",
                            "icon", "visual", "wiki", "appearance", "palette"}, row
        assert row["id"] and row["name"] and row["icon"]
        assert row["id"] not in ids, row["id"]
        ids.add(row["id"])
        assert isinstance(row["mainColors"], list)
        assert isinstance(row["appearance"], str) and row["appearance"].strip()
        assert 1 <= len(row["palette"]) <= 4
        assert all(re.fullmatch(r"#[0-9a-f]{6}", c) for c in row["palette"])
        palettes[row["id"]] = row["palette"]
        assert row["visual"] in {"REVIEWED_THUMBNAIL", "REVIEWED_CONTACT_SHEET"}
        if row["visual"] == "REVIEWED_THUMBNAIL":
            reviewed.add(row["id"])
        else:
            contact.add(row["id"])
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
assert len(contact) == 635 and reviewed.isdisjoint(contact)
assert reviewed | contact == ids
evidence_ids = set()
for line in (catalog / "image-provenance.jsonl").read_text(encoding="utf-8").splitlines():
    row = json.loads(line)
    assert row["id"] not in evidence_ids and row["id"] in ids
    evidence_ids.add(row["id"])
    assert re.fullmatch(r"[0-9a-f]{64}", row["sha256"])
    assert [x["hex"] for x in row["palette"]] == palettes[row["id"]]
    assert all(0 <= x["pct"] <= 100 for x in row["palette"])
    assert 0 <= row["saturation"] <= 1 and row["iconAspect"] > 0
assert evidence_ids == ids
selection = (refs / "material-selection.md").read_text(encoding="utf-8")
for item_id in re.findall(r"`((?:furniture|utility|decoration)-[\w-]+)`", selection):
    assert item_id in ids, item_id
index = (catalog / "README.md").read_text(encoding="utf-8")
for category in counts:
    assert f"./{category}.jsonl" in index
for item_id in unmatched:
    assert f"`{item_id}`" in index
assert "references/catalog/README.md" in (refs.parent / "SKILL.md").read_text(encoding="utf-8")
print("PASS: 688 unique catalog IDs; 53 detailed + 635 contact-sheet reviews; 688 palette and provenance records; 668 exact-name candidates; 20 unresolved")
