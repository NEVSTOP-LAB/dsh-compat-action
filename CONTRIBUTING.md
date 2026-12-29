# 参与贡献

感谢愿意改进 `NEVSTOP-LAB/dsh-compat-action`。提交前请先搜索已有 issue/PR，避免重复。

## 开发流程

1. 从 `main` 切出功能分支，不在 `main` 直接提交。
2. 阅读 [开发与发布](docs/development.md)，按其中命令做本地检查；涉及检查逻辑时运行相关夹具或等待 GitHub Actions 矩阵。
3. 修改输入、输出或行为时同步更新 `README.md` 与 `docs/`，保持文档与实现一致。
4. 通过 PR 提交，描述背景、改动、关键决策与验证结果；关联相关 issue。
5. 等待 PR 的测试矩阵通过并取得维护者确认后再合并。

## 约定

- 不把 token、cookie、私有仓库地址或无关临时文件提交到仓库。
- 保持 `dsh-version` 等公开输入与输出向后兼容；破坏性变更需要升主版本并说明迁移方式。
- 不在检查脚本中绕过 `engines.dsh` 或 `engines.node` 校验，不记录调用方凭据。
- 测试夹具应覆盖真实的通过路径与失败路径；新增失败路径时加入 `.github/workflows/test.yml`。
- 优先使用 Node.js 内置模块；新增第三方依赖需说明必要性并控制安装脚本风险。

提交 PR 即表示同意以 [MIT License](LICENSE) 授权你的贡献。
