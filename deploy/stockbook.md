# 安心看股下载区

官网入口：`/download#stockbook`，任何人都能访问。「家庭试用」是版本说明，不是访问限制。

## 发布边界

- 官网仓库只维护页面、测试和部署规则。安装包、对应源码包、许可和发行清单由独立发布流程提供，不进这个仓库或前端构建产物。
- 首次分发前，确认官网部署已使用 `rsync --delete --exclude=/stockbook/`。站点根目录下的 `stockbook/` 必须是真目录，里面的版本目录和当前版本指针由发布流程维护。不要用 `--delete-excluded`，回滚官网也要保留这条排除规则。
- 同一批次提供 `StockBook.apk`、`StockBookReader.apk`、`StockBook-Windows.zip`、`Android-Source.zip`、`Windows-Source.zip`、`LICENSE.txt`、`latest.json` 和 `SHA256SUMS.txt`。核对完整后整批切换，回滚同理。

## 验收

1. 同源 HTTPS 直接读取 `/stockbook/latest.json` 和 `/stockbook/SHA256SUMS.txt`，不得跳转、返回 SPA 页面或长期缓存。前者的字段为 `schema: 1`、`android`、`reader`、`windows`。每个平台独立提供三段版本号 `version` 和正整数 `code`；两款 Android 应用另含各自的包名 `id`。后者逐行列出其余七个文件的 SHA-256、两个空格及文件名。
2. 电脑和手机打开下载区，确认扫码、锚点、三个版本号和原有入口。实际下载各文件，核对其 SHA-256 与发行记录；页面的摘要校验只检查元数据一致性，不能替代安装包验签。下载链接的 `?v=` 使用文件摘要前缀，缓存层须区分查询串。
3. 缺少清单、两份元数据不一致或超时，安心看股只显示重试，不提供未经核对的链接。确认启梦、诗绘、启梦老师仍可用。
