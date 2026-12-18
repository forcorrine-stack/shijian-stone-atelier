# 石间展示站 · 维护与部署

## 页面

- `index.html`：中文主站。
- `en.html` + `en.js`：英文落地页，面向美国、日本、韩国及其他英语用户。
- `draw.html` + `draw.js` + `draw.css`：免费数字抽卡台，3 次/天，概率公开。
- `main.js`：中文站交互、三维石、鉴藏卡下载、询盘。
- `mineral.js`：WebGL 程序化灵石渲染。
- `media/`：石材图、馆藏照片、离线卡片底图。

## 收件配置

在 `site-config.js` 修改：

```js
window.SHIJIAN_CONFIG = {
  contactEmail: "your-business@example.com",
  instagram: "",
  tiktok: "",
  siteUrl: "https://your-site.example/"
};
```

中文页与英文页提交意向单后会复制内容并打开预填邮件。邮箱使用 Gmail 加号别名时，可在 Gmail 中建立筛选器，把 `+shijian` 邮件自动归档。

## 本地预览

在 `shijian` 目录运行：

```bash
python3 -m http.server 8000
```

打开 `http://127.0.0.1:8000/`。

直接双击 `index.html` 也能浏览，但 `file://` 下 Canvas 需要 `media/portraits.js` 才能下载卡片；抽卡页会自动加载该离线底图。

## 部署

当前配置面向 GitHub Pages 项目站：

`https://forcorrine-stack.github.io/shijian-stone-atelier/`

把本目录作为仓库根目录推送到 `main` 分支，在仓库 Settings → Pages 选择 `Deploy from a branch`，分支 `main`，目录 `/ (root)`。`.nojekyll` 已包含。

若改用自定义域名，请同步修改：

- `site-config.js` 的 `siteUrl`
- `index.html` / `en.html` / `draw.html` 的 canonical 与 og URL
- `robots.txt` 与 `sitemap.xml`

## 发布前检查

1. 打开 `/`、`/en.html`、`/draw.html`，确认移动端无横向滚动。
2. 在中文页和英文页各提交一次表单，确认邮件客户端打开且内容完整。
3. 在抽卡页点击 Draw、Create card、Download、Claim、Share、Copy invite。
4. 确认 `site-config.js` 的邮箱确实是业务收件箱。
5. 把 sitemap 提交到 Google Search Console 与 Bing Webmaster Tools。
6. 每件真实产品上架前补齐尺寸、重量、状态、材质依据、包含物与到手总价。
