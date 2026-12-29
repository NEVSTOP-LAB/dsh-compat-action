# 兼容性 badge

Action 仓库提供 `badge` 子 Action 与 SVG 模板，供调用仓库在兼容性检查通过后生成带 DSH 版本号的 SVG badge。

## 生成 badge

检查通过后，在后续 step 调用 `badge` 子 Action：

```yaml
- id: compat
  uses: NEVSTOP-LAB/dsh-compat-action@v1
  with:
    dsh-version: ${{ matrix.dsh }}

- if: success()
  id: badge
  uses: NEVSTOP-LAB/dsh-compat-action/badge@v1
  with:
    dsh-version: 0.4.0-rc.1
    label: DSH compatible
    message: 0.4.0-rc.1
    output: assets/dsh-compat.svg
```

多版本矩阵可用 `message` 列出实际检查的版本，例如 `0.2.0-rc.2 | 0.3.0-rc.5 | 0.4.0-rc.1`。`dsh-version` 用于默认 `message` 与 `markdown` 输出；显式传 `message` 时以 `message` 为准。

## 输入与输出

| 输入 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `dsh-version` | 是 | — | 用于 badge 的 DSH 版本 |
| `label` | 否 | `DSH` | 左侧标签 |
| `message` | 否 | `<dsh-version> compatible` | 右侧版本/状态文案 |
| `color` | 否 | `2ea44f` | 右侧背景色，CSS 十六进制颜色 |
| `output` | 否 | `dsh-compat-badge.svg` | SVG 输出路径，相对工作区根目录 |

| 输出 | 说明 |
|---|---|
| `path` | 生成的 SVG 路径 |
| `markdown` | 可直接嵌入 README 的图片 Markdown |

模板位于 `badge/template.svg`，渲染脚本位于 `badge/render.mjs`。`badge` step 只在检查成功后运行；检查失败时不会生成或覆盖旧 badge。

## README 引用

把生成的 SVG 提交到仓库后，用 `templates/compatibility-badge.md` 的格式在 README 中引用：

```markdown
[![DSH compatible: 0.4.0-rc.1](assets/dsh-compat.svg)](https://github.com/OWNER/REPO/actions/workflows/dsh-compat.yml)
```

将 `OWNER/REPO`、版本列表与 SVG 路径替换为调用仓库的实际值。badge 上直接展示本次兼容性检查覆盖的 DSH 版本。
