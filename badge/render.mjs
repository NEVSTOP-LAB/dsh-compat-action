#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback = '') => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback
}

const templatePath = option('template')
const outputPath = option('output')
if (!templatePath || !outputPath) {
  console.error('用法：node render.mjs --template <模板> --output <输出> [--label DSH] [--message <文本>] [--color 2ea44f]')
  process.exit(1)
}

const widths = {
  ' ': 3.8, '-': 4.2, '.': 3.6, '/': 5, ':': 4, '_': 6.4,
  '0': 6.4, '1': 6.4, '2': 6.4, '3': 6.4, '4': 6.4, '5': 6.4, '6': 6.4, '7': 6.4, '8': 6.4, '9': 6.4,
  A: 7.6, B: 7.2, C: 7.4, D: 7.8, E: 6.6, F: 6.2, G: 8.0, H: 7.8, I: 3.6, J: 4.4, K: 7.2, L: 6.0,
  M: 10.6, N: 7.8, O: 8.2, P: 7.0, Q: 8.2, R: 7.4, S: 6.6, T: 6.4, U: 7.8, V: 7.4, W: 11.4, X: 7.2, Y: 6.6, Z: 6.4,
  a: 6.2, b: 6.4, c: 5.8, d: 6.4, e: 6.2, f: 4.0, g: 6.4, h: 6.4, i: 3.1, j: 3.4, k: 6.0, l: 3.1,
  m: 9.6, n: 6.4, o: 6.4, p: 6.4, q: 6.4, r: 4.6, s: 5.6, t: 4.4, u: 6.4, v: 6.2, w: 8.4, x: 6.0, y: 6.2, z: 5.6,
}

function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
}

function textWidth(text) {
  let width = 0
  for (const character of text) width += widths[character] ?? (character.codePointAt(0) > 0x2e80 ? 11 : 6.4)
  return Math.ceil(width)
}

const version = option('dsh-version')
const label = option('label', 'DSH')
const message = option('message', version ? `${version} compatible` : 'compatible')
const rawColor = option('color', '2ea44f')
const color = rawColor.startsWith('#') ? rawColor : `#${rawColor}`
if (!label || !message) {
  console.error('label 与 message 不能为空')
  process.exit(1)
}

const labelWidth = Math.max(24, textWidth(label) + 12)
const messageWidth = Math.max(24, textWidth(message) + 12)
const totalWidth = labelWidth + messageWidth
const replacements = {
  '{{TOTAL_WIDTH}}': String(totalWidth),
  '{{LABEL_WIDTH}}': String(labelWidth),
  '{{MESSAGE_WIDTH}}': String(messageWidth),
  '{{LABEL_CENTER}}': (labelWidth / 2).toFixed(1),
  '{{MESSAGE_CENTER}}': (labelWidth + messageWidth / 2).toFixed(1),
  '{{LABEL}}': escapeXml(label),
  '{{MESSAGE}}': escapeXml(message),
  '{{ARIA_LABEL}}': escapeXml(`${label}: ${message}`),
  '{{COLOR}}': escapeXml(color),
}

let svg = readFileSync(resolve(templatePath), 'utf8')
for (const [placeholder, value] of Object.entries(replacements)) svg = svg.replaceAll(placeholder, value)
const output = resolve(outputPath)
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, svg, 'utf8')
console.log(`badge written: ${output}`)
