# 安全策略

## 支持的版本

当前 `v1` 主版本接受安全修复；旧版本请先升级到最新 `v1` tag。

## 报告漏洞

请通过 GitHub 仓库的 **Security → Report a vulnerability**（私密漏洞报告）提交，不要公开开 issue 或讨论细节。

报告请尽量包含：

- 受影响版本或提交哈希；
- 复现步骤与影响范围；
- 是否涉及凭据、DSH 安装包、npm/pnpm 供应链或工作流权限；
- 你希望的修复方式或缓解建议（可选）。

维护者会在评估后回复；请给修复与发布留出时间，修复完成前不要公开披露。

## 范围

适用于 `action.yml`、`scripts/`、`badge/`、`templates/` 与 `.github/workflows/test.yml`。DSH、npm/pnpm、GitHub Actions 平台或 runner 基础设施的问题请报告给对应上游渠道。

## 安全设计说明

- 主 Action 不读取或转发调用方仓库的 secrets，也不使用 `GITHUB_TOKEN`；它从 npm registry 查询被测 DSH 元数据并安装公开包。
- 兼容性检查会执行 `npm pack`、被测版本的 DSH CLI 与插件入口代码。`npm pack` 可能触发插件包的生命周期脚本，因此只应对可信插件代码运行；来自 fork 的不可信 PR 应使用 GitHub 托管 runner，self-hosted runner 需自行做隔离。
- `DSH_HOME` 与打包产物位于 runner 临时目录并在结束后清理，不缓存用户 profile。
- badge 渲染只按调用方指定的工作区路径写入 SVG，并对标签、文案做 XML 转义；badge step 应放在检查成功之后。
- 不要在 issue、PR 或日志中粘贴 token、cookie、凭据或私有仓库内容。
