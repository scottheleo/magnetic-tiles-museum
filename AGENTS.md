# 项目记忆与工作流规范：小小建筑师 · 3D 磁力片博物馆

本文件记录了本项目的设计决策、账号隔离配置、现有馆藏进度与后续新增作品的标准工作流，供未来每次 OpenCode 会话直接延续上下文。

---

## 一、项目定位与核心偏好
- **目标**：为 5 岁小建筑师珍藏每一次磁力片创意，通过照片/绕拍短视频转化为清晰美观、可 360° 交互的 3D 半透明彩窗建模作品集，方便多端欣赏与分步还原搭建。
- **视觉风格**：**温暖明亮的童趣积木博物馆风**（奶油米白底色、圆润卡片、柔和木质光感、支持「奶油展台 / 柔木画室 / 彩窗夜灯」三种灯光）。
- **零 API Key 安全架构**：网页端不内置任何大模型 API Key 或写权限 Token，完全作为**公开只读**静态网站托管在 GitHub Pages；所有建档、AI 审稿和推送均在本地通过 OpenCode 完成。
- **自由换色与交互修正**：
  - 不限定磁力片色板，支持全色域自由取色与多选批量换色；
  - 支持多选位置微调、任意角度旋转（`90°/45°/30°/15°/5°/1°` + 无倾斜 YXZ 滑块 + 3D 移动箭头/旋转圆环）、**🧲 磁力边缘自动吸附**与**📐 一键放平贴地**；
  - 左下角常驻实时 3D RGB 坐标轴罗盘（红 `+X` / 绿 `+Y` / 蓝 `+Z`）；
  - 任何编辑与保存均**不重置当前观察视角**；
  - 底部「搭建步骤」栏默认折叠为迷你胶囊，点击才展开；
  - 本地开发（`npm run dev`）点击「保存修改」通过 `vite.config.ts` 的 `/__local_api/save-work` 直接写回 `public/data/works/<id>/model.json` 并同步 `index.json` 的片数。

---

## 二、GitHub 账号与部署隔离规范（重要！）
- **专用个人账号**：`https://github.com/scottheleo`（通过 `gh auth login -h github.com` Device Flow 独立登录，与公司 `github.tools.sap` 账号完全隔离）。
- **严禁改动全局 Git 配置**：本仓库仅在本地 `.git/config` 配置了：
  - `user.name = scottheleo`
  - `user.email = scottheleo@users.noreply.github.com`
  - `credential.https://github.com.helper = !/opt/homebrew/bin/gh auth git-credential`
- **仓库与线上地址**：
  - GitHub 仓库：`https://github.com/scottheleo/magnetic-tiles-museum`（Public）
  - GitHub Pages 线上只读馆：`https://scottheleo.github.io/magnetic-tiles-museum/`
  - 部署方式：`.github/workflows/deploy.yml`（推送 `main` 后约 40 秒自动构建发布）。
  - 执行 `gh` 命令操作本项目时务必带 `GH_HOST=github.com`。

---

## 三、专属 10 种磁力片零件库 (`src/engine/geometries.ts`)
按家庭实拍套装 1:1 建模（含钻石棱纹彩窗与内置银色磁铁条）：
`square`（标准正方形）、`window_oct`（八角空心窗）、`window_open`（大口方框窗）、`window_circle`（圆孔舷窗片）、`window_grid`（田字四格窗）、`eq_tri`（等边三角）、`right_tri`（1×1 直角三角）、`iso_tri`（底 1 高 1.92 大长三角）、`half_rect`（1×0.5 小长方）、`fence`（1×0.5 三齿 E 字栅栏）。

---

## 四、当前馆藏进度（共 2 座 · 312 片）
1. **`001-rainbow-castle`《彩虹中心大城堡》**（162 片，5 步）
   - 4×4 橙色广场 + 粉色外庭院 + 灰绿护城河 + 四面双大长三角粉色大箭头（`±14.5947°` 严丝合缝）+ 四角瞭望小塔 + 蓝/黄角楼与四面双层烟熏黑三角城垛 + 中心 2×2 阶梯彩虹金字塔。
2. **`002-starship-carrier`《蝴蝶彩窗星舰》**（150 片，5 步）
   - 5×6 多彩舷窗机库 + 舱内隔板 + 左侧推进引擎与粉色底板 + 两侧黄色机翼护盾 + 4 片粉色大长三角战斗背鳍 + 6 排金色蝴蝶三角马赛克 + 两侧 30° 斜边彩窗护栏 + 翡翠六边形舰首与彩色三角光翼。

---

## 五、后续新增作品 & AI 审稿标准工作流
详细建档与 DSL 语法见 `AI_RECONSTRUCTION_GUIDE.md`：
1. **媒体预处理**：`./scripts/prepare-media.sh <照片或视频路径> <新作品ID>`（例如 `003-xxx`）。
2. **AI 3D 建档**：生成 `public/data/works/<id>/model.json` 并更新 `public/data/index.json`。
3. **本地预览微调**：`npm run dev` 打开预览，用户可直接多选换色/磁吸修正并点击绿色「保存修改」落盘。
4. **AI 审稿精修**：运行 `npm run audit -- <id>`（`scripts/audit-model.mjs`）+ 浏览器多角度截图复查原图，消除微缝、错位与步骤分散。
5. **构建与上线**：`npm run build` 验证通过后 `git add . && git commit && git push origin main`，观察 GitHub Actions 完成并复验线上网址。
