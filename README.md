# 小小建筑师 · 3D 磁力片博物馆

把孩子的每一次磁力片创意，珍藏成清晰、通透、可 360° 交互的 3D 彩窗作品集，并支持**自由换色**、**分步还原搭建动画**、**爆炸分解视图**和**儿童图标版零件清单**。

## 核心特点
- **10 种专属磁力片 1:1 建模**：还原真实钻石棱面、半透明彩窗光感与边框内嵌小磁铁条。
- **不限色板的自由换色工作室**：支持任意 HEX / 全色域取色盘，提供「单片点涂 / 同色全换 / 整模块换色 / 灵感主题 / 一键还原原色」。
- **真正好用的还原助手**：分步搭建动画播放、爆炸分解视图、正/侧/俯视快捷镜头、实拍原图放大对比、动态零件清单（支持打印）。
- **零服务器 & 零 API Key 风险**：平时通过 OpenCode 或本地 AI Agent 建档并推送到 GitHub，网页端作为纯静态公开只读博物馆托管在 GitHub Pages，亲友和家人多端随时打开欣赏。

## 本地运行

```bash
npm install
npm run dev
```

## 3 分钟部署到 GitHub Pages

1. 在 GitHub 创建一个新仓库（例如 `magnetic-tiles-museum`），设为 **Public**（公开只读展示，只有你自己有仓库写入权限）。
2. 在本目录初始化并推送代码：
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "feat: init 3D magnetic tiles museum with 001 rainbow castle"
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库的 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
4. 等待约 1 分钟部署完成后，即可通过 `https://<你的用户名>.github.io/<仓库名>/` 在手机、iPad 和电脑上访问，也可以直接把链接发给亲友欣赏！

## 以后如何新增作品？

直接把孩子的新作品照片（或绕拍短视频）发给 **OpenCode**，告诉它“按照 `AI_RECONSTRUCTION_GUIDE.md` 帮我建档这个新作品”。确认 3D 效果无误后 `git push`，网站会自动更新上线。
