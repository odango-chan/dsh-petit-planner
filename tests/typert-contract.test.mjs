import assert from 'node:assert/strict'
import test from 'node:test'

import { TYPERT_REMOTE } from '../src/remote.mjs'
import { TYPERT } from '../src/typert.mjs'

test('Host TYPERT contribution registers the same strict descriptors as Client Remote', () => {
  assert.equal(TYPERT.package, 'dsh-petit-planner')
  assert.equal(TYPERT.face, 'host')
  assert.equal(TYPERT.invocations.length, 2)
  assert.deepEqual(
    TYPERT.invocations.map(item => item.id).sort(),
    TYPERT_REMOTE.descriptors.map(item => item.id).sort(),
  )
  for (const descriptor of TYPERT.invocations) {
    assert.equal(descriptor.service, 'petitPlannerUpdater')
    assert.equal(descriptor.invocation.kind, 'direct')
    assert.equal(descriptor.parameters.length, 0)
    assert.equal(descriptor.result.mode, 'strict')
  }
  assert.deepEqual(
    TYPERT.model.services[0].members.map(member => member.name).sort(),
    ['checkUpdates', 'getStatus'],
  )
})
