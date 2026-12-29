# dsh-compat-action

检查当前仓库的 DSH 插件能否在指定 DeepSeek Harness（DSH）版本上装载。

## 使用

调用方先检出插件仓库，再把需要验证的 DSH 版本传给 Action。Action 可在 GitHub 托管或 self-hosted Linux runner 上运行，不要求 runner 预装 Node.js：

```yaml
- uses: actions/checkout@v4
- uses: NEVSTOP-LAB/dsh-compat-action@v1
  with:
    dsh-version: ${{ matrix.dsh }}
```

传入单个精确版本号即可；矩阵如何生成、覆盖哪些版本由调用方决定。

### 输入

| 输入 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `dsh-version` | 是 | — | 要验证的 DSH 精确版本 |
| `working-directory` | 否 | `.` | 插件 `package.json` 相对仓库根目录的位置 |
| `node-version` | 否 | 按 `engines.node` 自动选择 | 显式覆盖 Node.js 版本或范围；必须满足被测 DSH 的 `engines.node` |
| `pnpm-version` | 否 | `11` | 配置给 DSH 插件命令使用的 pnpm 版本 |

默认情况下 `setup-node` 会选择满足被测 DSH `engines.node` 的最新可用 Node.js；DSH 未声明时回退到 Node 24。需要验证特定 Node 版本线时用 `node-version` 覆盖，实际 Node 不满足范围时检查会失败。

## 检查内容

- 读取被测 DSH 版本的 `engines.node`，交给 `setup-node` 选择满足范围的 Node.js；DSH 未声明时回退 Node 24。检查脚本随后用实际运行的 Node.js 版本再次校验该范围；
- 读取插件 `package.json`，按 DSH 的口径用 `includePrerelease` 验证 `engines.dsh` 接受输入版本；
- 在临时目录执行 `npm pack`，不向调用方仓库写入打包产物；
- 为该 DSH 版本创建全新隔离的 `DSH_HOME`，通过该版本 CLI 的 `plugin add` 安装插件 tarball；
- 执行 `--dump-config`，断言组合后的配置包含插件包名；
- 从被测 DSH 版本自身的 npx 安装树，把宿主 `@deepseek-ai/*` 包和插件声明的 peer 包链接到隔离 profile，再在 profile 中 `import` 插件入口；
- 仅缓存 npm 与 pnpm 的包缓存，不复用 `DSH_HOME`，避免留下旧 tarball。

Action 会按被测 DSH 版本配置 Node.js，并自行配置 pnpm 和包缓存。插件的单元测试、静态检查与界面行为不属于这个 Action；这些检查仍放在各插件自己的独立 job 中。

`self-hosted` runner 上会跳过 npm/pnpm 包缓存步骤，避免依赖 runner 的 GitHub 缓存链路；Action 仍会按被测 DSH 的 `engines.node` 安装所需 Node.js。

> [!NOTE]
> 只有 `package.json` 声明了 `engines.dsh`，并且该范围接受输入版本时才继续安装。不满足时 Action 立即失败，并输出原因。

## 兼容性 badge

检查通过后，在下一步调用同仓库的 `badge` 子 Action，用内置 SVG 模板生成带具体 DSH 版本的 badge：

```yaml
- id: compat
  uses: NEVSTOP-LAB/dsh-compat-action@v1
  with:
    dsh-version: ${{ matrix.dsh }}
- if: success()
  id: badge
  uses: NEVSTOP-LAB/dsh-compat-action/badge@v1
  with:
    dsh-version: ${{ matrix.dsh }}
    output: badges/dsh-compat-${{ matrix.dsh }}.svg
```

`badge` Action 输出 `path` 与可直接嵌入 README 的 `markdown`，并支持 `label`、`message`、`color` 输入。模板位于 `badge/template.svg`；把生成的 SVG 提交到仓库后即可在 README 展示。该 step 只在检查成功后运行，失败时不会覆盖已有 badge。

如果只需要随 workflow 自动更新的状态 badge，可使用 `templates/compatibility-badge.md` 中的模板，将 `OWNER/REPO` 替换为调用仓库即可，无需生成或提交文件。

## 本地运行检查脚本

先读取 `npm view @deepseek-ai/dsh@<dsh-version> engines.node --json`，选用满足该范围的 Node.js（未声明时用 Node 24），再在装有 pnpm 的插件仓库根目录运行：

```bash
DSH_VERSION=<dsh-version> node scripts/check-compat.mjs
```

脚本仅使用 Node.js 内置模块，`semver` 会临时安装到本次工作目录；当前 Node.js 不满足被测 DSH 的 `engines.node` 时会立即失败。调试时可加 `--keep` 保留隔离 profile、打包产物与配置快照。

## 发布约定

`v1` 标签指向兼容当前输入契约的最新 v1 实现。插件 workflow 使用 `@v1`，性能修复与兼容性增强不要求插件逐个改引用。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
