# 博弈论 · 从入门到顶级（交互式教程）

零基础友好的中文博弈论教程：9 个章节、10 个可动手的浏览器实验、135 条可回溯的文献。
纯静态网站（HTML + CSS + 原生 JS），无构建步骤、无外部依赖。

## 内容

| 文件 | 内容 |
|---|---|
| `index.html` | 首页与学习路径 |
| `ch1.html` … `ch9.html` | 什么是博弈 → 纳什均衡 → 动态博弈 → 混合策略 → 重复博弈 → 不完全信息 → 拍卖与机制设计 → 演化与学习 → 行为博弈与前沿 |
| `labs.html` + `assets/labs.js` | 10 个实验：迭代囚徒困境、2×2 求解器、最后通牒、蜈蚣、鹰鸽复制动态、拍卖模拟、折现因子、猜硬币、柠檬市场、12 题自测 |
| `refs.html` | 文献库（[1]–[135]），按主题分组 |
| `glossary.html` | 中英术语表 |
| `assets/app.js` / `assets/style.css` | 导航、主题（浅色 / 深色 / 跟随系统 + 6 种强调色）、通用绘图工具 |

## 本地预览

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

直接双击 `index.html` 也能用（部分浏览器在 `file://` 下不保存主题偏好）。

## 部署（GitHub Pages）

仓库自带 `.github/workflows/pages.yml`：推送到 `main` 后自动发布。首次使用需在
**Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
发布地址为 `https://<用户名>.github.io/<仓库名>/`。

## 审核记录

内容与代码的审核结果、每一处修改的原因见 [`AUDIT.md`](AUDIT.md)。
