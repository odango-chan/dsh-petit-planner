import { applyUpdater } from './host/updater.mjs'

export const name = 'petit-planner-updater'
export const inject = ['typert', 'typertGateway']

export function apply(ctx) {
  ctx.inject(['settings'], scope => {
    scope.settings.configure({ auto: false }, ctx.fiber)
  })
  applyUpdater(ctx)
}
