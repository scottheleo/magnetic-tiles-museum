#!/usr/bin/env node
/**
 * 磁力片 3D 模型几何质检脚本（AI 审稿第一步）
 * 用法：node scripts/audit-model.mjs <work-id>
 * 示例：node scripts/audit-model.mjs 001-rainbow-castle
 */
import fs from 'node:fs';
import path from 'node:path';

const workId = process.argv[2] || '001-rainbow-castle';
const modelPath = path.join(process.cwd(), 'public', 'data', 'works', workId, 'model.json');

if (!fs.existsSync(modelPath)) {
  console.error(`找不到作品文件: ${modelPath}`);
  process.exit(1);
}

const model = JSON.parse(fs.readFileSync(modelPath, 'utf-8'));
const items = (model.items || []).filter((it) => it.kind === 'tile');

if (items.length === 0) {
  console.log('该作品使用宏模块描述，请在网页中打开或保存后再运行单片级几何质检。');
  process.exit(0);
}

console.log(`\n=== 🔍 磁力片 3D 几何质检报告：${model.title} (${workId}) ===`);
console.log(`总磁力片数：${items.length} 片\n`);

const issues = [];

// 1. Exact or near-exact duplicate tiles
for (let i = 0; i < items.length; i++) {
  for (let j = i + 1; j < items.length; j++) {
    const a = items[i];
    const b = items[j];
    if (a.type !== b.type) continue;
    const dp = Math.hypot(
      a.position[0] - b.position[0],
      a.position[1] - b.position[1],
      a.position[2] - b.position[2]
    );
    const ra = a.rotationDeg || [0, 0, 0];
    const rb = b.rotationDeg || [0, 0, 0];
    const dr = Math.hypot(ra[0] - rb[0], ra[1] - rb[1], ra[2] - rb[2]);
    if (dp < 0.06 && dr < 8) {
      issues.push({
        severity: 'error',
        category: '重复重叠片',
        detail: `#${i} 与 #${j} (${a.type}) 几乎完全重合，距离 ${dp.toFixed(4)}U`,
      });
    }
  }
}

// 2. Micro-tilt detection (tiles that look almost flat or vertical, off by 0.3° ~ 8°)
items.forEach((t, idx) => {
  const [rx, ry, rz] = t.rotationDeg || [0, 0, 0];
  const nearFlat = Math.abs(Math.abs(rx) - 90) < 8 && Math.abs(ry) < 8;
  if (nearFlat) {
    const tiltErr = Math.max(Math.abs(Math.abs(rx) - 90), Math.abs(ry));
    if (tiltErr > 0.3) {
      issues.push({
        severity: 'warn',
        category: '平放微倾角',
        detail: `#${idx} (${t.type}, ${t.groupLabel}) 存在 ${tiltErr.toFixed(2)}° 微小倾斜 (rot=${JSON.stringify(t.rotationDeg)})`,
      });
    }
  }
});

// 3. Off-grid drift detection for standard orthogonal walls & axis-aligned flat squares
items.forEach((t, idx) => {
  const [x, y, z] = t.position;
  const [rx, ry, rz] = t.rotationDeg || [0, 0, 0];
  const rzMod90 = Math.abs(((rz % 90) + 90) % 90);
  const isOrthoAngle = rzMod90 < 1 || Math.abs(rzMod90 - 90) < 1;
  const isFlatSquare =
    t.type === 'square' && Math.abs(rx + 90) < 1 && Math.abs(ry) < 1 && isOrthoAngle;
  const isOrthoWall =
    (t.type === 'square' || t.type.startsWith('window_')) &&
    Math.abs(rx) < 1 &&
    (Math.abs(ry) < 1 || Math.abs(Math.abs(ry) - 90) < 1);

  const distToHalfGrid = (v) => Math.abs(v * 2 - Math.round(v * 2)) / 2;

  if (isFlatSquare) {
    const dx = distToHalfGrid(x);
    const dz = distToHalfGrid(z);
    if (dx > 0.015 || dz > 0.015) {
      issues.push({
        severity: 'warn',
        category: '地板偏离网格',
        detail: `#${idx} (${t.groupLabel}) pos=[${x}, ${y}, ${z}] 偏离标准 0.5U 网格`,
      });
    }
  } else if (isOrthoWall) {
    const dx = distToHalfGrid(x);
    const dy = distToHalfGrid(y);
    const dz = distToHalfGrid(z);
    if (dx > 0.012 || dy > 0.005 || dz > 0.012) {
      issues.push({
        severity: 'warn',
        category: '竖墙微小偏移/裂缝',
        detail: `#${idx} (${t.groupLabel}) pos=[${x}, ${y}, ${z}] 偏离标准网格（最大偏差 ${Math.max(dx, dy, dz).toFixed(4)}U）`,
      });
    }
  }
});

// 4. Flat iso_tri height & step consistency check
const flatIso = items
  .map((t, idx) => ({ idx, ...t }))
  .filter((t) => t.type === 'iso_tri' && Math.abs((t.rotationDeg?.[0] ?? 0) + 90) < 2);
if (flatIso.length > 1) {
  const ys = new Set(flatIso.map((t) => t.position[1].toFixed(3)));
  if (ys.size > 1) {
    issues.push({
      severity: 'warn',
      category: '同层装饰片高度不统一',
      detail: `${flatIso.length} 片平放大长三角存在多个不同高度 Y=${Array.from(ys).join(', ')}（建议统一为 0.123）`,
    });
  }
  const steps = new Set(flatIso.map((t) => t.step));
  if (steps.size > 1) {
    issues.push({
      severity: 'info',
      category: '对称片搭建步骤分散',
      detail: `${flatIso.length} 片平放大长三角分散在第 ${Array.from(steps).join('、')} 步，分步演示时可能出现半个箭头`,
    });
  }
}

// 5. Roof triangle alignment check (only tilted roof eq_tri, skip flat mosaic eq_tri where rx ≈ -90°)
items.forEach((t, idx) => {
  if (t.type !== 'eq_tri') return;
  const [rx] = t.rotationDeg || [0, 0, 0];
  if (Math.abs(Math.abs(rx) - 90) < 2 && t.position[1] < 0.25) return; // flat mosaic floor triangle
  const [x, y, z] = t.position;
  const distToHalfGrid = (v) => Math.abs(v * 2 - Math.round(v * 2)) / 2;
  // Standard pyramid roofs sit on integer y=1,2,... or geodesic midY≈1.7071
  const nearIntY = Math.abs(y - Math.round(y)) < 0.08;
  const errY = nearIntY ? Math.abs(y - Math.round(y)) : 0;
  const errXZ = Math.max(distToHalfGrid(x), distToHalfGrid(z));
  if (errY > 0.004 || (errXZ > 0.015 && errXZ < 0.15)) {
    issues.push({
      severity: 'warn',
      category: '屋顶三角错位/开缝',
      detail: `#${idx} (${t.groupLabel}) pos=[${x}, ${y}, ${z}] 相对标准屋檐偏移 (ΔY=${errY.toFixed(4)}, ΔXZ=${errXZ.toFixed(4)})`,
    });
  }
});

// Print summary
if (issues.length === 0) {
  console.log('✅ 几何质检全部通过，未发现重叠、偏移、微倾角或开缝问题！');
} else {
  console.log(`共发现 ${issues.length} 项可精修细节：\n`);
  issues.forEach((iss, i) => {
    const icon = iss.severity === 'error' ? '❌' : iss.severity === 'warn' ? '⚠️' : 'ℹ️';
    console.log(`${i + 1}. ${icon} [${iss.category}] ${iss.detail}`);
  });
}

// Print floor occupancy grid for visual hole/symmetry check
const flatSquares = items.filter(
  (t) =>
    t.type === 'square' &&
    Math.abs((t.rotationDeg?.[0] ?? 0) + 90) < 2 &&
    Math.abs(t.position[1] - 0.041) < 0.05
);
if (flatSquares.length > 0) {
  const cells = flatSquares.map((t) => ({
    gx: Math.round(t.position[0] - 0.5),
    gz: Math.round(t.position[2] - 1),
  }));
  const minX = Math.min(...cells.map((c) => c.gx));
  const maxX = Math.max(...cells.map((c) => c.gx));
  const minZ = Math.min(...cells.map((c) => c.gz));
  const maxZ = Math.max(...cells.map((c) => c.gz));
  const set = new Set(cells.map((c) => `${c.gx},${c.gz}`));
  console.log(`\n📐 地面方格分布图 (X: ${minX}..${maxX}, Z: ${minZ}..${maxZ})：`);
  for (let gz = minZ; gz <= maxZ; gz++) {
    let line = `  z=${String(gz).padStart(2)}: `;
    for (let gx = minX; gx <= maxX; gx++) {
      line += set.has(`${gx},${gz}`) ? '[#]' : ' . ';
    }
    console.log(line);
  }
}
console.log('');
