#!/usr/bin/env node
// Read-only audit of the tool definitions registered by index.js. It estimates
// prompt tokens conservatively: CJK/full-width characters count 1 each, ASCII
// counts 4 characters per token. This is a sizing heuristic, not a tokenizer.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')

function skipQuoted(text, start, quote) {
  let i = start + 1
  while (i < text.length) {
    if (text[i] === '\\') { i += 2; continue }
    if (text[i] === quote) return i
    i += 1
  }
  return text.length - 1
}

function matchingBrace(text, start) {
  let depth = 0
  let i = start
  while (i < text.length) {
    const ch = text[i]
    if (ch === "'" || ch === '"' || ch === '`') { i = skipQuoted(text, i, ch) + 1; continue }
    if (ch === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); if (i < 0) break; continue }
    if (ch === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue }
    if (ch === '{') depth += 1
    else if (ch === '}') { depth -= 1; if (depth === 0) return i }
    i += 1
  }
  throw new Error('unbalanced defineTool object')
}

function propertyRaw(block, key) {
  const at = block.indexOf(key + ':')
  if (at < 0) return ''
  let i = at + key.length + 1
  while (/\s/.test(block[i] || '')) i += 1
  if (block[i] === "'" || block[i] === '"' || block[i] === '`') return block.slice(i, skipQuoted(block, i, block[i]) + 1)
  if (block[i] === '{') return block.slice(i, matchingBrace(block, i) + 1)
  return block.slice(i, block.indexOf(',', i) < 0 ? block.length : block.indexOf(',', i))
}

function estimate(text) {
  let ascii = 0
  let wide = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    if (cp >= 0x2e80) wide += 1
    else ascii += 1
  }
  return Math.ceil(ascii / 4) + wide
}

const rows = []
let pos = 0
while (true) {
  const found = source.indexOf('defineTool({', pos)
  if (found < 0) break
  const start = found + 'defineTool('.length
  const end = matchingBrace(source, start)
  const block = source.slice(start, end + 1)
  let name = (block.match(/name:\s*'([^']+)'/) || [])[1] || ''
  if (!name) {
    const expression = (block.match(/name:\s*([A-Za-z_$][\w$]*)/) || [])[1]
    if (expression === 'COMPACT_TOOL_NAME') name = 'compression_compact'
    else if (expression) name = expression
  }
  if (!name) name = '(unnamed)'
  const active = !source.slice(Math.max(0, found - 90), found).includes('if (!COMPUTER_CONTROL_FROZEN)')
  const description = propertyRaw(block, 'description')
  const parameters = propertyRaw(block, 'parameters')
  const descriptionTokens = estimate(description)
  const parameterTokens = estimate(parameters)
  rows.push({
    name,
    active,
    descriptionTokens,
    parameterTokens,
    totalTokens: descriptionTokens + parameterTokens + estimate(name),
    descriptionBytes: Buffer.byteLength(description),
    parameterBytes: Buffer.byteLength(parameters),
  })
  pos = end + 1
}

rows.sort((a, b) => b.totalTokens - a.totalTokens)
const activeRows = rows.filter((row) => row.active)
const totals = activeRows.reduce((acc, row) => ({
  descriptionTokens: acc.descriptionTokens + row.descriptionTokens,
  parameterTokens: acc.parameterTokens + row.parameterTokens,
  totalTokens: acc.totalTokens + row.totalTokens,
}), { descriptionTokens: 0, parameterTokens: 0, totalTokens: 0 })

console.log('tool schema prompt footprint (name + description + parameter schema; excludes system prompt and execute bodies)')
console.log('CJK/full-width chars count 1 token; ASCII counts 4 characters per token. Estimate, not an exact tokenizer.')
console.log('')
console.log('tool'.padEnd(22), 'total'.padStart(8), 'desc'.padStart(8), 'params'.padStart(8), 'bytes'.padStart(8), 'active')
for (const row of rows) {
  console.log(row.name.padEnd(22), String(row.totalTokens).padStart(8), String(row.descriptionTokens).padStart(8), String(row.parameterTokens).padStart(8), String(row.descriptionBytes + row.parameterBytes).padStart(8), row.active ? 'yes' : 'frozen')
}
console.log(''.padEnd(22, '-'))
console.log('TOTAL'.padEnd(22), String(totals.totalTokens).padStart(8), String(totals.descriptionTokens).padStart(8), String(totals.parameterTokens).padStart(8), String(rows.reduce((n, row) => n + row.descriptionBytes + row.parameterBytes, 0)).padStart(8))
console.log('')
console.log(`${activeRows.length} active tools (${rows.length - activeRows.length} frozen hidden from the list); estimated active tool-definition prompt ≈ ${totals.totalTokens} tokens (${Math.round(totals.totalTokens / activeRows.length)} per tool).`)
