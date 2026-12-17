import json
from pathlib import Path
import yaml

root = Path(__file__).resolve().parents[1]
class Loader(yaml.SafeLoader): pass
Loader.add_constructor("tag:yaml.org,2002:js", lambda loader, node: loader.construct_scalar(node))
manifest = json.loads((root / "package.json").read_text())
patch = yaml.load((root / manifest["dsh"]["bundle"]["patch"]).read_text(), Loader=Loader)
assert len(patch) == 1 and list(patch[0]) == ["insert"]
assert len(patch[0]["insert"]) == 2
entries = {entry["id"]: entry for entry in patch[0]["insert"]}
updater = entries["petit-planner-updater"]
assert updater["name"] == manifest["name"]
row = entries["preset-petit-planner"]
assert row["name"] == "@deepseek-ai/dsh-agent-preset"
assert row["config"]["id"] == "petit-planner"
plugins = {p["id"]: p for p in row["config"]["plugins"]}
assert len(plugins) == len(row["config"]["plugins"])
assert not {"tool-bash", "tool-pwsh", "tool-fs", "llm"} & plugins.keys()
mcp = plugins["mcp-petitmaker"]["config"]
assert mcp["transport"] == "stdio" and mcp["serverName"] == "petitmaker"
assert "petitmaker-mcp@2.5.882" in mcp["args"]
assert "env" not in mcp
skill_config = plugins["skill-filesystem"]["config"]
assert skill_config["customSkillDirs"] == ["dshPath('data', 'petit-planner', 'skills', 'current')"]
assert "dsh-petit-planner/package.json" in skill_config["bundledSkillDir"]
assert manifest["main"] == "./src/index.mjs"
assert manifest["exports"]["./remote"] == "./src/remote.mjs"
assert "@deepseek-ai/dsh-typert-protocol" in manifest["peerDependencies"]
skill = (root / "skills/outdoor-planning/SKILL.md").read_text()
front = yaml.safe_load(skill.split("---", 2)[1])
assert front["name"] == "outdoor-planning"
for term in ["库存", "负载", "杂交", "确认", "未知", "3D", "check_build", "evaluate_map"]:
    assert term in skill
print("PASS: manifest, scoped preset, MCP config, skill front matter and core constraints (static only)")
