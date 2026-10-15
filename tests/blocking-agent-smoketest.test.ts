import { execFileSync, spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterAll, beforeAll, expect, it } from 'vitest'

const hasTmux = (() => {
  try { execFileSync('tmux', ['-V'], { stdio: 'ignore' }); return true } catch { return false }
})()

let root: string
beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'ens-blocked-'))
  const command = path.join(root, 'blocked-agent')
  fs.writeFileSync(command, [
    '#!/bin/sh',
    'if [ "$1" = --version ]; then echo blocked-agent; exit 0; fi',
    'printf "Codex 0.162.1\\n❯\\nEvent PostCompact\\nSource Plugin - claude-mem@claude-mem-local\\nMode Sync\\nTimeout 20s\\nTrust New hook - review required\\n t trust   esc back\\n"',
    'exec sleep 60',
  ].join('\n'), { mode: 0o755 })
  fs.writeFileSync(path.join(root, 'agents.json'), JSON.stringify({
    blocked: { name: 'blocked', command, flags: [], readyMarker: '❯', inputMethod: 'sendKeys', color: 'white', icon: '*' },
  }))
})
afterAll(() => { if (root) fs.rmSync(root, { recursive: true, force: true }) })

it.skipIf(!hasTmux)('meldt een hook-dialoog als geblokkeerd ondanks een ready-marker', async () => {
  const output = await new Promise<{ code: number | null; stdout: string }>((resolve, reject) => {
    const child = spawn(path.join(process.cwd(), 'node_modules/.bin/tsx'), ['scripts/agent-smoketest.ts', 'blocked', '--timeout', '3'], {
      cwd: process.cwd(),
      env: { ...process.env, ENSEMBLE_AGENTS_CONFIG: path.join(root, 'agents.json') },
    })
    let stdout = ''
    child.stdout.on('data', chunk => { stdout += chunk })
    child.on('error', reject)
    child.on('close', code => resolve({ code, stdout }))
  })
  const result = JSON.parse(output.stdout).blocked
  expect(output.code).toBe(1)
  expect(result.status).toBe('blocked')
  expect(result.blockingGate.name).toBe('hook review')
  expect(result.blockingGate.excerpt).toContain('Trust New hook - review required')
}, 10000)
