# 闲鱼内容工作台

把文章、PDF、DOCX 或网页内容整理成一套可直接发布的闲鱼商品素材：

**1 张 AI 主图 + 5 张模板副图 + 5 个标题备选 + 完整上架文案**

主图调用火山方舟 Seedream 生成，副图和文案全部在本地生成，不额外消耗生图费用。

![工作台主界面](docs/studio-desktop.png)

![49 套风格选择](docs/style-picker.png)

![模板副图](docs/template-pages.png)

## 主要功能

- 读取内容链接、TXT、Markdown、HTML、DOCX 和文本型 PDF
- 自动提炼标题、价值副标题、卖点、适合人群与内容金句
- 49 套视觉风格可视化选择，支持分类与关键词搜索
- 每次只生成 1 张 1:1 AI 商品主图
- 自动生成 5 张 1080×1440 详情副图
- 自动生成 5 个闲鱼标题备选与完整上架文案
- 一键导出主图、副图、文案和状态清单 ZIP
- 提供无需安装 Node.js 的 Windows 单文件 HTML

## Windows 单文件版

直接双击 [`dist/闲鱼内容工作台-Windows.html`](dist/闲鱼内容工作台-Windows.html)，使用 Chrome 或 Edge 打开。

49 套风格缩略图、PDF 解析、模板渲染与 ZIP 导出均已内嵌，不需要服务器。

不要直接双击 `public/index.html`。该文件是服务器版源码入口，只会在启动本地服务器后正常工作；单文件版和仓库根目录入口会自动跳转到正确的 Windows 文件。

使用步骤：

1. 上传资料、粘贴正文，或尝试读取公开链接。
2. 点击“根据内容生成商品资料”。
3. 选择一个主图风格。
4. 在“Windows 单文件版”区域填写火山方舟 API Key。
5. 点击“生成 AI 主图”。
6. 检查模板副图与标题文案。
7. 点击“导出整套”。

### 网盘链接限制

夸克、百度网盘等链接通常需要登录且禁止网页跨域读取，单文件 HTML 不能自动登录。请下载文件后上传，或者复制正文粘贴。

链接框支持直接粘贴整段分享文案，会自动提取其中的网址。链接读取与文案提炼都在浏览器本地完成，不会把正文发送给大模型；只有生成 AI 主图时会调用火山方舟图像模型。

## macOS / 本地服务器版

需要 Node.js 18 或更高版本。

```bash
node server.mjs
```

打开 `http://127.0.0.1:4178`。服务器版会读取以下位置中的 API Key：

```text
~/.config/cc2image-volcengine/api_key
```

也可以设置 `ARK_API_KEY` 或 `VOLCENGINE_API_KEY`。

macOS 可双击 `start-workbench.command` 启动。

## 默认模型

```text
doubao-seedream-5-0-flash-260915
```

可在单文件版或服务器版中替换模型名。

## 安全说明

- 仓库不包含任何 API Key。
- 生成记录通过 `.gitignore` 排除。
- Windows 单文件版默认不记住 Key，勾选后才写入当前浏览器存储。
- 单文件版直接从当前电脑请求火山接口，不经过第三方服务器。
- 发布前请确认内容版权、转售授权和目标平台规则。

## 重新生成 Windows 单文件版

```bash
node scripts/build-standalone.mjs
```

输出文件位于项目上级目录的 `xianyu-content-studio-windows.html`。复制到 `dist/` 并重命名为 `闲鱼内容工作台-Windows.html` 即可。

## 致谢

风格目录与缩略图来自 MIT 许可的 [izscc/cc2image](https://github.com/izscc/cc2image)。完整第三方授权说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## License

MIT
