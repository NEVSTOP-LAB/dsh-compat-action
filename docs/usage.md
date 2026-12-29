# 使用与检查行为

## 输入

| 输入 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `dsh-version` | 是 | — | 要验证的 DSH 精确版本 |
| `working-directory` | 否 | `.` | 插件 `package.json` 相对仓库根目录的位置 |
| `node-version` | 否 | 按 `engines.node` 自动选择 | 显式覆盖 Node.js 版本或范围；必须满足被测 DSH 的 `engines.node` |
| `pnpm-version` | 否 | `11` | 配置给 DSH 插件命令使用的 pnpm 版本 |

Action 适合 Ubuntu runner，支持 GitHub 托管与 self-hosted 环境。

## Node.js 选择

1. Action 先安装 Node 22，用于执行 `npm view @deepseek-ai/dsh@<dsh-version> engines.node --json`。
2. 默认情况下把该范围交给 `setup-node`，选择满足范围的最新可用 Node.js；DSH 未声明 `engines.node` 时回退 Node 24。
3. 检查脚本用实际运行的 `process.version` 再次校验该范围，不满足时立即失败。
4. 显式传入 `node-version` 时使用该覆盖值，但仍须通过 `engines.node` 校验。

`self-hosted` runner 上会跳过 npm/pnpm 包缓存步骤，避免依赖 runner 的 GitHub 缓存链路；仍会按被测 DSH 安装所需 Node.js。

## 检查步骤

- 读取插件 `package.json`，按 DSH 的口径用 `includePrerelease` 验证 `engines.dsh` 接受输入版本；
- 读取被测 DSH 的 `engines.node` 并选择、校验 Node.js；
- 在临时目录执行 `npm pack`，不向调用方仓库写入打包产物；
- 为该 DSH 版本创建全新隔离的 `DSH_HOME`，通过该版本 CLI 的 `plugin add` 安装插件 tarball；
- 执行 `--dump-config`，断言组合后的配置包含插件包名；
- 从被测 DSH 版本自身的 npx 安装树，把宿主 `@deepseek-ai/*` 包和插件声明的 peer 包链接到隔离 profile，再在 profile 中 `import` 插件入口；
- 仅缓存 npm 与 pnpm 的包缓存，不复用 `DSH_HOME`，避免留下旧 tarball。

插件的单元测试、静态检查与界面行为不属于这个 Action；这些检查放在各插件自己的独立 job 中。

> [!NOTE]
> 只有 `package.json` 声明了 `engines.dsh`，并且该范围接受输入版本时才继续安装。不满足时 Action 立即失败，并输出原因。

## 本地运行检查脚本

先读取 `npm view @deepseek-ai/dsh@<dsh-version> engines.node --json`，选用满足该范围的 Node.js（未声明时用 Node 24），再在装有 pnpm 的插件仓库根目录运行：

```bash
DSH_VERSION=<dsh-version> node scripts/check-compat.mjs
```

脚本仅使用 Node.js 内置模块，`semver` 会临时安装到本次工作目录；当前 Node.js 不满足被测 DSH 的 `engines.node` 时会立即失败。调试时可加 `--keep` 保留隔离 profile、打包产物与配置快照。

## 验证边界

`--dump-config` 只证明 patch 组合；入口 `import` 只证明模块入口可加载。客户端 UI 行为与运行期交互仍需在真实宿主中验证。
