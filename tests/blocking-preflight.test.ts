import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { expect, it } from 'vitest'

it('stopt preflight bij een hook-dialoog en toont de beslissing aan de gebruiker', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ens-blocked-preflight-'))
  try {
    const scripts = path.join(root, 'scripts')
    const loader = path.join(root, 'node_modules/tsx/dist')
    const bin = path.join(root, 'bin')
    fs.mkdirSync(scripts, { recursive: true })
    fs.mkdirSync(loader, { recursive: true })
    fs.mkdirSync(bin)
    fs.writeFileSync(path.join(scripts, 'agent-smoketest.ts'), '')
    fs.writeFileSync(path.join(loader, 'loader.mjs'), '')
    fs.writeFileSync(path.join(bin, 'node'), '#!/bin/sh\nprintf \'%s\\n\' \'{"codex":{"status":"blocked","blockingGate":{"name":"hook review","excerpt":"Trust New hook - review required"}}}\'\n', { mode: 0o755 })

    const source = fs.readFileSync('scripts/collab-preflight.sh', 'utf8')
    const block = source.split('# A startup smoke test checks the actual pane before a team is created.')[1]
      ?.split('# ─── Decide which agents to spawn ───')[0]
    expect(block).toBeDefined()
    const script = [
      'set -uo pipefail',
      `SCRIPT_DIR='${scripts}'`,
      "REQUESTED_AGENTS='codex'",
      'fail() { local code=$1; shift; printf "%s\\n" "$*" >&2; exit "$code"; }',
      '# A startup smoke test checks the actual pane before a team is created.',
      block,
    ].join('\n')
    const result = spawnSync('/bin/bash', ['-c', script], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } })
    expect(result.status, result.stderr).toBe(9)
    expect(result.stderr).toContain('codex: hook review')
    expect(result.stderr).toContain('Trust New hook - review required')
    expect(result.stderr).toContain("start 'codex' in een terminal")
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
