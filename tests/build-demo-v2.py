import subprocess,json,sys
from pathlib import Path
if len(sys.argv) != 3:
 raise SystemExit('Usage: python tests/build-demo-v2.py <PetitMaker source checkout> <empty output directory>')
root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(parents=True,exist_ok=True)
if any(out.iterdir()):
 raise SystemExit('Refusing nonempty output directory; use a fresh demo directory')

p=subprocess.Popen(['node',str(root/'scripts/mcp/server.mts'),'--dir',str(out)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,cwd=root)
i=0
def req(method,args):
 global i
 i+=1
 p.stdin.write(json.dumps({'jsonrpc':'2.0','id':i,'method':method,'params':args})+'\n');p.stdin.flush()
 while True:
  line=p.stdout.readline()
  if not line: raise RuntimeError('MCP exited')
  o=json.loads(line)
  if o.get('id')==i:
   if 'error' in o: raise RuntimeError(o['error'])
   return o['result']
def tool(name,args={}):
 r=req('tools/call',{'name':name,'arguments':args})
 t='\n'.join(x.get('text','') for x in r.get('content',[]))
 print(name, t[:3500], flush=True)
 if r.get('isError'): raise RuntimeError(t)
 return t
def resource(uri):
 r=req('resources/read',{'uri':uri});text='\n'.join(x.get('text','') for x in r['contents']);print(uri,text[:2500],flush=True);return text
try:
 req('initialize',{'protocolVersion':'2025-03-26','capabilities':{},'clientInfo':{'name':'demo','version':'0.1'}})
 p.stdin.write(json.dumps({'jsonrpc':'2.0','method':'notifications/initialized'})+'\n');p.stdin.flush()
 print('tools:', [x['name'] for x in req('tools/list',{})['tools']],flush=True)
 tool('session_where')
 resource('petitmaker://map')
 tool('find_flat_areas',{'minWidth':28,'minHeight':33,'nearX':100,'nearY':70,'limit':3})
 tool('inspect_region',{'x1':100,'y1':70,'x2':127,'y2':102})
 for id in ['building-myhouse','crop-carrot','flower-daisy','flower-daisy-yellow','flower-daisy-cyan','path-cobblestone','tree-apple']:
  tool('get_catalog_item',{'id':id})
 tool('check_build',{'x1':100,'y1':70,'x2':127,'y2':102})
 def place(id,x,y): return tool('place_object',{'catalogId':id,'x':x,'y':y,'rotation':0})
 def road(x1,y1,x2,y2): return tool('build_road',{'catalogId':'path-cobblestone','x1':x1,'y1':y1,'x2':x2,'y2':y2,'width':1})
 place('building-myhouse',103,71)
 # Connected pedestrian route around house garden, vegetable plots and two breeding beds.
 road(102,78,125,78)
 road(105,76,105,78)
 road(102,78,102,94)
 road(102,94,125,94)
 road(111,78,111,102)
 road(125,70,125,102)
 road(114,70,125,70)
 road(114,70,114,102)
 road(111,86,125,86)
 road(111,102,125,102)
 # 30 carrots, three rows of ten; open aisles and a road connection at each end.
 for y in (71,73,75):
  for x in range(115,125): place('crop-carrot',x,y)
 # 20 white/yellow parents, checkerboard. Rows y80 and y83 are open planting soil.
 for j,y in enumerate((81,82)):
  for i,x in enumerate(range(115,125)):
   place('flower-daisy' if (i+j)%2==0 else 'flower-daisy-yellow',x,y)
 # 20 teal parents; rows y88 and y91 remain open planting soil.
 for y in (89,90):
  for x in range(115,125): place('flower-daisy-cyan',x,y)
 # 20 empty parent slots (115..124, y97..98) and open offspring strips y96/y99:
 # reserved for pink/lime once actually available in the game and catalog.
 # 24 decorative flowers as coherent strips, separate from breeding blocks.
 for j,y in enumerate((80,82,86,88)):
  for x in range(103,109): place('flower-daisy' if j%2==0 else 'flower-daisy-yellow',x,y)
 for x,y in [(104,84),(108,84),(104,91),(108,91)]: place('tree-apple',x,y)
 # Inspect actual editor results, save a new map only.
 tool('get_objects',{'x1':100,'y1':70,'x2':127,'y2':102})
 tool('check_build',{'x1':100,'y1':70,'x2':127,'y2':102})
 tool('evaluate_map')
 resource('petitmaker://map')
 tool('session_save_map',{'path':'cottage-garden-v2.json'})
 tool('session_open_map',{'path':'cottage-garden-v2.json'})
 result=tool('check_build',{'x1':100,'y1':70,'x2':127,'y2':102})
 # Residential access comes from the west only. This is intentionally asymmetric;
 # accept ONLY the mirror-image heuristic if returned, never connection or other faults.
 if 'No fault found' not in result:
  import re
  assert re.fullmatch(r'The layout is \d+% its own mirror image about the vertical line axisX 119\.5, so it was meant to match, but \d+ cells do not: [^\n]+\.',result.strip()), result
  print('ADVISORY: intentionally west-facing access; symmetry heuristic retained in report.')

except Exception as e: print('ERROR:',e);raise
finally:
 p.stdin.close();p.wait(timeout=20)

