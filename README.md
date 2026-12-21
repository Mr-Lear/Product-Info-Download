# LEAR 产品资料下载中心

适用于 GitHub Pages。浏览和维护均无需安装依赖。首页只读，所有保存操作都发生在本机选择的项目文件夹里。

## 第一次使用

1. 在桌面版 Edge 或 Chrome 中打开仓库根目录的 `manage.html`。选择 **Product-Info-Download** 文件夹并允许读写。
2. 点击左侧一条「示例」，输入真实品名与型号，选择图片、PDF 规格书和上位机安装包。也可以先保存品名，缺少的文件会显示「待上传」。
3. 填写版本号、更新日期和更新说明，点击 **保存到本地**。该产品的示例图和示例规格书会从清单中移除。依次替换其余三款，或用 **新增产品** 添加更多产品。
4. 打开 `index.html` 检查名称、图片和两个下载入口。已打开的页面需要刷新。支持按品名、型号或分类搜索，按 `/` 聚焦搜索框。
5. 在 Git 客户端中核对变更。首次发布包括根目录的页面、清单、`assets/` 和 `.nojekyll`。以后更新时同时提交 `products.js` 和 `files/` 下的新附件，然后推送到发布分支。

四款初始产品、配图和 PDF 均为演示内容。请在正式发布前替换。示例不包含真实上位机软件。

## 发布到 GitHub Pages

首次推送后，打开[仓库 Pages 设置](https://github.com/Mr-Lear/Product-Info-Download/settings/pages)，选择 **Deploy from a branch**，选择本次推送的分支和 **/(root)**，点击 **Save**。部署完成后使用该页面显示的站点链接。参见 [GitHub Pages 发布源说明](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

公开页面不会连接 GitHub 账号，也不能修改远程仓库。请仅提交允许公开的资料。不要将内部文件、密钥或含临时访问凭据的链接放入仓库。

## 日常更新

- **改版**　在维护页选中产品，只选择需要更新的附件，填写对应版本号和更新说明。未重新选择的文件会被保留。保存后，更新记录中会增加一条记录。
- **大文件**　上位机建议使用 ZIP。超过 100 MiB 的文件请上传至 [GitHub Releases](https://github.com/Mr-Lear/Product-Info-Download/releases)，在维护页切换至「外部链接」，粘贴公开的 HTTPS 下载地址。请先在未登录的窗口验证。参见 [GitHub 文件大小说明](https://docs.github.com/zh/repositories/working-with-files/managing-large-files/about-large-files-on-github)。
- **下架**　勾选移除原文件或点击「移出列表」只会更新清单。旧附件仍在磁盘上，已发布的旧链接仍可能有效。需撤下旧附件时，确认没有其他产品引用后，再从发布分支移除对应文件。
- **清理示例**　所有示例替换完毕，并确认清单中没有 `assets/demo/` 引用后，可移除此目录。
- **多人维护**　编辑前先同步仓库。清单被其他程序修改后，维护页会阻止本次保存，重新打开页面并载入最新清单后再编辑。
- **换品牌**　页眉和页脚文字、技术博客及 GitHub 链接在 `index.html`。标志为 `assets/mark.svg`，横幅插图为 `assets/download.svg`。

## 手工编辑清单

不使用维护页时，可以直接编辑 `products.js`。保留 `window.PRODUCTS = [...];` 结构，数组内容采用标准 JSON，不加注释或尾逗号。页面按数组顺序显示产品。以下是一条手工维护的示例，需要放入实际文件后再使用。

```json
{
  "id": "my-device",
  "name": "设备品名",
  "model": "DEV-01",
  "category": "控制器",
  "image": "files/my-device/photo.webp",
  "spec": { "url": "files/my-device/manual.pdf", "version": "1.0" },
  "software": { "url": "files/my-device/setup.zip", "version": "2.0" },
  "updated": "2026-12-21",
  "notes": "更新上位机软件"
}
```

- 每个产品的 `id` 必须唯一且保持不变，使用英文字母、数字、连字符或下划线。型号未确定时填写空字符串。正式产品不需要 `sample` 字段。
- 本地路径以 `files/` 或 `assets/` 开头，使用正斜杠，注意大小写。不要写 Windows 盘符。没有图片可将 `image` 设为 `""`，未发布的 `spec` 或 `software` 设为 `null`。
- 维护页会自动记录附件字节数 `bytes` 和更新历史 `history`。手工替换文件时请同步更新这些信息。没有历史记录时，下载页显示当前版本和说明。
