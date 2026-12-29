#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

class CheckError extends Error {}

const isWindows = process.platform === 'win32'
const option = (flag, envName, fallback = '') => {
  const index = process.argv.indexOf(`--${flag}`)
  if (index >= 0) return process.argv[index + 1] ?? ''
  return process.env[envName] ?? fallback
}

const dshVersion = option('dsh-version', 'DSH_VERSION').trim()
const keep = process.argv.includes('--keep') || process.env.DSH_COMPAT_KEEP === '1'
const workspace = process.env.GITHUB_WORKSPACE || process.cwd()
const pluginRoot = resolve(workspace, option('plugin-dir', 'PLUGIN_DIR', '.'))
const baseEnv = { ...process.env, npm_config_update_notifier: 'false', NO_COLOR: '1' }

function fail(message) {
  throw new CheckError(message)
}

function outputTail(text, limit = 12000) {
  if (!text) return ''
  return text.length <= limit ? text : `...\n${text.slice(-limit)}`
}

function run(label, command, args, options = {}) {
  const useShell = options.shell ?? isWindows
  const spawnArgs = useShell && isWindows
    ? args.map((arg) => (/[\s"]/u.test(arg) ? `"${arg.replaceAll('"', '\\"')}"` : arg))
    : args
  const result = spawnSync(command, spawnArgs, {
    cwd: options.cwd ?? pluginRoot,
    env: { ...baseEnv, ...(options.env ?? {}) },
    encoding: 'utf8',
    shell: useShell,
    timeout: options.timeout ?? 20 * 60 * 1000,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  })
  if (result.error) fail(`${label} 无法启动：${result.error.message}`)
  if (options.echo) {
    console.log(`\n## ${label}`)
    if (result.stdout?.trim()) console.log(result.stdout.trimEnd())
    if (result.stderr?.trim()) console.error(result.stderr.trimEnd())
  }
  if (result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join('\n').trim()
    fail(`${label} 退出码 ${result.status}${output ? `：\n${outputTail(output)}` : ''}`)
  }
  return result
}

function dshNodeRange(version) {
  if (process.env.DSH_NODE_RANGE !== undefined) return process.env.DSH_NODE_RANGE.trim()
  const result = run('读取 DSH 的 engines.node', 'npm', ['view', `@deepseek-ai/dsh@${version}`, 'engines.node', '--json'], {
    cwd: pluginRoot,
    echo: false,
    timeout: 2 * 60 * 1000,
  })
  const raw = result.stdout.trim()
  if (!raw || raw === 'null') return ''
  try {
    return JSON.parse(raw) ?? ''
  } catch {
    fail(`无法解析 DSH ${version} 的 engines.node：${raw}`)
  }
}

function locateHostTree(version) {
  const cache = run('读取 npm 缓存目录', 'npm', ['config', 'get', 'cache'], { echo: false }).stdout.trim()
  const npxRoot = join(cache || join(homedir(), '.npm'), '_npx')
  if (!existsSync(npxRoot)) {
    fail(`未找到 npx 安装树：${npxRoot}；无法为隔离 profile 提供 DSH ${version} 的宿主包`)
  }
  const candidates = readdirSync(npxRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(npxRoot, entry.name, 'node_modules'))
    .sort()
  for (const tree of candidates) {
    const manifestPath = join(tree, '@deepseek-ai', 'dsh', 'package.json')
    if (!existsSync(manifestPath)) continue
    try {
      if (JSON.parse(readFileSync(manifestPath, 'utf8')).version === version) return tree
    } catch {}
  }
  fail(`未在 npx 缓存中找到 DSH ${version} 的安装树：${npxRoot}`)
}

function collectPackages(treeRoot) {
  const packages = new Map()
  const visitNodeModules = (nodeModules, depth) => {
    let entries
    try {
      entries = readdirSync(nodeModules, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      if (entry.name.startsWith('@')) {
        const scopeDir = join(nodeModules, entry.name)
        let scoped = []
        try {
          scoped = readdirSync(scopeDir, { withFileTypes: true })
        } catch {
          continue
        }
        for (const child of scoped) {
          if (child.isDirectory()) addPackage(join(scopeDir, child.name), depth)
        }
      } else {
        addPackage(join(nodeModules, entry.name), depth)
      }
    }
  }
  const addPackage = (dir, depth) => {
    const manifestPath = join(dir, 'package.json')
    if (!existsSync(manifestPath)) return
    let manifest
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch {
      return
    }
    if (manifest.name && (!packages.has(manifest.name) || depth < packages.get(manifest.name).depth)) {
      packages.set(manifest.name, { dir, version: manifest.version, depth })
    }
    visitNodeModules(join(dir, 'node_modules'), depth + 1)
  }
  visitNodeModules(treeRoot, 0)
  return packages
}

function linkHostPackages(profileDir, packages, pkg) {
  const targetRoot = join(profileDir, 'node_modules')
  const peers = Object.keys(pkg.peerDependencies ?? {})
  const linked = []
  for (const [name, info] of packages) {
    if (!name.startsWith('@deepseek-ai/') && !peers.includes(name)) continue
    const destination = join(targetRoot, ...name.split('/'))
    if (existsSync(destination)) continue
    mkdirSync(dirname(destination), { recursive: true })
    symlinkSync(info.dir, destination, isWindows ? 'junction' : 'dir')
    linked.push(`${name}@${info.version}`)
  }
  return {
    linked,
    peerLinks: peers.filter((name) => packages.has(name)).map((name) => `${name}@${packages.get(name).version}`),
    missingPeers: peers.filter((name) => !packages.has(name)),
  }
}

function main() {
  if (!dshVersion) fail('缺少 dsh-version 输入或 DSH_VERSION 环境变量')

  const manifestPath = join(pluginRoot, 'package.json')
  if (!existsSync(manifestPath)) fail(`未找到插件清单：${manifestPath}`)
  const pkg = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!pkg.name) fail('package.json 缺少 name')
  const engineRange = pkg.engines?.dsh
  if (!engineRange) fail('package.json 未声明 engines.dsh')

  const baseTemp = process.env.RUNNER_TEMP || tmpdir()
  mkdirSync(baseTemp, { recursive: true })
  const workRoot = mkdtempSync(join(baseTemp, 'dsh-compat-'))
  try {
    console.log(`插件：${pkg.name}`)
    console.log(`plugin 目录：${pluginRoot}`)
    console.log(`DSH 版本：${dshVersion}`)
    console.log(`engines.dsh：${engineRange}`)
    console.log(`Node.js：${process.version}`)

    const semverRoot = join(workRoot, 'semver')
    mkdirSync(semverRoot, { recursive: true })
    run('安装 semver@7', 'npm', ['install', '--prefix', semverRoot, '--no-save', '--silent', 'semver@7'], {
      cwd: workRoot,
      echo: false,
      timeout: 5 * 60 * 1000,
    })
    const semver = createRequire(join(semverRoot, 'package.json'))('semver')
    if (!semver.satisfies(dshVersion, engineRange, { includePrerelease: true })) {
      fail(`engines.dsh "${engineRange}" 不接受 DSH ${dshVersion}`)
    }
    console.log(`engines.dsh 接受 ${dshVersion}`)

    const nodeRange = dshNodeRange(dshVersion)
    if (!nodeRange) {
      console.log(`DSH ${dshVersion} 未声明 engines.node`)
    } else if (!semver.satisfies(process.version, nodeRange, { includePrerelease: true })) {
      fail(`Node.js ${process.version} 不满足 DSH ${dshVersion} 的 engines.node "${nodeRange}"`)
    } else {
      console.log(`Node.js ${process.version} 满足 engines.node ${nodeRange}`)
    }

    const distDir = join(workRoot, 'dist')
    mkdirSync(distDir, { recursive: true })
    const packed = run('打包插件', 'npm', ['pack', '--pack-destination', distDir], {
      cwd: pluginRoot,
      echo: true,
      timeout: 5 * 60 * 1000,
    })
    const tarballs = readdirSync(distDir).filter((name) => name.endsWith('.tgz'))
    if (tarballs.length !== 1) {
      fail(`npm pack 应生成一个 tarball，实际为 ${tarballs.length} 个${packed.stdout ? `：${packed.stdout}` : ''}`)
    }
    const tarball = join(distDir, tarballs[0])
    console.log(`插件包：${tarball}`)

    const home = join(workRoot, 'home')
    const profileDir = join(home, 'profiles', 'compat')
    mkdirSync(home, { recursive: true })
    const withHome = { DSH_HOME: home }
    const dsh = (label, args, options = {}) => run(
      label,
      'npx',
      ['-y', `@deepseek-ai/dsh@${dshVersion}`, ...args],
      { cwd: pluginRoot, env: withHome, timeout: 20 * 60 * 1000, ...options },
    )

    dsh('安装插件到隔离 profile', ['plugin', '--profile', 'compat', 'add', tarball], { echo: true })

    const dumped = dsh('组合 profile 配置', ['--profile', 'compat', '--dump-config'], { echo: false })
    const composed = [dumped.stdout, dumped.stderr].filter(Boolean).join('\n').trim()
    writeFileSync(join(workRoot, 'composed.yml'), `${composed}\n`)
    if (!composed.includes(pkg.name)) fail(`--dump-config 结果未包含插件 ${pkg.name}`)
    console.log('\n## 组合后的配置包含插件行')
    console.log(composed.split(/\r?\n/u).filter((line) => line.includes(pkg.name)).join('\n'))

    const hostTree = locateHostTree(dshVersion)
    const packages = collectPackages(hostTree)
    const { linked, peerLinks, missingPeers } = linkHostPackages(profileDir, packages, pkg)
    console.log(`\n宿主安装树：${hostTree}`)
    console.log(`链接宿主包：${linked.length} 个`)
    console.log(`插件声明的 peer：${peerLinks.length ? peerLinks.join(', ') : '无'}`)
    if (missingPeers.length) {
      console.log(`未在宿主安装树中找到的 peer：${missingPeers.join(', ')}（由入口 import 验证其是否为必需）`)
    }

    run(
      '从 profile 导入插件入口',
      process.execPath,
      ['--input-type=module', '-e', `await import(${JSON.stringify(pkg.name)})`],
      { cwd: profileDir, env: withHome, echo: false, shell: false, timeout: 2 * 60 * 1000 },
    )
    console.log(`入口 import：${pkg.name}`)
    console.log(`\nPASS ${pkg.name} @ DSH ${dshVersion}`)
  } finally {
    if (keep) {
      console.log(`保留工作目录：${workRoot}`)
    } else {
      rmSync(workRoot, { recursive: true, force: true })
    }
  }
}

try {
  main()
} catch (error) {
  const message = error instanceof CheckError ? error.message : (error?.stack ?? String(error))
  console.error(`\nFAIL ${dshVersion || '<缺少版本>'}: ${message}`)
  process.exitCode = 1
}
