# 换机与维护手册

## 在另一台电脑开始

只使用插件时，直接从 [Releases](https://github.com/YIYUKs/yiyu-photoshop-toolbox/releases/latest) 下载。继续开发时，用 Git 克隆仓库，便于保留提交历史和同步修改。

```sh
git clone https://github.com/YIYUKs/yiyu-photoshop-toolbox.git
cd yiyu-photoshop-toolbox
git status -sb
node work/tests.js
node work/panel-test.js
node work/package-panel.js
```

准备 Git、Node.js 18+ 和命令行 zip。无需第三方 npm 包。推送时在新电脑自行登录有仓库写权限的 GitHub 账号，不要复制旧机器的凭据。用 Adobe UXP Developer Tool 加载 `work/panel/manifest.json` 调试，避免同时加载相同 ID 的安装版。

给不自动读取 AGENTS.md 的 AI，可以直接发这段话：

> 请先读 AGENTS.md、README.md 和 docs/MAINTENANCE.md，检查当前分支与未提交改动，运行基线测试。按现有工具注册方式实现以下需求，保留跨页监听和无跳窗导出。完成后说明改动、测试、未验证项与下一步。我的需求是……

## 项目如何运行

| 文件 | 维护内容 |
| --- | --- |
| `work/panel/manifest.json` | PS 25.0 起、插件身份、尺寸、图标和本地文件权限 |
| `work/panel/index.html` | 共享导航、状态条、工具页面和样式 |
| `work/panel/main.js` | 菜单、监听、文件位置、渲染与保存 |
| `work/panel/rules.js` | 命名解析、尺寸、路径安全与重名检查。检查页和导出共用 |
| `work/tests.js`、`work/panel-test.js` | 命名规则测试和模拟 PS、面板事件的回归测试 |
| `work/package-panel.js`、`work/uxp-install.jsx` | 构建 CCX、生成 Mac 安装脚本、识别旧版和备份 |
| `work/history/v1.3/` | 1.4 安装器逐字节识别旧版所需的快照，不在这里改功能 |

当前版本以 manifest 和 package.json 为准。1.4 的插件 ID 为 `com.local.layerassets.panel`，面板入口为 `assets`，Mac 安装目录名为 `YiyuLayerAssets`。这些标识沿用历史版本。

### 三条需要保留的行为

1. **切页面不停止服务。** `go()` 只切换页面并调用可选的 `open`。工具箱启动时，`init()` 注册一次保存通知和一个 1300 毫秒定时器。保存通知设置 `queued`，`tick()` 还会检查修改后再保存的状态。编辑模式等待历史编号稳定后才导出。
2. **切文档要隔离。** 当前只监听一个文档 ID。切到其他文档暂停，切回继续，关闭目标文档后停止。监听状态不会跨 Photoshop 重启保留。新工具不要复用导出服务的 `watch`、`mode` 或 `busy` 作为自身的开关。
3. **导出不改变原稿。** `start()` 在模态范围内调用 `rules.plan()`，逐项交给 `render()`。每次临时修改前暂停历史，在 `finally` 中用 `resumeHistory(sid, false)` 回滚，并检查文档、历史与保存状态。保留目标像素蒙版留白，普通层裁掉透明边。文件已经写到磁盘后，历史回滚不会撤回这些文件。

## 新增一个工具

以下用只读的「文档信息」演示接入位置。示例没有加入正式功能。

在 `work/panel/main.js` 的 `tools` 数组中添加一项，注意与上一项之间的逗号。

```js
{ id: 'docInfo', title: '文档信息', detail: '查看画布尺寸', symbol: 'i', open: showDocInfo }
```

在同一文件中添加函数，按需处理切换文档后的刷新。

```js
function showDocInfo() {
  const d = active();
  show('docInfoSize', d ? d.width + ' × ' + d.height + ' px' : '请先打开文档');
}
```

在 `index.html` 中与 `view-check` 同级放入页面，避免嵌到其他页面内部。

```html
<div id="view-docInfo" style="display:none">
  <div id="docInfoSize"></div>
</div>
```

菜单由 `buildMenu()` 生成。为每个工具分配唯一 ID，避免使用保留的 `home`。需要即时更新的页面可参考 `sync()` 中检查页的刷新方式。按钮事件只绑定一次。后台功能应提供清晰的启停状态，多个写操作应协调执行，避免同时修改文档。

## 验收清单

- [ ] 基线命令通过。为新增行为补测试，覆盖无文档、重复进出页面、取消或失败。
- [ ] 在 PS 中准备本地测试副本，建立名为 `logo.png, 200% icons/logo@2x.png` 的图层和带像素蒙版的命名组。检查输出路径、尺寸、透明留白和重复命名提示。
- [ ] 开启保存导出，切去新工具保存同一 PSD，确认只导出一次且页面不跳转。关闭开关后再次保存，不应导出。再测编辑更新和切换文档。
- [ ] 检查活动文档、选区、活动图层、历史和未保存修改是否保留。模拟写入失败时使用测试副本。检查窄面板滚动和折叠后展开。
- [ ] 记录实际测试平台和未覆盖项。没有 PS 时只能报告模拟与构建结果。

## 打包和发布

**最容易漏掉的是新增文件。** 当前构建脚本只收集四个指定文件和 icons 中的 PNG，并按同一份清单读取旧版快照。新模块可能在开发模式正常，构建时却缺少旧版同名文件。新增或删除文件时分别生成新旧文件清单，检查安装器创建子目录、备份、失败恢复及旧版识别。不要向旧快照补入虚构文件。

1. 用 `git status -uall` 和 `git check-ignore -v 文件路径` 核对新文件。仓库根目录和 work 采用白名单。检查暂存差异，确保没有设计文件或个人信息。
2. 从上一正式标签提取原始面板快照。更新构建脚本中的快照路径、安装器版本提示、安装说明来源（当前为 `work/intro14.txt`）及文件名替换逻辑。同步 manifest、package.json、README 和 CHANGELOG。
3. 运行测试与构建。检查 `dist/` 中本次生成的 JSX、CCX、INSTALL.txt 与 SHA256SUMS.txt。使用 `unzip -l` 核对 CCX 内容，实测全新安装和覆盖升级。用干净克隆再构建一次，排除对未跟踪文件的依赖。
4. 发布时把已验证的提交推送到 GitHub，创建对应的 `vX.Y.Z` 标签并发布 Release，上传这四个文件。不要覆盖已有正式标签。下载发布附件，在下载目录运行 `shasum -a 256 -c SHA256SUMS.txt`。只提交源码不会自动发布。
5. 换电脑前推送工作分支并说明未完成事项。下一台电脑核对分支并快进同步。遇到冲突先保留两边工作，避免强制推送。
