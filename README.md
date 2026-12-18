# 石间展示站 · 维护与部署

## 页面

- `index.html`：中文主站。
- `en.html` + `en.js`：英文落地页，面向美国、日本、韩国及其他英语用户。
- `draw.html` + `draw.js` + `draw.css`：免费数字抽卡台，3 次/天，概率公开。
- `trust.html` / `trust-en.html`：中英文公开说明，覆盖真实与概念、AI 画面标注、免费抽卡、本地存储、隐私联络、本地参考码和跨境成交边界。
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

中文页与英文页的意向单会要求访客确认已满 18 岁，但当前版本只在浏览器本机整理并复制草稿，不上传资料，也不打开个人邮箱。`contactEmail` 保持为空；品牌域名业务邮箱、正式隐私通知和服务端收件流程上线后，再填写业务地址并重新审查预填邮件路径。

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
3. 在抽卡页点击 Draw、Create card、Download、Share、Copy invite；确认免费抽卡没有实体奖励、兑换或购买资格入口。
4. 确认 `site-config.js` 的邮箱确实是业务收件箱。
5. 把 sitemap 提交到 Google Search Console 与 Bing Webmaster Tools。
6. 每件真实产品上架前补齐尺寸、重量、状态、材质依据、包含物与到手总价。
7. 确认公开 HTML、JavaScript、文档和部署产物中没有个人邮箱、客户资料、API Key、云盘分享密钥或未发布提示词。
8. 用浏览器开发者工具确认表单在 JavaScript 失败时执行 POST 回退，不会把姓名、邮箱、地区或定制内容放进 URL。
9. 运行 `python3 tools/security_release_check.py`；正式域名上线前再运行严格模式 `python3 tools/security_release_check.py --production`。
10. 运行 `python3 tools/check_live_security.py` 检查公网五个页面的 HTTP 安全响应头、HTTPS、通配 CORS、敏感路径与 `security.txt`；GitHub Pages 原型会有预期警告。
11. 自有品牌域名迁移后运行 `python3 tools/check_live_security.py --base-url https://品牌域名/ --production`；该模式必须 0 错误后才能称生产站。
12. 确认 `/.well-known/security.txt` 可访问；自有域名启用后把 Contact、Canonical 与 Policy 更新为品牌安全邮箱和正式政策页。

## 正式站安全迁移

GitHub Pages 适合当前原型，但不会读取 `_headers`，也缺少正式站需要的 CSP、防嵌入、MIME 与 Permissions 响应头。

迁移到 Cloudflare Pages 时使用：

- `deploy/cloudflare-pages/_headers`：预览验证后的强制执行版。
- `deploy/cloudflare-pages/_headers.report-only`：先用 Report-Only 测试。
- `deploy/cloudflare-pages/.well-known/security.txt.template`：替换域名和邮箱后发布。
- `tools/csp_hashes.py`：页面 JSON-LD 变更后重算 CSP 哈希。

完整风险和上线路径见上级目录的《石间-全球独立站暴露风险与安全搭建策略.md》。
