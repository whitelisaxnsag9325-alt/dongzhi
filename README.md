# 冬至安康 · 2.5D 空间手绘雪夜祝福

基于 Three.js + GSAP 复刻 Mental Canvas 质感的 2.5D 立体手绘冬至祝福页，专为微信 / 手机 9:16 竖屏与国内 5G 弱网环境深度优化。

## 在线访问
- **默认祝福页**：`https://whitelisaxnsag9325-alt.github.io/dongzhi/`
- **定制专属祝福链接（一人一链接）**：
  `https://whitelisaxnsag9325-alt.github.io/dongzhi/?main=冬至安康&sub=长夜有灯，岁寒有你&from=你的名字&open=冬至快乐`

## 核心特性
1. **Mental Canvas 2.5D 手绘空间层次**：7 张统一画风的厚涂粉彩/水粉分层素材（深蓝雪夜电线杆、双层覆雪红梅树、复古暖光路灯、纯黑底 `AdditiveBlending` 柔光锥、围巾小奶牛猫 + 热气腾腾冬至汤圆、暖金/月光双色积雪坡）+ `UnrealBloomPass` 柔光辉光 + 3D 飘雪与环树星尘。
2. **14 秒 4 段丝滑书签运镜 + 自由 3D 漫游**：开篇侧景 → 树冠仰拍 → 暖灯小猫与“喵~”特写 → 全景拉远揭晓高空冬至祝福大字；播完后支持自由拖拽环顾与双指/滚轮缩放，并可随时重播或在线定制并一键复制专属链接。
3. **防国内 5G / 微信打不开全链路优化**：
   - JS 主包/CSS/Three.js/GSAP 入口采用同源 + `fastly.jsdelivr.net` / `gcore.jsdelivr.net` / `jsd.onmicrosoft.cn` 多源 CDN 竞速；
   - 所有 2.5D 分层素材均为高压缩透明 WebP（总计 ~670 KB）并走四源 CDN 竞速；
   - 背景音乐 `bgm_winter.mp3` 采用 `preload="none"` 零首屏阻塞，首屏后四源 CDN 竞速拉取为内存 Blob 零卡顿循环播放；
   - 自托管华文行楷子集 WOFF2 字体（116 KB），不依赖海外字体 CDN；
   - 内联启动守护脚本（2.6s 提示、14s 一键破缓存重试）。

## 本地开发与一键更新部署
- 本地预览：`npm run dev`
- 打包构建（输出至 `docs/`）：`npm run build`
- 一键构建并推送上线：双击 `一键更新部署.bat`
