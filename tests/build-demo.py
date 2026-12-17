import subprocess,json,sys
from pathlib import Path
if len(sys.argv) != 3:
 raise SystemExit('Usage: python tests/build-demo.py <PetitMaker source checkout> <empty output directory>')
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
 tool('find_flat_areas',{'minWidth':22,'minHeight':15,'nearX':80,'nearY':70,'limit':3})
 tool('inspect_region',{'x1':100,'y1':70,'x2':121,'y2':84})
 for id in ['building-myhouse','crop-carrot','flower-daisy','flower-daisy-yellow','path-cobblestone','tree-apple']:
  tool('get_catalog_item',{'id':id})
 tool('check_build',{'x1':100,'y1':70,'x2':121,'y2':84})
 def place(id,x,y): return tool('place_object',{'catalogId':id,'x':x,'y':y,'rotation':0})
 def road(x1,y1,x2,y2): return tool('build_road',{'catalogId':'path-cobblestone','x1':x1,'y1':y1,'x2':x2,'y2':y2,'width':1})
 place('building-myhouse',103,71)
 # Common walking spine and side branch from house toward growing areas.
 road(102,77,121,77)
 road(105,76,105,77)
 road(111,77,111,84)
 road(121,70,121,84)
 road(113,70,121,70)
 road(102,77,102,84)
 road(102,84,121,84)
 road(113,70,113,77)
 road(119,70,119,77)
 # Small production garden, rows with unplanted aisle.
 for y in (71,73):
  for x in range(114,119): place('crop-carrot',x,y)
 # Ornamental and experimental breeding bed, pairs and open cells between groups.
 for y in (79,82):
  for x,id in [(114,'flower-daisy'),(115,'flower-daisy-yellow'),(118,'flower-daisy-yellow'),(119,'flower-daisy')]:
   place(id,x,y)
 # Two trees frame the house garden and two small ornamental beds by the walkway.
 place('tree-apple',101,80)
 place('tree-apple',106,82)
 for x in range(103,109):
  place('flower-daisy',x,79)
 # Inspect actual editor results, save a new map only.
 tool('get_objects',{'x1':100,'y1':70,'x2':121,'y2':84})
 tool('check_build',{'x1':100,'y1':70,'x2':121,'y2':84})
 tool('evaluate_map')
 resource('petitmaker://map')
 tool('session_save_map',{'path':'cottage-garden.json'})
 tool('session_open_map',{'path':'cottage-garden.json'})
 assert 'No fault found' in tool('check_build',{'x1':100,'y1':70,'x2':121,'y2':84})
except Exception as e: print('ERROR:',e);raise
finally:
 p.stdin.close();p.wait(timeout=20)
