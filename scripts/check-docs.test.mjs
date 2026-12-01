import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

test('checks local Markdown links and whitespace outside fenced code', () => {
  const workspace = mkdtempSync(join(tmpdir(), 'banggala-docs-'))
  const script = fileURLToPath(new URL('./check-docs.mjs', import.meta.url))
  const write = (path, content) => writeFileSync(join(workspace, path), content, 'utf8')
  const run = () => spawnSync(process.execPath, [script], { cwd: workspace, encoding: 'utf8' })

  try {
    mkdirSync(join(workspace, 'docs', 'nested'), { recursive: true })
    mkdirSync(join(workspace, 'supabase'))
    write('AGENTS.md', '# Instruksi\n')
    write('README.md', [
      '[Panduan](docs/nested/panduan.md#alur--uji-1)',
      '[Eksternal](https://example.invalid/missing)',
      '[referensi]: supabase/PANDUAN.md',
      '~~~md',
      '[Contoh](hilang.md)  ',
      '~~~',
    ].join('\n'))
    write('docs/nested/panduan.md', [
      '## Alur & Uji',
      '## Alur & Uji',
      '[Kembali](../../README.md)',
      '```md',
      '## Contoh',
      '```',
    ].join('\n'))
    write('supabase/PANDUAN.md', '# Supabase\n')
    const valid = run()
    assert.equal(valid.status, 0, valid.stderr)
    assert.match(valid.stdout, /4 dokumen diperiksa; 3 tautan lokal valid/)

    write('supabase/PANDUAN.md', [
      '[File hilang](hilang.md)',
      '[Heading di dalam fence](../docs/nested/panduan.md#contoh)',
      'Spasi di akhir  ',
    ].join('\n'))
    const invalid = run()
    assert.equal(invalid.status, 1)
    assert.match(invalid.stderr, /PANDUAN\.md:1: target tidak ditemukan/)
    assert.match(invalid.stderr, /PANDUAN\.md:2: heading tidak ditemukan/)
    assert.match(invalid.stderr, /PANDUAN\.md:3: spasi di akhir baris/)
  } finally {
    rmSync(workspace, { recursive: true, force: true })
  }
})
