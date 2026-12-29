# Agent 部署手册 — 客户侧自动安装、开通与交付

给拿到本仓库的其他 Agent 看。目标：在客户的电脑与客户自己的 VPS 上，把本机 DSH 安全地开放给客户自己的手机，并完成可验证的交付。

- 先自行检查能查的环境与已有配置，不要一开始把整张清单丢给客户。
- 只向客户索取本机无法得知的信息、账号授权与需要本人决定的安全取舍。
- 不读取、复述或保存客户密码、OTP、私钥正文、cookie、token；不要把这些值写进 git、报告、截图或命令历史。
- 对象是客户自己的电脑与客户自己的服务器；不要连接仓库作者的服务器、状态目录或账号。

## 1. 需要什么

| 项目                                      | 谁提供                                   | 默认 / 获取方式                                                                                                                                                                                                                           |
| ----------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 插件包                                    | Agent 自行获取                           | 优先 GitHub [v0.14.14](https://github.com/cslkkl/dsh-remote-access/releases/tag/v0.14.14) tarball；npm latest 已上线 0.14.14，可用 `dsh plugin --profile web add dsh-remote-station@0.14.14`。不要安装已废弃的 npm 名 `dsh-remote-access` |
| 本机 DSH Web 或官方 Desktop               | 客户已有；Agent 先检查                   | 本仓库是插件，不包含 DSH 本体。Web 需 Node `^24.22.3                                                                                                                                                                                      |     | >=26.13.1`；兼容 DSH `^0.3.0-rc.4 |     | ^0.4.0-rc.1` |
| 本机 DSH profile                          | Agent 检查                               | Web 通常 `web`，官方 Desktop 为 `desktop`；目标 profile 需实际在客户电脑运行                                                                                                                                                              |
| SSH 客户端                                | Agent 检查并尽量自行准备                 | 系统 `ssh` / `ssh-keygen`；Windows 可安装/启用 OpenSSH Client                                                                                                                                                                             |
| 可用 SSH 私钥                             | Agent 先找，缺失再请求客户               | 先查 `~/.ssh/id_ed25519`、`id_ecdsa`、`id_rsa`；仅读取 `.pub` 指纹。需客户同意才生成新密钥，不覆盖已有密钥                                                                                                                                |
| VPS 公网地址或服务器名                    | 从已有配置/环境查；未知则问客户          | 客户自己的 Debian/Ubuntu VPS，Agent 不能凭空猜                                                                                                                                                                                            |
| VPS SSH 用户名与端口                      | Agent 可先试默认再问                     | 默认 `root` / `22`；安装 Caddy 需要 root；只支持公钥免密 SSH                                                                                                                                                                              |
| 公钥已加入服务器的 root `authorized_keys` | Agent 可检查登录是否成功；缺权限时找客户 | 客户在云控制台或服务器添加**公钥**；Agent 只把 `.pub` 内容交给客户，不给私钥正文                                                                                                                                                          |
| 域名与 DNS（可选，安全推荐）              | 必须客户提供并拥有管理权                 | 没有域名用 `http://IP` 明文；需要 HTTPS 时客户提供域名并把 A/AAAA 指向 VPS，放行80/443，确认云厂商/备案/证书签发可通                                                                                                                      |
| 手机登录用户名                            | 客户偏好；默认 `dsh`                     | 字母数字点下划线短横线1–32位；可改，不是 SSH 用户名                                                                                                                                                                                       |
| 手机登录密码                              | 客户自己保管                             | 建议不传密码，让插件生成16位随机密码；工具只在当次结果返回一次，转交客户密码管理器后不在后续日志复述                                                                                                                                      |
| 本机实际监听端口                          | Agent/插件自检                           | Web 常为3080；官方 Desktop 随机回环端口由插件读取 `webServer.getOrigin()` 自动处理，不要手填上次的随机值                                                                                                                                  |

### 必须先向客户确认或索取的情况

- 没有可用 SSH 密钥：请客户确认可生成新密钥，并让其把对应 `.pub` 加到 VPS root 的 `authorized_keys`。
- 没有 VPS、SSH 登录不通、非 root：需要客户提供机器或开放权限；Agent 不越权猜密码、不破解云账号。
- 是否使用域名与 HTTPS：客户决定；没有域名要明确告知公网 HTTP 的凭据与内容明文风险。
- 是否允许安装插件、首次安装 Caddy、重启 DSH；若 Agent 正运行在被重启的 DSH 内，先告知会中断当前会话并让客户选择时机。
- 手机登录用户名/密码偏好：默认自动生成随机密码即可；客户提供的密码不在回复里回显。

## 2. 客户侧的安装步骤

### DSH Web

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.14.14/dsh-remote-station-0.14.14.tgz
```

若官方 npm 已查到目标新版本，也可固定安装：

```bash
dsh plugin --profile web add dsh-remote-station@版本
```

安装后重启 Web 宿主。新增包首次进入 profile 可能热加载，但 Host 代码、启动页注入与工具清单要重启才稳定。

### 官方 DSH Desktop

先启动一次应用初始化 `desktop` profile并完全退出；用随附 CLI（`<DESKTOP>` 为安装目录）：

```powershell
& "<DESKTOP>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.14.14/dsh-remote-station-0.14.14.tgz
```

重开 Desktop。侧栏应出现「远程访问」。新版本若要启用手机审计日志，可在面板点「部署登录检测」；新开通会自动部署。

## 3. Agent 先自行检查

```bash
node --version
dsh --version
ssh -V
```

- 找到客户实际使用的 DSH profile 与 `$DSH_HOME`；不要把自己测试用的临时 home 当客户环境。
- 只列 `.pub` 公钥并算指纹，例如 `ssh-keygen -lf ~/.ssh/id_ed25519.pub`；找不到客户端/密钥时按第1节补。
- 如已有 `$DSH_HOME/dsh-remote-access/remote-access.json`，只判断配置存在与脱敏字段，不输出哈希、gateSecret、cookie；不要把该文件贴到对话。
- 不要把完整 `dsh --dump-config` 原始输出发到公开地方；可能包含客户其它设置/凭据。
- 若当前 Agent 的 DSH 会话里已出现 `remote_access_status/setup/stop/rotate` 工具，优先用它们；没有就使用客户的 DSH 面板，必要时由客户本人操作。

## 4. 标准开通流程

### 路线 A：Agent 可调用 DSH 工具

1. 调用 `remote_access_status` 看是否已配置、隧道是否运行。
2. 未配置时调用 `remote_access_setup`：

```json
{
  "vpsHost": "客户的VPS公网IP或主机名",
  "sshUser": "root",
  "sshPort": 22,
  "sshKeyPath": "客户本机私钥路径",
  "domain": "可选；填了就要求DNS与Caddy签发成功",
  "passwordUser": "dsh"
}
```

- 省略 `domain` 用 HTTP；省略 `password` 自动生成16位随机密码；也可由客户提供至少8位强密码，但不要在工具结果摘要再次打印。
- 只支持 SSH 公钥免密。若返回 TCP、auth、nonRoot 或缺少 ssh 客户端，按第7节处理，不要靠反复重试绕过权限。
- 成功看 `ok=true`、`entryUrl`、`loginUser`；若 `generatedPassword` 非空，只向客户本人转交一次并提醒存密码管理器，后续报告不再复述。
- 失败看 `error` 与 `steps`，不把其中的服务器私密内容公开；Caddy 部署失败脚本会回滚旧配置并恢复服务。

3. 验证：

- `remote_access_status` 应显示隧道运行、服务器回环端口监听。
- 无凭据访问入口得到401是**正常门禁响应**，说明 Caddy 在线；带正确用户名密码登录后应进入 DSH。
- 客户手机首次加载可能慢：HTML/小肥鱼先到，DSH 插件合并包可能数MB到十余MB；保持页面，应用真实按钮/输入框稳定渲染后加载层自动消失。
- 打开面板「已登录设备审计」，首次成功登录会显示新设备待确认；客户确认自己设备后标可信。
- 检查实际使用 HTTP 还是 HTTPS；交付报告写明。

### 路线 B：没有工具入口，用客户面板

打开客户本机 DSH 左侧「远程访问」，在「连接自己的服务器」填服务器、SSH、可选域名、手机用户名/密码，点「开通手机访问」。结果卡只显示一次明文密码；让客户本人保存。随后在同一面板验证当前连接与审计。

不要手写或篡改 `remote-access.json`、`gateSecret`、密码哈希和 Caddy cookie；这些值由插件维护。

## 5. 交付时必须报告

- 安装的包名、版本、目标 profile；是否已重启并实际看到插件。
- 手机入口 URL（在客户私聊里给出）；登录用户名；密码是否由客户自设或已一次性安全转交，报告正文不再写明文密码。
- HTTP 还是 HTTPS；若 HTTP，写明明文风险与补 HTTPS 所需客户动作。
- 隧道状态、Caddy/审计状态、是否新开通自动信任入口；自启动默认开启、自动重启默认关闭。
- 后续怎么停：面板「断开隧道」或 `remote_access_stop`；怎么换密：面板或 `remote_access_rotate`（至少8位新密码，可同时改用户名）。
- 现场无法验证的事项、错误与下一步；不要把推测写成已完成。

## 6. 升级、换密与停止

- 升级：安装新版本 tarball 或 `npm` 固定新版本，重启 DSH；原有 `$DSH_HOME/dsh-remote-access` 配置、可信名单和工具名兼容保留。
- 升级后加载页/审计不出现：确认重启的是实际提供手机的 Host；旧 Caddy 片段在面板点「部署登录检测」平滑更新。
- 换密：`remote_access_rotate({password:"新强密码"})`，旧密码、门禁 cookie、DSH cookie 与已登录会话全部失效，手机需重新登录。不要把旧密码或新密码写进报告与命令历史。
- 停止：`remote_access_stop({})` 立即断开隧道，手机马上不可达；Caddy 保持运行但无后端。重启 DSH 后默认 `autoStart=true` 会再次自动连；要长期停用，在面板关闭「随 DSH 启动自动连接」。
- 手机打不开但电脑很卡：关闭手机标签页并停隧道，避免反复重试；测速会占本机上行。

## 7. 常见失败与处理

| 现象                  | 判断与处理                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 找不到 `ssh`          | 安装/启用 OpenSSH Client；缺客户端时插件会报错但不拖垮 DSH                                                                                     |
| 未找到密钥            | 先找其它存在的私钥路径；需要新密钥时征得客户同意后 `ssh-keygen -t ed25519`，把 `.pub` 交给客户放进 root `authorized_keys`                      |
| SSH TCP 不可达        | 核对地址、端口、VPS 防火墙/安全组22、SSH 服务；不要自动扫描无关网段                                                                            |
| 免密认证失败/nonRoot  | root 公钥登录未配好；修正 `.ssh` 与 authorized_keys 权限，或让客户提供正确 root 密钥/账号。不要向客户索要密码明文来绕过 key-only               |
| 域名 HTTPS 失败       | A/AAAA 记录未指向 VPS、80/443 未放行、CA 无法验证、域名在云厂商/地区受限；回滚由脚本负责。向客户取正确 DNS 管理权或明确选择 HTTP，不虚报已加密 |
| 开通报 Caddy 重载失败 | 保留工具返回的脱敏错误；脚本校验失败会回滚并恢复旧服务。查 SSH 到 VPS 的 `systemctl status caddy`/日志，不要全局覆盖其它站点                   |
| 入口连接失败/502      | 先查 DSH 是否在跑、本机实际端口、隧道是否重连；Desktop 随机端口由插件自检。`remote_access_status` 复查，必要时停后重开通                       |
| 打开入口401           | 无凭据请求就该401；确认客户用插件生成的手机用户名/密码，不是 npm/GitHub/VPS SSH 密码。错多次后停一会儿再试                                     |
| 手机白屏只有地址栏    | 确认版本支持启动页且重启 DSH；加载层要等真实控件渲染稳定360ms才撤。关闭旧标签重开，首次大包慢时等加载层慢网提示                                |
| 面板旧版没有审计      | 重启 DSH并点「部署登录检测」；Caddy 校验/重载失败按面板错误处理，不手改数据库                                                                  |
| 新设备提示/401很多    | 新设备是客户手机就标可信；401 是公网扫描常见噪声且已由密码门禁拦截，界面默认折叠。强随机密码+HTTPS；怀疑已登录陌生设备才立即换密全部下线       |

## 8. 安全边界，交付时要讲清

- 密码门禁＋HTTPS 是主防线。没有域名时 `http://IP` 的 Basic Auth 凭据、cookie 与内容在公网明文，敏感环境必须配 HTTPS。
- 插件默认生成16位随机密码；不要改成短密码或在别处复用。401 只记录，不自动限速/封禁；没有短信或第二因素。
- `trusted`/可信设备只是本机告警分类，不是准入令牌，没有单设备踢下线。强制全部下线用换密轮换全部会话。
- SSH 私钥只留客户本机；状态文件的哈希与会话 cookie、`devices.json` 审计 IP/UA、`.credentials.yaml` 都属敏感数据。Agent 只报告脱敏结果。
- 手机预览及加载页小肥鱼是界面素材；小肥鱼参考来源与 CC BY-NC-SA 4.0 条款见 [assets/ATTRIBUTION.md](../assets/ATTRIBUTION.md)。代码 MIT 不覆盖该美术；商业发行前由客户评估授权或替换素材。
- 守护只处理 DSH 退出后重启；不是系统服务，电脑关机/睡眠/DSH退出时手机不可用，开机需先启动一次 DSH。官方 Desktop 仅 Windows 验证；模拟真机是外观壳+本机真实 DSH iframe，不是远程手机投屏。

## 9. 可直接递给客户 Agent 的启动提示

```text
请先阅读本仓库 docs/AGENT-SETUP.md，按手册完成我自己的 DSH→我自己的 VPS→我自己的手机访问。
先自行检查本机 DSH/profile、Node、OpenSSH、已有私钥/配置与工具；不要读取或回显任何密钥、密码、cookie 或 token。
缺失且必须由我提供的信息一次列清：VPS 地址、SSH 用户/端口/私钥路径或是否允许新建密钥、是否有域名/DNS、是否接受暂无HTTPS。
默认让我使用自动生成的强密码；如果当前 Agent 被重启会中断，请先告诉我时机。完成后按“交付时必须报告”逐项给我结果和未验证项。
```
