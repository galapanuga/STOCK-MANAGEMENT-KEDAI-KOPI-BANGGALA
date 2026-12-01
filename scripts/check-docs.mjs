import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && extname(entry.name) === '.md')
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
}

function markdownLines(file) {
  let fence = ''
  return readFileSync(file, 'utf8').split(/\r?\n/).map((line) => {
    if (fence) {
      const closing = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)?.[1]
      if (closing?.startsWith(fence)) fence = ''
      return ''
    }

    fence = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1] ?? ''
    return fence ? '' : line
  })
}

function headingIds(lines) {
  const ids = new Set()
  for (const line of lines) {
    const heading = line.match(/^ {0,3}#{1,6}[ \t]+(.+)$/)?.[1]
    if (!heading) continue

    const slug = heading.replace(/[ \t]+#+[ \t]*$/, '').trim().toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replace(/ /g, '-')
    let id = slug
    for (let suffix = 1; ids.has(id); suffix++) id = `${slug}-${suffix}`
    ids.add(id)
  }
  return ids
}

const files = ['AGENTS.md', 'README.md', ...markdownFiles('docs'), ...markdownFiles('supabase')]
const problems = []
let linksChecked = 0

for (const file of files) {
  for (const [index, line] of markdownLines(file).entries()) {
    const location = `${file}:${index + 1}`
    if (/[ \t]+$/.test(line)) problems.push(`${location}: spasi di akhir baris`)

    // shortcut: mendukung link inline dan definisi referensi sederhana serta heading ATX;
    // gunakan parser Markdown jika dokumen mulai memakai sintaks yang lebih kompleks.
    const links = line.matchAll(
      /`+[^`]*`+|(?:\]\(\s*|^ {0,3}\[[^\]]+\]:[ \t]*)(?:<([^>]*)>|([^\s)]+))/g,
    )
    for (const [, angledTarget, bareTarget] of links) {
      const href = angledTarget ?? bareTarget
      if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue
      linksChecked++

      const [path, anchor] = href.split('#', 2)
      let target, heading
      try {
        const relativePath = decodeURIComponent(path.split('?')[0])
        target = !relativePath ? file : relativePath.startsWith('/')
          ? join('.', relativePath.slice(1))
          : join(dirname(file), relativePath)
        heading = decodeURIComponent(anchor ?? '')
      } catch (error) {
        if (!(error instanceof URIError)) throw error
        problems.push(`${location}: encoding tautan tidak valid (${href})`)
        continue
      }

      const entry = statSync(target, { throwIfNoEntry: false })
      if (!entry) {
        problems.push(`${location}: target tidak ditemukan (${href})`)
      } else if (heading && entry.isFile() && extname(target) === '.md' &&
        !headingIds(markdownLines(target)).has(heading)) {
        problems.push(`${location}: heading tidak ditemukan (${href})`)
      }
    }
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${files.length} dokumen diperiksa; ${linksChecked} tautan lokal valid.`)
}
