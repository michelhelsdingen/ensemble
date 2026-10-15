import { describe, expect, it } from 'vitest'
import { detectBlockingGate, detectLiveGate } from '../lib/startup-gates'

const HOOK_REVIEW = [
  'Codex 0.162.1',
  '❯',
  'Event PostCompact',
  'Source Plugin - claude-mem@claude-mem-local',
  'Mode Sync',
  'Timeout 20s',
  'Trust New hook - review required',
  ' t trust   esc back',
].join('\n')

describe('detectBlockingGate', () => {
  it('herkent de echte hook-vertrouwensdialoog met zichtbare tekst', () => {
    const gate = detectBlockingGate(HOOK_REVIEW)
    expect(gate?.name).toBe('hook review')
    expect(gate?.excerpt).toContain('Event PostCompact')
    expect(gate?.excerpt).toContain('Trust New hook - review required')
    expect(gate?.excerpt).toContain('t trust   esc back')
    expect(detectLiveGate(HOOK_REVIEW)).toBeNull()
  })

  it('herkent een gewijzigde hook die opnieuw vertrouwen vraagt', () => {
    expect(detectBlockingGate('Hook PostCompact changed and needs trust again')?.name).toBe('hook changed')
  })

  it('negeert een beantwoorde dialoog in lange scrollback', () => {
    const cleanTail = Array.from({ length: 20 }, (_, i) => `schone regel ${i}`).join('\n')
    expect(detectBlockingGate(`${HOOK_REVIEW}\n${cleanTail}`)).toBeNull()
  })

  it('houdt de treffende regel in het excerpt als de dialoog vijftien regels beslaat', () => {
    const pane = ['Trust New hook - review required', ...Array.from({ length: 14 }, (_, i) => `detail ${i}`)].join('\n')
    expect(detectBlockingGate(pane)?.excerpt).toContain('Trust New hook - review required')
  })

  it.each([
    ['Do you trust the contents of this directory?\n› 1. Yes, continue', 'trust prompt', 'enter'],
    ['WARNING: Claude Code running in Bypass Permissions mode\n❯ 1. No, exit', 'bypass permissions warning', 'down-enter'],
    ['◆\n● No, exit (recommended)\n○ Yes, I accept the risks and want to skip permissions', 'skip permissions warning', 'down-enter'],
  ])('houdt bestaande dialoog %s buiten de blokkadelijst', (pane, name, keys) => {
    expect(detectBlockingGate(pane)).toBeNull()
    expect(detectLiveGate(pane)).toEqual({ name, keys })
  })
})
