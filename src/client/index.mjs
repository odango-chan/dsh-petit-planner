import { createElement, useEffect, useState } from 'react'
import { TYPERT_REMOTE } from '../remote.mjs'

const NAME = 'petit-planner-updater'
const NAMESPACE = 'petitPlannerSettings'
const SLOT_KEY = 'dsh-petit-planner#petit-planner-updater'
const PETITMAKER_URL = 'https://petitmaker.cc/'

const zh = {
  summary: '查看 Petit Planner 的 Skill 与 Knowledge 版本及更新来源状态。',
  title: '星布谷地 · Petit Planner',
  description: 'Plugin、Skill 与 Knowledge 独立管理。Plugin 更新由 DSH Plugin Manager 负责。',
  plugin: 'Plugin 版本',
  skill: 'Skill 版本',
  skillState: 'Skill 状态',
  knowledge: 'Knowledge 版本',
  knowledgeState: 'Knowledge 状态',
  notInstalled: '未安装',
  invalid: '状态异常',
  active: '目录已激活（完整性未复核）',
  source: '发布来源',
  sourceUnavailable: '尚未配置',
  check: '检查更新',
  checking: '检查中…',
  skillSource: 'Skill 发布来源',
  knowledgeSource: 'Knowledge 发布来源',
  noNetwork: '尚未配置发布渠道，本次未发起网络请求。',
  error: '读取失败',
}
const en = {
  summary: 'View Petit Planner Skill and Knowledge versions and release-source status.',
  title: 'Petit Planet · Petit Planner',
  description: 'Plugin, Skill and Knowledge are managed independently. DSH Plugin Manager owns Plugin updates.',
  plugin: 'Plugin version',
  skill: 'Skill version',
  skillState: 'Skill state',
  knowledge: 'Knowledge version',
  knowledgeState: 'Knowledge state',
  notInstalled: 'Not installed',
  invalid: 'Invalid',
  active: 'Directory active (integrity not re-verified)',
  source: 'Release source',
  sourceUnavailable: 'Not configured',
  check: 'Check updates',
  checking: 'Checking…',
  skillSource: 'Skill release source',
  knowledgeSource: 'Knowledge release source',
  noNetwork: 'No release channel is configured. No network request was made.',
  error: 'Read failed',
}

function row(label, value) {
  return createElement('div', {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: '16px',
      padding: '8px 0',
      borderBottom: '1px solid var(--dsh-border, #8884)',
    },
  },
  createElement('span', { style: { opacity: 0.8 } }, label),
  createElement('strong', null, value))
}

function SettingsPage({ api, t, view }) {
  const [status, setStatus] = useState(undefined)
  const [checkResult, setCheckResult] = useState(undefined)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(undefined)

  useEffect(() => {
    let live = true
    api.getStatus().then(result => {
      if (!live) return
      if (result.ok) setStatus(result.value)
      else setError(result.error?.message ?? t('error'))
    }).catch(reason => {
      if (live) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { live = false }
  }, [api, t])

  if (view === 'summary') return t('summary')

  const check = async () => {
    setLoading(true)
    setError(undefined)
    try {
      const result = await api.checkUpdates()
      if (result.ok) setCheckResult(result.value)
      else setError(result.error?.message ?? t('error'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setLoading(false)
    }
  }

  const stateLabel = state => state === 'ACTIVE_UNVERIFIED' ? t('active')
    : state === 'INVALID' ? t('invalid') : t('notInstalled')

  return createElement('section', { style: { display: 'grid', gap: '12px', padding: '4px 0' } },
    createElement('div', null,
      createElement('strong', null, t('title')),
      createElement('p', { style: { margin: '6px 0 0', opacity: 0.75 } }, t('description'))),
    status ? createElement('div', null,
      row(t('plugin'), status.pluginVersion),
      row(t('skill'), status.skillVersion ?? t('notInstalled')),
      row(t('skillState'), stateLabel(status.skillState)),
      row(t('knowledge'), status.knowledgeVersion ?? t('notInstalled')),
      row(t('knowledgeState'), stateLabel(status.knowledgeState)),
      row(t('source'), status.releaseSourceConfigured ? t('active') : t('sourceUnavailable')))
      : createElement('p', null, loading ? t('checking') : '…'),
    createElement('button', { type: 'button', disabled: loading, onClick: check },
      loading ? t('checking') : t('check')),
    checkResult ? createElement('div', { style: { display: 'grid', gap: '6px' } },
      row(t('skillSource'), checkResult.skill.state),
      row(t('knowledgeSource'), checkResult.knowledge.state),
      createElement('p', { style: { margin: 0, opacity: 0.75 } }, t('noNetwork')))
      : null,
    error ? createElement('p', { role: 'alert', style: { color: 'var(--dsh-danger, #b44)' } }, error) : null)
}

/** Minimal smoke-test action: open the official PetitMaker site in DSH's shipped Browser tab. */
function PetitMakerBrowserAction({ available, open }) {
  return createElement('button', {
    type: 'button',
    disabled: !available,
    onClick: open,
    title: available
      ? '在 DSH 右侧内嵌浏览器中打开 PetitMaker'
      : '当前 Web profile 未启用 DSH Sidebar Browser',
    'aria-label': available ? '打开 PetitMaker 3D 规划器' : 'DSH 内嵌浏览器未启用',
  }, available ? '打开 PetitMaker 3D' : '内嵌浏览器未启用')
}

/** Register the settings row and mount the Host Remote contribution for this Client fiber. */
export async function apply(ctx) {
  await ctx.effect(async () => {
    const unmountRemote = await ctx.remote.$mount(TYPERT_REMOTE)
    ctx.inject([
      'remote', 'remote.petitPlanner', 'slots', 'locale',
      'sidebarRight', 'sidebarRightTabs',
    ], scope => {
      const api = scope.remote.petitPlanner
      scope.effect(() => scope.locale.register(NAMESPACE, { zh, en }), 'petit-planner: settings locale')
      scope.effect(() => scope.slots.inject('plugins.row.config', () => scope.slots.register({
        name: 'plugins.row.config',
        key: SLOT_KEY,
        locale: NAMESPACE,
        inject: () => ({ api }),
      }, SettingsPage)), 'petit-planner: Plugins settings row')
      scope.effect(() => scope.slots.inject('conversation.session.header.actions', () => scope.slots.register({
        name: 'conversation.session.header.actions',
        id: 'petit-planner-open-petitmaker',
        inject: sessionId => ({
          available: scope.sidebarRightTabs.get('browser') !== undefined,
          open: () => {
            if (scope.sidebarRightTabs.get('browser') === undefined) return
            scope.sidebarRight.openTabIn(sessionId, 'browser', { params: { url: PETITMAKER_URL } })
          },
        }),
      }, PetitMakerBrowserAction)), 'petit-planner: open PetitMaker in DSH Browser')
    })
    return async () => { await unmountRemote() }
  }, 'petit-planner: Client settings')
}

export const name = NAME
export const inject = ['remote']
