# AI Agent 磁力片 3D 建档规范（供 OpenCode / 本地 AI 工具使用）

当家长发来一张或多张磁力片搭建照片（或绕拍短视频），并要求“给这个新作品建档”时，请按以下流程操作。

---

## 一、标准建档步骤

1. **确定作品编号与目录**
   - 读取 `public/data/index.json`，按序号递增命名目录，例如：`public/data/works/002-rocket-station/`。
2. **预处理实拍照片 / 视频**
   - 运行 `./scripts/prepare-media.sh <原图或视频路径> <work-id>`：
     - 图片（支持 `.HEIC` / `.JPG` / `.PNG`）会自动压缩并输出到 `public/data/works/<work-id>/photo.jpg`。
     - 若输入是短视频（`.MOV` / `.MP4`），会在临时目录均匀抽取 4 张关键帧供 AI 多角度观察，并将最清晰的一帧存为 `photo.jpg`。
3. **观察照片并编写 `public/data/works/<work-id>/model.json`**
   - 尽量优先使用**高层宏模块（Macros）**描述规则结构（地基、围墙、方塔、角楼、三角城垛、金字塔屋顶等），异形单片再用 `kind: "tile"` 精确补充。
   - 按真实的搭建逻辑划分为 3~6 个 `steps`（从下到上、从底座到装饰），并为每一步写一句 5 岁小朋友也能听懂的 `tip`。
4. **更新 `public/data/index.json`**
   - 在 `works` 数组最前面（或末尾）插入该作品摘要，确保 `tileCount` 与实际编译出来的片数一致。
5. **本地验证并发布**
   - 运行 `npm run build` 检查 JSON 与构建无误，启动 `npm run dev` 预览 3D 效果，微调后 `git add . && git commit && git push` 即可由 GitHub Actions 自动部署到 GitHub Pages。

---

## 二、专属 10 种磁力片代号（以 1 个标准正方形为 1U）

| 代号 (`type`) | 中文名 | 尺寸说明 |
| :--- | :--- | :--- |
| `square` | 标准正方形 | 1 × 1 实心钻石彩窗方片 |
| `window_oct` | 八角空心窗 | 1 × 1 厚框八角镂空方片 |
| `window_open` | 大口方框窗 | 1 × 1 细框大开口方片 |
| `window_circle` | 圆孔舷窗片 | 1 × 1 居中圆洞方片 |
| `window_grid` | 田字四格窗 | 1 × 1 十字四格窗片 |
| `eq_tri` | 等边三角形 | 底 1，高 `√3/2 ≈ 0.866` |
| `right_tri` | 等腰直角三角形 | 直角边 1 × 1（局部左下为直角） |
| `iso_tri` | 大等腰三角形 | 底 1，高 `1.92` |
| `half_rect` | 半块小长方形 | 1 × 0.5 实心小长方 |
| `fence` | 栅栏城垛片 | 1 × 0.5 三齿 E 字栅栏 |

> **颜色规范**：支持任意十六进制 HEX（如 `#F472B6`、`#F97316`），网页端用户可以随时自由更换所有片的颜色。

---

## 三、坐标系与双层 DSL 宏模块速查

- **坐标系**：右手 3D 坐标系，`Y` 向上（地面 `y = 0`），`X`/`Z` 为水平 1U 网格。
- **所有节点公共字段**：`step`（1 开始的整数）、`group`（英文模块 ID，用于网页端按模块换色）、`groupLabel`（中文模块名）。

### 可用宏模块 (`kind`)

1. **`floor_rect`**：铺一整块矩形地板
   - `{ kind: "floor_rect", x0, z0, width, depth, y?, color, type?, step, group, groupLabel }`
2. **`floor_grid`**：按单元格自由铺设彩色地板（每格 `[x, x+1] × [z, z+1]`）
   - `{ kind: "floor_grid", y?, defaultType?, cells: [{ x, z, color, type?, rotY? }], step, group, groupLabel }`
3. **`wall_ring`**：围绕矩形 `[x0..x0+width] × [z0..z0+depth]` 竖立一圈围墙
   - `{ kind: "wall_ring", x0, z0, width, depth, y?, color, sideColors?, type?, step, group, groupLabel }`
4. **`wall_segment`**：沿 X 或 Z 轴竖立一排墙
   - `{ kind: "wall_segment", axis: "x"|"z", start, fixed, count, y?, color, colors?, type?, step, group, groupLabel }`
5. **`corner_l`**：90° 直角两片 L 型拐角墙
   - `{ kind: "corner_l", cornerX, cornerZ, dirX: 1|-1, dirZ: 1|-1, y, color, type?, step, group, groupLabel }`
6. **`cube_tower`**：1×1 独立方塔（可多层 + 可选四棱锥尖顶）
   - `{ kind: "cube_tower", x, z, y?, height?, wallColor, wallType?, includeFloor?, roof?: { type?: "eq_tri"|"iso_tri", color, colors?: [N,E,S,W], step? }, step, group, groupLabel }`
7. **`triangle_gable`**：1~3 层谢尔宾斯基三角城垛（2 层 = 4 片 `eq_tri`）
   - `{ kind: "triangle_gable", axis: "x"|"z", center, fixed, y, tiers: 1|2|3, color, colors?, step, group, groupLabel }`
8. **`pyramid_roof`**：1×1 底座上的四面尖顶
   - `{ kind: "pyramid_roof", cx, cz, y, tileType?: "eq_tri"|"iso_tri", color, colors?: [N,E,S,W], step, group, groupLabel }`
9. **`geodesic_pyramid`**：2×2 阶梯彩虹金字塔（4 座小金字塔 + 4 块倒三角 + 1 座顶冠金字塔，严丝合缝）
   - `{ kind: "geodesic_pyramid", x0, z0, y, quadrantColors: { nw, ne, sw, se }, notchColors: { north, east, south, west }, crownColors: [N,E,S,W], crownStep?, step, group, groupLabel }`
10. **`tile`**：任意原子单片（局部底边中点在 `(0,0,0)`，片面位于 XY 平面、`y ∈ [0, H]`）
   - `{ kind: "tile", type, color, position: [x,y,z], rotationDeg?: [rx,ry,rz], explodeVec?: [ex,ey,ez], step, group, groupLabel }`

---

## 四、AI 审稿与几何精修标准流程

当家长手动微调并保存完作品后，只要对 OpenCode 说**「帮我 AI 审稿一下 `<作品ID或名称>`」**，请按以下三步执行闭环质检：

1. **运行确定性几何质检脚本**：
   ```bash
   npm run audit -- <work-id>
   ```
   快速找出全部重复片、微小偏移/裂缝（`0.01~0.2U`）、平放微倾角、同层高度差、对称步骤分散以及地面方格分布空洞。
2. **多角度 3D 视觉审稿 + 原图对照**：
   - 在浏览器中打开该作品，分别截取 **实拍角 / 俯视 / 另一侧 / 正视** 截图，与 `photo.jpg` 对照检查：
     - 边缘是否严丝合缝、无穿模无悬空；
     - 成对拼合的斜边（如双片大长三角精确夹角为 `±atan(0.5/1.92) ≈ ±14.595°`）是否无缝贴合；
     - 整体配色、塔位与外圈对称性是否符合预期。
3. **输出精修清单并一键修复**：
   - 向家长清晰列出发现的每一处小缝隙/错位及修复方案；经确认后直接修正 `public/data/works/<work-id>/model.json`（同步更新 `public/data/index.json` 的 `tileCount`），并再次多角度截图复验。

