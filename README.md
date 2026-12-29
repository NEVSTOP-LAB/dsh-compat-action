# dsh-compat-action

检查当前仓库的 DSH 插件能否在指定 DeepSeek Harness（DSH）版本上安装、组合并加载。

## 快速开始

下面是一份完整示例，保存为 `.github/workflows/dsh-compat.yml`：

```yaml
name: dsh-compat

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

jobs:
  compat:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        dsh: [0.2.2-rc.5, 0.3.0-rc.5, 0.4.0-rc.1]
    steps:
      - uses: actions/checkout@v4
      - uses: NEVSTOP-LAB/dsh-compat-action@v1
        with:
          dsh-version: ${{ matrix.dsh }}
```

`matrix.dsh` 按插件 `engines.dsh` 覆盖范围调整；`dsh-version` 传单个精确版本，不在 `engines.dsh` 范围内时 Action 失败。Action 可在 GitHub 托管或 self-hosted Linux runner 上运行，不要求 runner 预装 Node.js；self-hosted 时将 checkout 换成组织约定的 `NEVSTOP-LAB/checkout@v1`。

## 文档

- [使用与检查行为](docs/usage.md)：输入、Node.js 选择、检查步骤与本地运行。
- [兼容性 badge](docs/badges.md)：带 DSH 版本号的 SVG badge、模板与 README 引用。
- [开发与发布](docs/development.md)：仓库结构、测试矩阵与标签约定。
- [参与贡献](CONTRIBUTING.md)、[安全策略](SECURITY.md)、[MIT License](LICENSE)。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
