# 红墙序

一款竖屏宫廷人生模拟器。你从低位入宫，自己定每旬的去处。可以练一门手艺、赴一场约、带孩子游园，也可以凭原簿和存根替人洗清嫌疑。即使你留在住处，六宫的人仍会结交、疏远、借力或翻案。

剧情和人物小传随包提供，所有判定、计分和存档在本机完成。无需账号、密钥、额度或联网服务。

## 开始玩

- **单文件**　解压离线包，把 `hongqiangxu.html` 保存在本机，用支持运行本地网页的完整浏览器打开。图像、字库与音乐已内嵌。第一次打开较慢时，请等封面出现。
- **静态目录**　完整解压 `hongqiangxu/`，保持目录名与层级，打开其中的 `index.html`。也可在仓库根目录用 `node tools/hqx/serve.mjs` 开启仅本机可见的静态预览，地址为 `http://127.0.0.1:8624/hongqiangxu/`。
- **竖屏操作**　点「开新档」，选定出身与帝王。进入住处后左右滑动长景，点宫门出行，点床榻过旬。点击画面推进对白。打开面板右上角的问号可以重看提示。设置里的「阅读」可切换整句显示、放大正文和减弱动效。
- **保存进度**　每个有效动作都会更新自动档。点「设置 → 存档」可用六个手动档和文件导入导出。导入会替换本机自动档，已有手动档保留。换设备、切换打开方式、移动文件或清理浏览器前，先导出 JSON。部分手机的文件预览器不会运行脚本，部分隐私模式只允许本页临时保存。

如需在手机上离线重开已加载的静态站，请确认「设置 → 阅读」显示离线资源已就绪。浏览器可能自行清理缓存，本机文件和导出的存档请另行保管。

## 阅读与验收

| 想了解什么 | 入口 |
|---|---|
| 操作、生活、案件、人物、结局和已知边界 | [主要系统](docs/红墙序主要系统.md) |
| 触发地点、条件、前置、冷却、选项和效果（含剧透） | [完整手写事件清单](docs/红墙序事件清单.md) |
| 小砚验收顺序和预期现象 | [验收清单](docs/红墙序小砚验收清单.md) · [存档索引](验收存档/README.md) |
| 测试方法、环境、样本及结果 | [测试与长程模拟](docs/红墙序测试与长程模拟.md) · [12月31日长局专项](docs/红墙序长局审计_20261231.md) |
| 原系统的去留和基线复核 | [依赖审计](docs/红墙序依赖审计.md) |
| 改动时间线 | [开发日志](红墙序开发日志.md) · [写作规范](docs/游戏文案写作规范.md) |

## 开发与复验

分支 `hongqiangxu` 从 Misusoky/HQY 的 `dev` v525（`a92e0b3`）独立维护。唯一游戏入口在 `hongqiangxu/`。其余目录存放开发、验收或参考资料。`design/`、`宫斗模拟器原料/` 及历史审计文档只供查阅。不要将仓库根目录当作游戏目录分发。

使用 Node.js 24 运行下列命令。规则测试和打包只用内置库。浏览器验收使用 Playwright 与 Chromium，可通过 `HQX_CHROME` 指定本机 Chromium。已备好依赖的机器可以完全离线复验。

```sh
# 校验手写剧情和选择，重建事件清单
node tests/hqx/events.mjs --write
# 修改脚本、图像、字库、样式或清单后，先刷新本作的缓存版本
node tools/hqx/pack.mjs --worker
node tools/hqx/regression.mjs --rules
# 单独构建，或将构建和浏览器验收一起执行。指定空目录
node tools/hqx/pack.mjs --output ../hqx-build
node tools/hqx/regression.mjs ../hqx-results
```

首次准备浏览器测试环境可用 `npm install --no-save --package-lock=false playwright@1.62.1`，没有本机 Chromium 时再用 `npx playwright install chromium`。这些开发工具不进入游戏包。遇到新字缺字，可在安装 fonttools 和 brotli 的 Python 环境中运行 `python3 tools/subset-font.py`，再更新缓存清单。

- `hongqiangxu/js/engine/` 管理规则、指令、时序、场景、存档和跨旬交割。`hongqiangxu/js/story/` 放人物、剧情、对白及结算配置。`hongqiangxu/js/ui/` 管理显示和输入。保留的历法、技能与位份等公共规则见 `js/rules.js`。
- 新增脚本要在本作 `index.html` 注册，保持规则与手写剧情的加载顺序与 `tests/hqx/harness.mjs` 一致。新增面板同步检查 `js/panel-guides.js`，运行 `node tools/test-intrigue-tutorial.mjs`。
- `tools/hqx/` 提供本地静态服务、离线打包和回归工具。`tests/hqx/` 提供动作回放、长局、存档和浏览器测试。每次完整验收输出 `result.json`、`logs/`、`sim/`、`saves/`、`browser/` 和 `build/`。
- 本作只读写 `hqx.offline.1.` 下的本地键。目录缓存按路径、内容版本隔离，Service Worker 限于 `/hongqiangxu/` 路径。单文件使用内嵌资源。独立试玩应使用专属站点和该子目录，由小砚另行安排。原游戏的站点、部署脚本与发布分支不参与本作流程。

## 复验交接包

直接玩不需要这些工具。复查本次交付时，先按上一节生成完整回归结果，再用下面的附加脚本。示例使用空目录，当前工作目录为本分支仓库根。打 ZIP 用 Python 3 标准库。第二浏览器检查需在本机备好 Firefox、`puppeteer-core@26.3.0`。整理 HTML 手册时另需 `marked@17.0.5`。这些工具均不随游戏分发。

```sh
# 用一次完整的回归结果，另存普通速度跨年五十二次的两份进度
r=../hqx-results
node tests/hqx/yearbook.mjs "$r"
python3 tools/hqx/archives.py games "$r" ../hqx-pack --extract ../hqx-readback
# HQX_FIREFOX 指向本机 Firefox 的可执行文件
HQX_FIREFOX="$(command -v firefox)" node tests/hqx/file-entry.mjs "$r" ../hqx-readback
# 从同一轮资料重新选取验收进度。对照仓库已有文件，保持原件不变
node tools/hqx/samples.mjs "$r" ../hqx-selected
diff -qr 验收存档 ../hqx-selected
HQX_RESULTS="$r/browser/handover" node tests/hqx/handover.mjs ../hqx-selected
```

维护者更新正式交接记录时，先核对进度差异，确保 `验收存档/` 是拟交付的同版进度。下列命令会将这轮报告和原始记录写到 `docs/`，只应在独立分支运行。

```sh
node tools/hqx/report.mjs "$r"
node tools/hqx/handbook.mjs "$r"
node tools/hqx/handbook.mjs "$r" ../hqx-pack/hongqiangxu-guide.html
HQX_RESULTS="$r/guide" node tests/hqx/pocket.mjs ../hqx-pack/hongqiangxu-guide.html
python3 tools/hqx/archives.py review "$r" ../hqx-pack
python3 tools/hqx/archives.py hashes "$r" ../hqx-pack
# 验收包解压后再用 Firefox 检查手册和相对链接
python3 -m zipfile -e ../hqx-pack/hongqiangxu-check.zip ../hqx-book
HQX_FIREFOX="$(command -v firefox)" node tests/hqx/booklet.mjs ../hqx-book
```

只做复验时不需要重新生成或提交报告。试运行结果、图片、日志与构建物保留在仓库外的本机目录。

- [首批新增剧情与验收](docs/红墙序剧情扩充验收_20261231.md)
