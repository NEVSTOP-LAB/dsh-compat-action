# dsh-compat-action

检查当前仓库的 DSH 插件能否在指定 DeepSeek Harness（DSH）版本上安装、组合并加载。

## 快速开始

```yaml
- uses: actions/checkout@v4
- uses: NEVSTOP-LAB/dsh-compat-action@v1
  with:
    dsh-version: ${{ matrix.dsh }}
```

`dsh-version` 传单个精确版本；版本矩阵由调用方生成。Action 可在 GitHub 托管或 self-hosted Linux runner 上运行，不要求 runner 预装 Node.js。

## 文档

- [使用与检查行为](docs/usage.md)：输入、Node.js 选择、检查步骤与本地运行。
- [兼容性 badge](docs/badges.md)：带 DSH 版本号的 SVG badge、模板与 README 引用。
- [开发与发布](docs/development.md)：仓库结构、测试矩阵与标签约定。
- [参与贡献](CONTRIBUTING.md)、[安全策略](SECURITY.md)、[MIT License](LICENSE)。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
