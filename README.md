# 乙羽工具箱 · Yiyu Photoshop Toolbox

一个可停靠在 Photoshop 侧栏的中文 UXP 面板。给图层或组命名后，可以立即导出、编辑后自动更新，或在保存 PSD 时生成图片。切到工具箱首页或其他工具时，已开启的监听继续运行。

**[下载最新版](https://github.com/YIYUKs/yiyu-photoshop-toolbox/releases/latest)** · [历史版本](https://github.com/YIYUKs/yiyu-photoshop-toolbox/releases) · [更新记录](CHANGELOG.md)

## 安装

面向 Photoshop 25.0 及以上版本，主要在 macOS 的 Photoshop 2024 上测试。打开下载页的 **Assets**，选择一种方式安装。

| 文件 | 使用方法 |
| --- | --- |
| `Yiyu-Toolbox-版本号-Mac.jsx` | Mac 推荐。拖到程序坞中的 Photoshop 图标。也可从「文件 → 脚本 → 浏览」运行。确认安装后完全退出并重新启动 PS。 |
| `Yiyu-Toolbox-版本号.ccx` | 使用 Creative Cloud 桌面应用安装。此路径尚未在所有平台验证。 |
| `INSTALL.txt` | 安装与使用说明 |
| `SHA256SUMS.txt` | 下载文件的 SHA-256 校验值 |

从「增效工具 → 乙羽工具箱」打开面板，拖动标题标签到右侧停靠栏。JSX 负责安装，日常操作在面板里完成。Mac 安装器支持从原版 1.3 升级。两种安装方式请勿混用。

## 生成图像资源

先保存本地 PSD，关闭同一文档上的 Generator 图像资源和旧版脚本监听。打开「生成图像资源」，选择立即导出，或开启一种自动模式。输出默认放在 PSD 旁的 `文档名-assets` 文件夹。**同名文件会覆盖**，图层改名后旧文件保留。

| 图层或组名 | 输出 |
| --- | --- |
| `logo.png` | 保留透明像素，裁掉外围空白 |
| `logo.png, 200% icons/logo@2x.png` | 原图和子目录中的双倍图 |
| `320x? 封面.jpg90%` | 宽 320 像素，高度等比，约 90% 质量 |
| `50% preview.gif` | 半尺寸静态 GIF |

目标图层或组有启用的像素蒙版时，按画布内的蒙版选区保留留白。矢量蒙版没有单独的留白计算。当前面板不支持 PNG8。可先用「资源命名检查」预览名称、检查冲突。

- **跨页面监听**　同一时间监听一份文档。切换到其他文档会暂停，切回后继续。关闭目标文档、卸载面板或退出 PS 后需要重新开启。
- **文档保护**　导出过程中临时调整当前文档，通过 Photoshop 历史回滚恢复状态，不为每张图打开副本窗口。建议在重要工作前保存原稿。
- **权限**　为直接写入 PSD 同级目录，面板申请本地文件完整访问权限。面板本身不申请网络权限。安装时可能需要访达或管理员授权。

## 换电脑继续开发

**[AI 接手指南](AGENTS.md) · [换机与维护手册](docs/MAINTENANCE.md)**

新工具的注册示例、后台监听、回归检查和升级注意事项见维护手册。换机后可以把仓库地址和手册开头的接手提示一起交给 AI。

准备 Git、Node.js 18 或更高版本、命令行 zip。项目没有第三方 npm 依赖。

```sh
git clone https://github.com/YIYUKs/yiyu-photoshop-toolbox.git
cd yiyu-photoshop-toolbox
node work/tests.js
node work/panel-test.js
node work/package-panel.js
```

使用 Adobe UXP Developer Tool 加载 `work/panel/manifest.json` 调试。面板源文件在 `work/panel/`，Mac 安装器模板是 `work/uxp-install.jsx`。`work/history/v1.3/` 用于校验已安装版本。构建产物在 `dist/`。

每台电脑开始工作前先运行 `git pull --ff-only`，完成修改后提交并推送。公开仓库使用文件白名单。添加新模块时检查 `.gitignore`、打包清单和升级逻辑，避免提交本地设计素材。

### 发布新版本

1. 保留上个版本的面板快照，更新打包脚本的升级基线和安装器提示。同步修改 manifest、package.json、使用说明与更新记录。
2. 运行测试和构建，在 Photoshop 中验证安装、跨页保存和文档恢复。核对本次构建的文件。
3. 推送已验证的提交，给该提交打上 `v主版本.次版本.修订号` 标签。在 GitHub Releases 创建对应版本，上传当次生成的 JSX、CCX、安装说明和校验值。发布后确认下载页可访问。
