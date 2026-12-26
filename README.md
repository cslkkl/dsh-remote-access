<div align="center">

<a href="https://github.com/cslkkl/dsh-remote-access/releases/latest">
  <img src="assets/hero.png" alt="dsh-remote-access：把本机 DSH 带进手机浏览器" width="920">
</a>

<h1>dsh-remote-access</h1>

<p>
  <a href="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml"><img src="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/cslkkl/dsh-remote-access/releases/latest"><img src="https://img.shields.io/github/v/release/cslkkl/dsh-remote-access.svg" alt="Latest release"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4-0ea5e9.svg" alt="DSH ^0.3.0-rc.4"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2dd4bf.svg" alt="MIT License"></a>
  <a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/runtime-0%20deps-34d399.svg" alt="Zero runtime dependencies"></a>
</p>

<p><b>用你自己的一台云服务器，把电脑上的 DeepSeek Harness（DSH）带到手机浏览器。</b></p>

<p>
  本机不开放公网端口，不用第三方内网穿透，DSH 始终只监听 <code>127.0.0.1</code>。<br>
  在对话里说一句话：装 Caddy、配密码门禁、建反向 SSH 隧道；给域名时自动申请 HTTPS。
</p>

</div>

> **数据边界**　链路只经过你自己的电脑、自己的服务器和手机；SSH 私钥、DSH 签名密钥与登录哈希留在本机及其状态目录。项目不运营任何中转节点。

## 为什么是它

- **手机接着电脑用**：手机浏览器登录后就是现有 DSH Web，页面与 WebSocket 一起通，无需粘贴启动 token 或长期密钥链接。
- **只用自己的服务器**：本机主动外连建立 SSH 反向隧道，服务器入口只绑回环；没有公共中转，也不把本机 DSH 端口暴露到公网。
- **真正的密码门禁**：Caddy 用 bcrypt 校验登录，成功后写 `dshgate` HttpOnly cookie；`remote_access_rotate` 换新密码并让旧设备重新登录。
- **不动服务器上的既有站点**：Caddy 只维护独立站点片段，主配置最多追加一行 `import`；写前备份，校验失败自动回滚。
- **随 DSH 自动恢复**：连接参数写入状态文件，DSH 重启后自动重建隧道，断线每 5 秒重试。
- **零运行时依赖**：纯 Node ESM，没有编译步骤与第三方运行包；安装 Release tarball 即可使用。

## 快速开始

**你需要**：满足 DSH 要求的 Node（`^24.22.3` 或 `>=26.13.1`）、DSH `^0.3.0-rc.4`、一台可 root 公钥免密登录的 Debian/Ubuntu VPS（安全组放行 TCP `22` 与 `80`，HTTPS 再加 `443`）。从空白电脑开始，按[零基础部署指南](docs/GUIDE.md)走一遍即可。

### 1. 安装插件

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.2.1/dsh-remote-access-0.2.1.tgz
```

也可以安装 Git 标签：`dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.2.1`。

> [!NOTE]
> npm 公共仓库的同名包 `dsh-remote-access` 是另一个项目。本插件通过上面的 GitHub Release 或 Git 地址分发，不要用裸包名安装。

### 2. 把手机入口加入 DSH 信任列表

编辑 `$DSH_HOME/profiles/web/cordis.patch.yml`（Windows 默认 `%USERPROFILE%\.dsh\profiles\web\cordis.patch.yml`），加入实际访问入口：

```yaml
- id: connection
  name: '@deepseek-ai/dsh-client-connection'
  config:
    trustedHosts:
      - YOUR_VPS_IP
      - your.example.com # 用域名时保留这一行
```

已有同 `id` 配置块时，把地址并入现有 `trustedHosts`。Caddy 会保留原始 Host，这一步决定 DSH 的 `/api` 是否接受手机入口。

### 3. 重启，新开会话，让 agent 开通

重新启动 `dsh web` 并**新开一个对话**（已有会话的工具表未必刷新）。若尚未配置模型，先在 DSH 网页「设置 → 模型」填入 API Key。

```text
帮我开通手机访问，服务器是 YOUR_VPS_IP，SSH 用户 root。
```

agent 会调用 `remote_access_setup`。不传密码时自动生成 16 位随机密码并只显示一次：

```text
手机打开：http://YOUR_VPS_IP
登录用户名：dsh
自动生成的登录密码（只显示这一次，请保存）：xxxxxxxxxxxxxxxx
```

手机浏览器打开地址，输入这组账号密码即可进入 DSH。想用 HTTPS：把域名 A 记录指向 VPS、加入 `trustedHosts`，再让 agent 带上域名重新开通。

## 安全边界

- 登录密码等同于这台电脑的远程操作权限；保存好自动生成的密码，建议随后用 `remote_access_rotate` 换成自己更强的密码。
- 手机丢失或密码泄露：让 agent 调用 `remote_access_rotate`，并传入与旧密码不同的新 `password`；旧密码、旧 cookie 与已登录设备随即失效。
- 没有域名时是明文 HTTP，只适合在可信网络中做首次验证；长期使用建议配置域名与 HTTPS。
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只监听服务器回环，不需要开放。插件只支持 Debian/Ubuntu 服务器。
- 隧道随 `dsh web` 进程生命周期，DSH 退出即断；反代注入的宿主 cookie 默认 30 天，到期重新 `setup` 续签。

完整配置项、工具表、安全说明与故障排查见[使用指南](docs/GUIDE.md)；设计与认证契约见[架构说明](docs/ARCHITECTURE.md)。

## 参与和文档

- 想改代码或补文档：先看[贡献指南](CONTRIBUTING.md)与[模块手册](lib/README.md)。
- 发现安全问题：按[安全策略](SECURITY.md)私下报告，别把真实密钥、登录哈希、cookie 或服务器地址贴进公开 issue。
- 维护者文档地图见 [AGENTS.md](AGENTS.md)。

<div align="center">

**[安装包](https://github.com/cslkkl/dsh-remote-access/releases/latest) · [使用指南](docs/GUIDE.md) · [问题反馈](https://github.com/cslkkl/dsh-remote-access/issues) · [贡献指南](CONTRIBUTING.md)**

[MIT](LICENSE) © cslkkl

</div>
