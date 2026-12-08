# Husi ProxyRules 路由资源订阅

将 [EastonSun/ProxyRules](https://github.com/EastonSun/ProxyRules#2-sing-box-srs-二进制规则集高效专有格式) 的全部 **7 个 sing-box SRS 规则集**编排为 [Husi](https://github.com/xchacha20-poly1305/husi) 可用的路由方案，提供资源订阅、路由导入预设、每日自动同步和完整校验。

[![同步状态](https://github.com/ShenFengDev/husi-proxyrules/actions/workflows/sync.yml/badge.svg)](https://github.com/ShenFengDev/husi-proxyrules/actions/workflows/sync.yml)

## 先了解两种文件

- **SRS 资源订阅**：在 Husi「路由 → 管理路由资源」添加单个 `.srs` URL，设置自动更新。资源内容会持续更新。
- **路由导入预设**：下载本仓库的 Husi 备份 v3 JSON，通过「工具 → 备份与恢复」恢复路由。它一次性导入路由顺序和资源地址，**不是节点订阅，也不是自动拉取的路由 JSON 协议**。

已按 Husi **v2.4.6** 源码核对备份 v3、资源字段和规则语法。其他版本请先确认备份格式相同；旧版可以采用下文的手动添加方式。

## 快速导入（推荐）

下载 [Husi 路由预设](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/husi/husi_backup_proxyrules.json)。

```text
https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/husi/husi_backup_proxyrules.json
```

1. 先在 Husi「工具 → 备份与恢复」导出现有配置，留作回滚。
2. 下载上面的 JSON，然后在备份与恢复界面选择文件导入，勾选「路由规则」。菜单译名可能随版本略有不同。
3. **恢复路由会替换全部现有路由规则及自定义路由资源列表。** 本预设省略 `profiles`、`groups`、`settings`，只包含路由和资源元数据。
4. 打开「路由 → 管理路由资源」，更新/下载全部 7 个资源。恢复 JSON 只登记地址，**首次资源下载仍需执行**。有失败项时，逐个重试至全部完成。
5. 每个资源预设自动更新为 **1440 分钟（24 小时）**。检查自动更新选项；如没有启动，重新保存间隔或重启应用。
6. 选择你的代理节点，使用规则分流并重新启动/重载连接。未命中的请求走当前代理。

如果希望 Husi 直接跟随原作者更新，也可下载 [上游直订版预设](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/husi/husi_backup_proxyrules_upstream.json)，导入步骤相同。两版只选择一种：规则顺序一致，资源 URL 分别指向本仓库和上游 `release` 分支。

## 七个资源订阅地址

资源名称必须保留 `.srs`；在规则里引用时去掉扩展名。以下都是可直接添加到 Husi「管理路由资源」的链接。

| 资源名称 | 用途 | Husi 订阅地址 |
| --- | --- | --- |
| `reject_domain.srs` | 广告、追踪、统计、HttpDNS 域名拦截 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/reject_domain.srs) |
| `reject_ip.srs` | 广告、追踪、HttpDNS IP 拦截 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/reject_ip.srs) |
| `private_domain.srs` | 局域网专用域名直连 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/private_domain.srs) |
| `private_ip.srs` | 私有、局域网、保留 IP 直连 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/private_ip.srs) |
| `no_cn_domain.srs` | 非大陆与需要代理的域名 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/no_cn_domain.srs) |
| `direct_domain.srs` | 中国大陆域名与大厂 CDN 直连 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/direct_domain.srs) |
| `direct_ip.srs` | 中国大陆公网 IP 直连 | [订阅](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/sing-box/direct_ip.srs) |

[纯文本订阅列表](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/subscriptions.txt) · [上游直订地址列表](https://raw.githubusercontent.com/ShenFengDev/husi-proxyrules/main/upstream-subscriptions.txt) · [机器可读资源清单](manifest.json) · [同步版本与 SHA-256](sync-status.json)

## 路由顺序与手动配置

先添加并下载上面 7 个资源，再按以下顺序创建并启用路由。域名表达式填在「域名」字段，IP 表达式填在「IP」字段；其他匹配字段留空。

| 顺序 | 路由名称 | 字段/条件 | 动作或出站 |
| --- | --- | --- | --- |
| 1 | 流量探测 | 无附加匹配条件 | `sniff` |
| 2 | DNS 劫持 | 协议 `dns` | `hijack-dns` |
| 3 | 广告与追踪域名拦截 | 域名：`set+dns:reject_domain` | `reject` |
| 4 | 广告与追踪 IP 拦截 | IP：`set-dns:reject_ip` | `reject` |
| 5 | 局域网域名直连 | 域名：`set+dns:private_domain` | 直连 |
| 6 | 私有与保留 IP 直连 | IP：`set-dns:private_ip` | 直连 |
| 7 | 非大陆域名代理 | 域名：`set+dns:no_cn_domain` | 当前代理 |
| 8 | 大陆域名与 CDN 直连 | 域名：`set+dns:direct_domain` | 直连 |
| 9 | 大陆 IP 直连 | IP：`set-dns:direct_ip` | 直连 |
| 10 | 其余流量代理（兜底） | 所有匹配字段留空 | 当前代理 |

- 第一条命中的终结规则决定出站；流量探测是前置操作。代理域名放在宽泛的大陆域名/IP 规则前，避免 CDN 或解析地址导致指定代理域名被先直连。
- `+dns` 同时生成 DNS 规则；`-dns` 只用于流量路由。因此域名拦截也会参与 DNS 请求阶段，而 IP 拦截不额外强制 DNS 响应匹配。
- Husi 出站编号：`0` = 当前代理，`-1` = 直连。拦截使用独立 `reject` 动作。没有绑定本机节点 ID，换节点后仍适用。
- 本方案采用大陆白名单直连、其余代理模式。Husi 原本也会将未命中流量送往当前代理；这里显式保留最后一条兜底，便于检查和手动配置。
- 已有自定义应用、游戏、工作网络规则时，请用手动添加方式，按实际需要放在对应通用规则之前。导入本预设后也可添加自己的例外。

## 自动同步

[GitHub Actions](https://github.com/ShenFengDev/husi-proxyrules/actions/workflows/sync.yml) 每天 **UTC 01:23 / 北京时间 09:23** 尝试同步，也可点击 **Run workflow** 手动触发。GitHub 定时任务可能排队、延迟或因仓库长期无活动暂停；它不是准点服务。客户端也有自己的更新周期，可查看 `sync-status.json` 确认最近成功同步的上游提交。

同步先解析上游 `release` 分支提交号，再从**同一提交**下载全部 7 个文件，校验 SRS 文件头、压缩数据和 SHA-256，全部通过后才发布；下载失败的运行会保留已发布版本。这里原样镜像二进制数据，不重新编译或改变上游匹配语义。

使用仓库内置的 `GITHUB_TOKEN` 完成同步发布，无需设置个人 PAT。工作流已经声明 `contents: write`。Fork 后在 `config.json` 修改 `repository`，再重新生成预设；同时更新 README 中的仓库链接并启用 Actions。

## 本地生成和验证

需要 Node.js 24，无额外 npm 依赖：

```sh
node scripts/sync.mjs
node scripts/generate.mjs
node scripts/validate.mjs
# 发布后核对公开 raw 文件与本地哈希一致
node scripts/validate.mjs --remote
```

关键文件：

- `config.json`：上游、发布仓库、规则顺序与出站映射。
- `husi/husi_backup_proxyrules.json`：本仓库资源版备份 v3 预设。
- `husi/husi_backup_proxyrules_upstream.json`：原作者资源版备份 v3 预设。
- `sing-box/*.srs`：7 个原样镜像的 SRS 资源。
- `scripts/sync.mjs` / `generate.mjs` / `validate.mjs`：同步、生成、结构与完整性校验。

校验覆盖资源数量、引用名、规则启用和排序、域名/IP 字段、DNS 标记、出站、备份版本、SRS 压缩流、文件哈希及公开链接。本项目未进行 Android 设备上的实际导入和流量回放；特定客户端版本或网络环境仍需按上述步骤检查。

## 格式依据与致谢

- [Husi 官方路由说明](https://github.com/xchacha20-poly1305/husi/wiki/Route)：`set:`、`+dns`/`-dns`、单 SRS 资源与文件命名。
- [Husi v2.4.6 备份实现](https://github.com/xchacha20-poly1305/husi/blob/v2.4.6/composeApp/src/jvmMain/kotlin/fr/husi/ui/tools/BackupViewModel.kt)：备份版本 3、`rules`/`assets` 字段以及恢复时替换列表的行为。
- [Husi v2.4.6 路由实体](https://github.com/xchacha20-poly1305/husi/blob/v2.4.6/composeApp/src/jvmMain/kotlin/fr/husi/database/RuleEntity.kt)、[资源实体](https://github.com/xchacha20-poly1305/husi/blob/v2.4.6/composeApp/src/jvmMain/kotlin/fr/husi/database/AssetEntity.kt)、[更新间隔定义](https://github.com/xchacha20-poly1305/husi/blob/v2.4.6/composeApp/src/jvmMain/kotlin/fr/husi/bg/AutoUpdateInterval.kt)：出站编号、资源地址、自动更新分钟数。
- [ProxyRules 编译实现](https://github.com/EastonSun/ProxyRules/blob/main/scripts/compile_singbox.py)：7 个 SRS 的域名/IP 类型映射。规则数据及其上游维护者的贡献归原作者。

本仓库原创脚本与文档使用 [MIT License](LICENSE)。镜像的 SRS 数据遵循上游及各数据来源的适用许可，MIT 声明不替代或变更这些权利；本仓库不主张镜像数据的原创权利。
