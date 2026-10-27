# CalMargin · 热量行情

用股市 K 线的方式展示每日热量摄入与净摄入，结合食物份量、烹饪方式和运动记录计算热量与营养。

## 功能

- 食物与份量自动估算热量，支持克、毫升及参考份量。
- 自定义运动、分钟数、强度或设备消耗。
- 热量 K 线、餐食热力图、营养报表与 CSV 导出。
- 个人资料、身体信息、头像与饮食习惯建议。
- 历史记录筛选、餐食复用、删除撤销和保存失败恢复。
- 深色、浅色及跟随系统。
- 可关闭的登录弹窗；关闭后可以浏览界面，账户功能仍需登录。
- 手机号验证码登录接入配置，以及保留原账户的关联流程。

## 开发

需要 Node.js 22 或更新版本。

```bash
npm ci
npm run build
npm run dev
```

本地预览位于 `http://127.0.0.1:4174`。开发预览使用本地测试身份和独立 R2；正式部署使用平台身份或有效手机号会话。

## 测试

端到端测试需要 OpenSSL 和 Chromium，默认浏览器路径 `/usr/bin/chromium`，也可通过 `E2E_CHROMIUM_PATH` 指定。

```bash
npm run test:auth
npm run test:e2e
npm run test:e2e:report
```

测试使用本地 HTTPS、临时 R2 和模拟短信发送。测试控制接口不包含在正式 `dist/` 构建中。

## 短信与部署

手机号真实短信尚需开通服务并配置生产环境。参考 [PHONE-LOGIN.md](PHONE-LOGIN.md) 与 [.env.example](.env.example)。不要提交实际凭证。

本项目使用 Cloudflare Workers 兼容运行时、静态资源绑定 `ASSETS` 和 R2 绑定 `BUCKET`。`.openai/hosting.json` 保留现有 Sites 项目的部署标识；上传 GitHub 不会重新部署或改变网站访问权限。

## 说明

[发布说明](RELEASE-NOTES.md) · [测试报告](E2E-REPORT.md) · [食物数据来源](FOOD-DATA.md)

食物热量、营养与运动消耗均为估算值。
