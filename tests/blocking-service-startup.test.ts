import fs from 'fs'
import path from 'path'
import { afterEach, expect, it, vi } from 'vitest'
import type { EnsembleTeam } from '../types/ensemble'

afterEach(() => {
  for (const name of ['blocked-service.prompt.txt', 'blocked-service.sessions']) {
    fs.rmSync(path.join(process.cwd(), 'tmp', name), { force: true })
  }
  vi.useRealTimers()
  vi.resetModules()
  vi.doUnmock('../lib/ensemble-registry')
  vi.doUnmock('../lib/agent-spawner')
  vi.doUnmock('../lib/hosts-config')
  vi.doUnmock('../lib/agent-runtime')
  vi.doUnmock('../lib/agent-config')
  vi.doUnmock('../lib/collab-paths')
})

it('breekt teamstart af zonder promptinjectie bij een hook-vertrouwensdialoog', async () => {
  vi.useFakeTimers()
  vi.resetModules()
  const team: EnsembleTeam = {
    id: 'blocked-team-id', name: 'blocked-team', description: 'test', status: 'active',
    agents: [{ agentId: 'agent-1', name: 'codex-1', program: 'codex', role: 'lead', hostId: 'local', status: 'active' }],
    createdBy: 'test', createdAt: new Date().toISOString(), feedMode: 'live',
  }
  const promptFile = path.join(process.cwd(), 'tmp', 'blocked-service.prompt.txt')
  const runtime = {
    capturePane: vi.fn(async () => 'Event PostCompact\nTrust New hook - review required\n❯'),
    sendKeys: vi.fn(async () => {}),
    pasteFromFile: vi.fn(async () => {}),
    getForegroundCommand: vi.fn(async () => 'codex'),
  }
  vi.doMock('../lib/ensemble-registry', () => ({
    createTeam: vi.fn(() => team), updateTeam: vi.fn(), appendMessage: vi.fn(),
    getTeam: vi.fn(() => team), getMessages: vi.fn(() => []), loadTeams: vi.fn(() => []),
  }))
  vi.doMock('../lib/agent-spawner', () => ({
    spawnLocalAgent: vi.fn(async () => ({ id: 'agent-1' })),
    killLocalAgent: vi.fn(), spawnRemoteAgent: vi.fn(), killRemoteAgent: vi.fn(),
    postRemoteSessionCommand: vi.fn(), isRemoteSessionReady: vi.fn(), getAgentTokenUsage: vi.fn(),
  }))
  vi.doMock('../lib/hosts-config', () => ({
    isSelf: vi.fn(() => true), getSelfHostId: vi.fn(() => 'local'), getHostById: vi.fn(),
  }))
  vi.doMock('../lib/agent-runtime', () => ({ getRuntime: vi.fn(() => runtime) }))
  vi.doMock('../lib/agent-config', () => ({
    resolveAgentProgram: vi.fn(() => ({ readyMarker: '❯', inputMethod: 'sendKeys' })),
    resolveAgentProgramDetailed: vi.fn(() => ({ agent: { command: 'codex' }, how: 'exact', requested: 'codex' })),
    availableAgentKeys: vi.fn(() => ['codex']),
  }))
  vi.doMock('../lib/collab-paths', () => ({
    ensureCollabDirs: vi.fn(), collabPromptFile: vi.fn(() => promptFile),
    collabSessionsFile: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.sessions')),
    collabDeliveryFile: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.delivery')),
    collabSummaryFile: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.summary')),
    collabMessagesFile: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.messages')),
    collabRuntimeDir: vi.fn(() => path.join(process.cwd(), 'tmp')),
    collabFinishedMarker: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.finished')),
    collabBridgePosted: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.posted')),
    collabBridgeResult: vi.fn(() => path.join(process.cwd(), 'tmp', 'blocked-service.result')),
  }))
  fs.mkdirSync(path.dirname(promptFile), { recursive: true })
  const { createEnsembleTeam } = await import('../services/ensemble-service')
  const creation = createEnsembleTeam({ name: team.name, description: team.description, agents: [{ program: 'codex' }] })
  const outcome = expect(creation).rejects.toThrow(/hook review/)
  await vi.advanceTimersByTimeAsync(6000)
  await outcome
  expect(runtime.sendKeys).not.toHaveBeenCalled()
  expect(runtime.pasteFromFile).not.toHaveBeenCalled()
}, 10000)
