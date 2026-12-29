# 开发与发布

## 仓库结构

| 路径 | 作用 |
|---|---|
| `action.yml` | 主 Action：解析版本、配置工具链并运行兼容性检查 |
| `scripts/check-compat.mjs` | 兼容性检查实现：`engines.dsh`、`engines.node`、安装、组合与入口 import |
| `scripts/resolve-node.sh` | 读取被测 DSH 的 `engines.node`，决定目标 Node.js |
| `badge/` | `badge` 子 Action、SVG 模板与渲染脚本 |
| `templates/` | 调用仓库使用的 README badge 模板 |
| `test/fixtures/` | 通过、版本超范围、入口 import 失败与 Node 覆盖失败夹具 |
| `test/expect-reject/` | 反向用例测试包装：运行检查脚本并断言按预期失败 |
| `.github/workflows/test.yml` | 本地语法检查、真实 DSH 版本矩阵与失败路径验证 |

## 本地检查

需要 Node.js 24 与 Git Bash（Windows）：

```bash
node --check scripts/check-compat.mjs
node --check badge/render.mjs
bash -n scripts/resolve-node.sh
bash -n test/expect-reject/assert-reject.sh
node badge/render.mjs --template badge/template.svg --output dsh-compat-badge.svg --label "DSH compatible" --message 0.4.0-rc.1
```

运行真实兼容性检查前，先按 `engines.node` 选择满足范围的 Node.js；当前 Node 不满足时脚本会失败。完整矩阵由 `.github/workflows/test.yml` 在 GitHub Actions 上执行。

## 测试矩阵

- `syntax`：Node 脚本语法、bash 脚本语法、`badge` 子 Action 实际渲染；
- `fixture`：在 `0.2.2-rc.5`、`0.3.0-rc.5`、`0.4.0-rc.1` 上验证通过路径；
- `rejects-unsupported-range`：验证 `engines.dsh` 拒绝范围外版本；
- `rejects-broken-import`：验证入口 import 失败；
- `rejects-incompatible-node`：验证显式 Node.js 覆盖不满足 `engines.node` 时失败。

反向用例通过 `test/expect-reject` 包装 Action 运行 `scripts/check-compat.mjs`：脚本捕获非零退出码，并断言输出包含用例配置的失败原因，预期失败时步骤以 0 结束，不会产生失败步骤的红色 Annotations；只有未按预期拒绝、失败原因不匹配或包装脚本自身出错时才失败。正向 `fixture` 用例仍直接调用主 Action，覆盖输入、Node.js 解析与步骤编排。

新增内建流程时如有必要增加输入/输出，同步更新 `README.md`、`docs/usage.md`、`docs/badges.md` 与 `action.yml`。

## 发布约定

`v1` 标签指向兼容当前输入契约的最新 v1 实现。插件 workflow 使用 `@v1`，性能修复与兼容性增强不要求调用方逐个修改引用。

发布前确认主 PR 的检查全部通过；合并后把 `v1` 对齐到 `main` 上的合并提交，并复跑调用仓库的兼容性检查。
