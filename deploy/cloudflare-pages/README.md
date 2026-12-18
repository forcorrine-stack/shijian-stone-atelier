# Cloudflare Pages 安全部署包

这份配置是给当前静态页面迁移到 Cloudflare Pages 时使用的安全基线。GitHub Pages 不会读取 `_headers`，在仓库根目录直接放入该文件也不会让线上安全响应头生效。

## 发布方法

1. 先在 Cloudflare Pages 建立预览环境，把 `_headers.report-only` 临时复制为 `_headers`，观察浏览器控制台是否出现 CSP 拦截。
2. 依次验证中文首页的 3D 旋转、石材切换、鉴藏卡下载、本机询价草稿，以及抽卡页的 Draw、Create、Download、Share 和边界说明链接。
3. 验证通过后，将本目录的 `_headers` 放到发布根目录，重新部署正式预览环境。
4. 用 `curl -I` 检查响应头，不能只看 HTML 里的 meta 标签。
5. 运行 `python3 tools/check_live_security.py --base-url https://预览域名/ --production`；确认预览域名始终 HTTPS，并在绑定最终品牌域名后再次运行同一生产门禁。

```bash
curl -I https://preview.example.com/
curl -I https://preview.example.com/en.html
curl -I https://preview.example.com/draw.html
```

## CSP 哈希维护

中文和英文页面各有一段内联 JSON-LD。每次修改 JSON-LD 后，运行：

```bash
python3 outputs/shijian/tools/csp_hashes.py
```

将输出的两个 `sha256-...` 值替换进 `_headers` 和 `_headers.report-only`。不要为了省事默认加入 `script-src 'unsafe-inline'`。

当前样式策略仅对 `style-src` 放开 `'unsafe-inline'`，用于兼容页面运行时设置的样式属性；脚本仍只允许本站文件和白名单哈希。后续可把动态样式改为 CSS 类，再收紧到 `style-src 'self'`。

## 以后增加服务和支付时

这份 CSP 只对应当前“无后端、无统计、无支付脚本”的页面。加入 Turnstile、表单服务、Stripe、Shopify、分析或客服组件时，必须逐项补充最小域名 allowlist，并重新跑一遍支付跳转、邮件、WebGL 和下载测试。不要直接照搬支付平台示例中的宽泛通配符。

`Permissions-Policy` 当前关闭了支付浏览器接口。如果以后采用需要 Payment Request API 的支付组件，再将 `payment=()` 调整为实际支付域的 `payment=(self "https://实际支付域")`；如果采用跳转到托管收银台，则保持关闭。

## 当前边界

- `_headers` 文件采用 Cloudflare Pages 的路径与响应头格式。
- HSTS 使用一年并包含子域；只有确认所有子域都支持 HTTPS 后才能考虑 preload。
- `security.txt.template` 中的域名和邮箱必须替换后，再改名为 `security.txt` 发布。
- 这个部署包不包含隐私政策、销售条款、退款政策或支付配置。正式收款前必须补齐并按目标市场复核。

