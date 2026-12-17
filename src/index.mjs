import { applyUpdater } from './host/updater.mjs'

export const name = 'petit-planner-updater'
export const inject = ['typert', 'typertGateway']

export function apply(ctx) {
  ctx.inject(['settings'], scope => {
    scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber), 'petit-planner: disable generated settings form')
  })
  applyUpdater(ctx)
}
