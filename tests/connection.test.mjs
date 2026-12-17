import test from 'node:test'
import assert from 'node:assert/strict'
import { parseConnectionResult, readConnection } from '../src/host/connection.mjs'
const link = 'https://petitmaker.cc/#pair=1ABC-2345-6789-ABCD'
const response = text => ({ isError: false, content: [{type:'text',text}] })
const waiting = response(`No PetitMaker tab is connected to this server yet.\n   ${link}`)
test('only official valid links are accepted, polling does not return the secret',()=>{
  assert.deepEqual(parseConnectionResult(waiting,true), {state:'WAITING',url:link})
  assert.deepEqual(parseConnectionResult(waiting,false), {state:'WAITING',url:null})
  assert.deepEqual(parseConnectionResult(response('No PetitMaker tab is connected to this server yet.\nhttps://petitmaker.cc.evil.example/#pair=1ABC-2345-6789-ABCD'),true),{state:'UNAVAILABLE',url:null})
  assert.deepEqual(parseConnectionResult(response('A PetitMaker tab is connected. The tools work now.'),true),{state:'CONNECTED',url:null})
  assert.deepEqual(parseConnectionResult({isError:true,content:waiting.content},true),{state:'UNAVAILABLE',url:null})
})
test('only current Petit Planner agent executes one read-only MCP call',async()=>{
  const agent={session:{},status:'idle'}
  let preset='petit-planner', current=agent, calls=0
  const ctx={agents:{get:()=>current},agentPresets:{presetForSession:()=>preset},tools:{get:(name,a)=>{assert.equal(name,'mcp__petitmaker__live_connect');assert.equal(a,agent);return {}},execute:async input=>{calls++;assert.equal(input.agent,agent);assert.equal(input.calls.length,1);assert.equal(input.calls[0].name,'mcp__petitmaker__live_connect');assert.equal(input.calls[0].arguments,'{}');return {results:[{result:waiting}]}}}}
  assert.deepEqual(await readConnection(ctx,'session',true),{state:'WAITING',url:link}); assert.equal(calls,1)
  preset='standard';assert.equal((await readConnection(ctx,'session',true)).state,'WRONG_MODE');assert.equal(calls,1)
  preset='petit-planner';agent.status='running';assert.equal((await readConnection(ctx,'session',true)).state,'BUSY');assert.equal(calls,1)
  current=undefined;assert.equal((await readConnection(ctx,'session',false)).state,'NOT_READY');assert.equal(calls,1)
})
