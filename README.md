# 月塘来信 · 四季骑行

**V13.1.1 · 动感校园** ｜ 以娄底职业技术学院为背景的第三人称 3D 校园漫游游戏。

从南门出发，沿樱花大道骑行，到学海湖栈桥钓鱼，或在田径场跑一圈挑战自己的纪录。你也可以切换季节、时段和天气，给喜欢的景色拍一张明信片。

本项目为个人创作，场景与玩法经过艺术化处理。校园布局仅供游戏体验。

## 开始游玩

[在线游玩](https://ccqfyy.github.io/Loudi-Campus-3D/)。离线游玩请下载 [offline.html](https://ccqfyy.github.io/Loudi-Campus-3D/offline.html)，用支持 WebGL 的 Chrome 或 Edge 打开。低配设备可以在出发前勾选「流畅优先」。浏览器允许本地存储时会记住此选择。在设置中点「自动」即可恢复自动调节。

## 键盘和鼠标

| 操作 | 按键 |
| --- | --- |
| 移动或驾驶 | W、A、S、D |
| 加速 | 按住 Shift 和 W |
| 上下车 | F |
| 切换视角 | V |
| 第三人称环视 | 按住鼠标右键拖动 |
| 车灯和双闪 | L 和 Z |
| 在学海湖栈桥抛竿或提竿 | E |
| 暂停与帮助 | Esc |
| 性能面板 | F3 |

## V13.1.1 工程与画质

电影、2K 和 4K 档现在使用高精度深度采样，并在采样像素的中心重建空间位置，修复平坦地面上的横向假阴影。

- 在线版按模块加载，封面、Three.js、校园和模型分别缓存。离线版仍可单文件运行。
- 流畅档保留接触阴影，关闭实时阴影贴图与环境反射预过滤，简化静态建筑材质、云层和远处小物件，延后生成草地遮罩。远景树冠切换到简化模型，远景林带按视野裁剪。转身背对湖泊时，晴天可以跳过湖面反射绘制。
- 自动画质先根据设备信息选档。持续掉帧时先降低 3D 渲染分辨率，再降档。帧率稳定后逐步恢复分辨率。手动选择流畅档仍允许动态分辨率，其他手动档位保持固定。录制期间锁定输出大小。
- 流畅档关闭操作面板下的实时背景模糊。隐藏的小地图停止重绘，速度和地点等文字按需刷新，车辆物理与任务计时继续独立运行。
- F3 开关性能面板。P95 是最近最多 120 个有效帧间隔的第 95 百分位。更新和绘制提交耗时由 CPU 计时，主场景统计不含全部额外通道。

## 开发与构建

使用 Node.js 22.12+ 和 npm，在仓库根目录运行以下命令。

```bash
npm ci
npm run dev
```

在启用 WebGL 的浏览器中打开 Vite 输出的地址。修改源码时会自动刷新。`src/index.html` 是 Vite 入口，双击游玩请使用构建后的离线版。

```bash
npm test
npm run build
npm run preview
```

- `dist/index.html` 和 `dist/assets/` 组成在线版。部署时保留 `dist/THIRD-PARTY.txt`。
- `dist/offline.html` 由同一份源码构建，脚本、样式、图片与模型均内嵌。可单独复制使用。
- `dist/` 是生成目录。每次构建会更新其中内容，勿在此编辑源码。

### 源码导航

| 路径 | 内容 |
| --- | --- |
| `src/main.js`、`src/game.js` | 加载资源、初始化各系统、运行主循环、协调交互 |
| `src/core/` | 单次游戏的共享状态、玩家位置重置、键盘、鼠标和触控输入 |
| `src/world/` | 地形高度、植被、车辆模型与 GLB 读取。`campus.js` 按顺序调用 `campus/` 中的各片区构建函数 |
| `src/rendering/` | 材质、纹理、着色器、光照与季节变化、轮迹、合批、视野裁剪、后处理与反射 |
| `src/systems/` | 车辆物理、步行、停车、车门动画、碰撞、相机避障、路径搜索、天气、音频和交通 |
| `src/gameplay/` | 导览、投递任务、邮袋存档、巴士、航拍、明信片、集章、篮球、田径和钓鱼 |
| `src/ui/` | 样式、面板、地图和性能显示 |
| `src/data/`、`src/assets/` | 校园坐标、导览地标与观察机位、封面和压缩的 GLB 文件 |

修改按键时，先检查 `core/input.js` 中的事件顺序。观察、暂停和投递等专用操作在捕获阶段处理，普通快捷键在冒泡阶段处理。修改车辆手感时，`systems/vehiclePhysics.js` 使用固定的 1/60 秒步长，仪表盘和引擎音共用其中的挡位和转速计算。

主路复位和地标传送通过 `systems/roadAnchors.js` 查找可用道路点。导览和投递则使用 `systems/routing.js` 规划可以穿过广场和步道的路径。

Three.js 固定在 r149。升级前检查 `src/rendering/shaders.js` 用到的 ShaderChunk、颜色编码和阴影接口。动态物体撞倒后由原对象状态控制碰撞；如果新增或移动静态建筑，要在坐标变换完成后重新构建空间索引。

### 浏览器回归

另需 Python 3、Playwright 与 Chromium。可通过 `CHROMIUM` 指定浏览器路径。若本地无浏览器，可运行 `python3 -m playwright install chromium`。

```bash
python3 -m pip install playwright
python3 scripts/check_ssao.py
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# 另一个终端
npm run smoke -- http://127.0.0.1:4173/ dist/offline.html
python3 scripts/check_journeys.py http://127.0.0.1:4173/
```

`check_ssao.py` 在纯色平面上检查电影、2K、4K 三档是否出现异常的横向暗纹。

`check_journeys.py` 在同一页面依次检查春日邮差、雨天回信、校园邮袋和自由步行。它通过调试接口跳过长距离移动，验证任务阶段、交信、邮戳、进度码导入、返回首页和天气恢复。雨天的巴士分支检查到候车阶段。脚本还会连续切换两轮车辆，每辆车绘制后再换下一辆，检查旧车资源是否持续累积。

`npm run smoke` 验证地标、角色、出发、暂停、F3、画质、草地、导航、天气、换车和巴士。离线检查只提供单个 HTML 并拒绝外部请求。用 `CAMPUS_TIER=medium npm run smoke` 可指定起始档位。首次绘制耗时受显卡、驱动和缓存影响，软件渲染结果不代表真机帧率。

### 比较渲染负载

启动预览后，运行 `npm run benchmark -- http://127.0.0.1:4173/ low`。脚本在 640 × 360 的 Chromium 窗口中启动游戏，预热三帧后，在南门、广场和湖边依次设置 12 个位置与朝向。最后一行是汇总结果。

| 字段 | 含义 |
| --- | --- |
| `readyMs` | 从打开页面到游戏资源准备就绪的毫秒数 |
| `firstFrameMs` | 从点击出发到提交首帧的毫秒数 |
| `medianMs`、`maxMs` | 这段路线的帧间隔中位数和最大值，单位为毫秒 |
| `meanCalls`、`meanTriangles` | 主场景每帧平均绘制次数和三角形数量 |
| `geometries`、`textures` | Three.js 记录的几何资源和纹理数量 |
| `browserPssMiB` | 暂停并清理未引用对象后，整个测试浏览器各进程按比例分摊共享内存的总占用，含软件图形渲染进程。仅在 Linux 允许读取时提供 |
| `heapMiB` | 当前页面的 JavaScript 堆用量和缓冲区等底层存储。与浏览器总占用有重叠，不能相加 |

对比时使用同一浏览器、相同档位和实际渲染尺寸，交替运行两个版本多次，取各指标的中位数。避免并行运行其他图形测试。这里的内存记录是暂停后的单次采样，无法说明启动峰值或手机长时间运行时的占用。

`src/rendering/quality.js` 管理档位和帧时间判定，`economy.js` 管理材质切换，`staticCells.js` 和 `visibility.js` 负责按视野和距离筛选静态几何与实例。修改后用 `npm test` 检查自动降档、画质恢复、空间索引与场景裁剪。

## GitHub Pages

站点从 `main` 分支根目录发布，`.nojekyll` 让 Pages 直接提供静态文件。修改 `src/` 后运行以下命令。

```bash
npm run build:pages
```

命令先测试并构建，再将 `dist/` 的内容同步到仓库根目录。请将更新后的 `index.html`、`offline.html`、`assets/` 和 `THIRD-PARTY.txt` 与源码一起提交并推送到 `main`。这四项均为自动生成的发布文件，请勿手动编辑。开发和本地预览仍使用 `npm run dev` 和 `npm run preview`。
