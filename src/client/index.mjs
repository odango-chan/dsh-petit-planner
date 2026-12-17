import { createElement, useEffect, useRef, useState } from 'react'
import { TYPERT_REMOTE } from '../remote.mjs'

const NAME = 'petit-planner-updater'
const NAMESPACE = 'petitPlannerSettings'
const SLOT_KEY = 'dsh-petit-planner#petit-planner-updater'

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

/** One explicit click opens the current Agent's official pairing URL; poll only while awaiting confirmation. */
function PetitMakerBrowserAction({ sessionId, useSessions, available, api, open }) {
  const preset = useSessions(state => state.byId[sessionId]?.projectionValues?.agentPreset)
  const [state, setState] = useState('IDLE')
  const generation = useRef(0)
  const active = useRef(false)
  useEffect(() => {
    active.current = false
    generation.current++
    setState('IDLE')
    return () => { generation.current++; active.current = false }
  }, [sessionId, preset])

  useEffect(() => {
    if (state !== 'WAITING') return
    let stopped = false
    let timer
    const deadline = Date.now() + 180000
    const poll = async () => {
      if (stopped) return
      if (Date.now() >= deadline) { setState('TIMEOUT'); return }
      try {
        const status = await api.getConnection(sessionId, false)
        if (stopped) return
        if (status.ok && status.value.state === 'CONNECTED') { setState('CONNECTED'); return }
        if (status.ok && ['WRONG_MODE', 'NOT_READY'].includes(status.value.state)) { setState(status.value.state); return }
      } catch { /* retry only this read-only check while awaiting user confirmation */ }
      if (!stopped) timer = setTimeout(poll, 2000)
    }
    timer = setTimeout(poll, 2000)
    return () => { stopped = true; clearTimeout(timer) }
  }, [api, sessionId, state])

  if (preset !== 'petit-planner') return null
  const connect = async () => {
    if (!available || active.current || state === 'WAITING') return
    active.current = true
    const current = ++generation.current
    setState('CHECKING')
    try {
      const response = await api.getConnection(sessionId, true)
      if (current !== generation.current) return
      if (!response.ok) { setState('UNAVAILABLE'); return }
      const result = response.value
      if (result.state === 'WAITING') {
        if (!result.url || !/^https:\/\/petitmaker\.cc\/#pair=[0-9A-Z]{4}(?:-[0-9A-Z]{4}){3}$/.test(result.url)) {
          setState('UNAVAILABLE'); return
        }
        open(sessionId, result.url)
      }
      setState(result.state)
    } catch { if (current === generation.current) setState('UNAVAILABLE') }
    finally { if (current === generation.current) active.current = false }
  }
  const labels = {
    IDLE: '连接谷地工坊', CHECKING: '检查连接…', WAITING: '请在右侧确认连接',
    CONNECTED: '谷地工坊已连接', NOT_READY: '会话未就绪 · 重试',
    WRONG_MODE: '模式已变更', BUSY: '会话运行中 · 重试',
    UNAVAILABLE: '连接检查失败 · 重试', TIMEOUT: '连接等待超时 · 重试',
  }
  return createElement('button', {
    type: 'button', disabled: !available || state === 'CHECKING' || state === 'WAITING',
    onClick: connect,
    title: !available ? '当前 profile 未启用 DSH 内嵌浏览器'
      : state === 'CONNECTED' ? '已连接；点击重新检查状态，不打开第二张地图'
      : '打开同一 MCP 会话的配对页面，确认后自动检测连接状态',
  }, available ? labels[state] : '内嵌浏览器未启用')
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
        inject: () => ({
          api,
          available: scope.sidebarRightTabs.get('browser') !== undefined,
          open: (sessionId, url) => {
            if (scope.sidebarRightTabs.get('browser') === undefined) throw new Error('Browser unavailable')
            scope.sidebarRight.openTabIn(sessionId, 'browser', { params: { url } })
          },
        }),
      }, PetitMakerBrowserAction)), 'petit-planner: open PetitMaker in DSH Browser')
    })
    return async () => { await unmountRemote() }
  }, 'petit-planner: Client settings')
}

export const name = NAME
export const inject = ['remote']
