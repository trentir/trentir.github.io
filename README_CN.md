# Languagochi

Languagochi 是一款单人浏览器人生模拟游戏。新角色出生于俄罗斯的一个地区。随着角色成长，你会做出关于学业、工作和人际关系的决定，并通过包含对话、选项和译文的场景练习英语。游戏界面为俄语，进度保存在浏览器中。

## 本地运行

使用 Node.js 22.13 或更新版本，以及 `package.json` 中指定的 pnpm 版本。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开[游戏](http://127.0.0.1:3089/)。

## 构建 GitHub Pages 版本

```sh
corepack pnpm build:pages
corepack pnpm preview:pages
```

打开[静态预览](http://127.0.0.1:3090/languagochi-webapp/)。预览使用与 GitHub 项目站点相同的路径，并提供构建生成的 `dist-pages/` 目录。预览和开发服务器的浏览器存档彼此独立。

将 `dist-pages/` 的内容作为 Pages 构建产物发布，或将这些文件放到发布分支的根目录，并在仓库的 Pages 设置中选择该分支。请包含 `.nojekyll`。如果仓库改名，请更新 [vite.pages.config.ts](vite.pages.config.ts) 中的 `base` 并重新构建。静态版本无需 Worker 或 API 凭证。

## 内容与鸣谢

[内容工具说明](planner/README.md) 介绍生成、校验和预览流程。[研究记录](docs/research/1in8b-life/README.md) 说明独立的设计参考。Languagochi 基于原版 [1in8b](https://github.com/0xRe/1in8b) 的模拟机制。

[MIT 许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md) · [English](README.md)
