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
assert manifest["exports"]["./typert"] == "./src/typert.mjs"
assert manifest["exports"]["./client"] == "./lib/client.js"
assert manifest["dsh"]["client"]["platform"] == "web"
assert manifest["dsh"]["client"]["immediately"] is True
assert manifest["dsh"]["client"]["inject"] == ["@deepseek-ai/dsh-api-gateway"]
assert "@deepseek-ai/dsh-api-gateway/client" in manifest["dsh"]["client"]["external"]
assert "@deepseek-ai/dsh-typert-protocol" in manifest["peerDependencies"]
assert manifest["devDependencies"]["@deepseek-ai/dsh-typert-protocol"] == "0.3.0-rc.3"
assert "@deepseek-ai/dsh-typert-protocol/remote-info" not in manifest["dsh"]["client"]["external"]
host_entry = (root / "src/index.mjs").read_text()
remote_contract = (root / "src/remote.mjs").read_text()
host_service = (root / "src/host/updater.mjs").read_text()
typert_host = (root / "src/typert.mjs").read_text()
client_entry = (root / "src/client/index.mjs").read_text()
assert "petit-planner-updater" in host_entry and "applyUpdater(ctx)" in host_entry
assert "TYPERT_REMOTE.descriptors" in typert_host
assert "TypertRemoteService" in host_service and "readUpdaterStatus" in host_service
assert "ctx.typert.remotes.register" not in host_service
assert "'petitPlanner/getStatus'" in remote_contract and "'petitPlanner/checkUpdates'" in remote_contract
assert "ctx.remote.$mount(TYPERT_REMOTE)" in client_entry
assert "dsh-petit-planner/remote" in client_entry
assert "plugins.row.config" in client_entry
assert "dsh-petit-planner#petit-planner-updater" in client_entry
skill = (root / "skills/outdoor-planning/SKILL.md").read_text()
front = yaml.safe_load(skill.split("---", 2)[1])
assert front["name"] == "outdoor-planning"
for term in ["库存", "负载", "杂交", "确认", "未知", "3D", "check_build", "evaluate_map"]:
    assert term in skill
print("PASS: manifest, scoped preset, MCP config, skill front matter and core constraints (static only)")
