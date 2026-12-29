window.__ModuleLoader__.load({
  id: 'dsh-remote-station',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const h = React.createElement

    const NS = 'dsh-remote-access'
    const API_BASE = 'dsh-remote-access/'
    const KEY = 'dsh-remote-access'
    const EMPTY_FORM = {
      vpsHost: '',
      sshUser: 'root',
      sshPort: '22',
      sshKeyPath: '',
      domain: '',
      passwordUser: 'dsh',
      password: '',
    }

    const ZH = {
      entry: '远程访问',
      kicker: 'DSH 专属面板',
      title: '远程访问',
      subtitle: '把这台电脑上的 DSH 带到手机浏览器。填好服务器信息，剩下的交给面板。',
      refresh: '刷新状态',
      loading: '正在读取状态',
      loadErrorTitle: '面板暂时读不到状态',
      loadErrorHint: '请确认 DSH 正在运行，然后重试。',
      retry: '重试',
      'status.connected': '手机入口已连接',
      'status.reconnecting': '隧道重连中',
      'status.stopped': '隧道已停止',
      'status.autostartOff': '自启动已关闭',
      'status.idle': '尚未开通',
      'guide.title': '三步用起来',
      'guide.step1.title': '准备服务器',
      'guide.step1.desc': 'Debian / Ubuntu；root 公钥免密 SSH；安全组放行 22，以及 80 / 443。',
      'guide.step2.title': '填写并开通',
      'guide.step2.desc': '填入服务器地址与登录方式，点一次「开通手机访问」。',
      'guide.step3.title': '手机打开',
      'guide.step3.desc': '用面板显示的入口、用户名和密码登录，即可继续使用 DSH。',
      'form.title': '连接自己的服务器',
      'form.configuredTag': '已有配置 · 修改后可重新开通',
      'form.vpsLabel': '服务器地址',
      'form.vpsPlaceholder': 'VPS 公网 IP 或主机名',
      'form.vpsHint': '这台 DSH 会主动连接过去',
      'form.sshUserLabel': 'SSH 用户',
      'form.sshPortLabel': 'SSH 端口',
      'form.keyLabel': 'SSH 私钥路径',
      'form.keyPlaceholder': '留空使用默认密钥 ~/.ssh/id_ed25519',
      'form.keyHint': '私钥只在本机使用，不会上传',
      'form.domainLabel': '访问域名（可选）',
      'form.domainPlaceholder': '例如 dsh.example.com',
      'form.domainHint': '填了自动用 HTTPS；留空用 IP + HTTP',
      'form.userLabel': '手机登录用户名',
      'form.passwordLabel': '手机登录密码',
      'form.passwordPlaceholderNew': '留空自动生成 16 位随机密码',
      'form.passwordPlaceholderExisting': '留空继续使用已有密码',
      'form.passwordHint': '至少 8 位；明文不会保存',
      'form.showPassword': '显示密码',
      'form.hidePassword': '隐藏密码',
      'form.submit': '开通手机访问',
      'form.resubmit': '更新并重新开通',
      'form.busy': '正在配置…',
      'form.securityNote': '只在面板打开期间提交到本机；密码经 SSH stdin 交给服务器 Caddy 生成哈希。',
      'detect.title': '自动检测配置',
      'detect.rerun': '重新检测',
      'detect.compactChecking': '正在检查本机与服务器…',
      'detect.localReady': '本机环境已就绪，SSH 与密钥会自动填入',
      'onboard.requirements': '准备 Debian / Ubuntu VPS、root 免密 SSH，并放行 22 与 80 端口',
      'edit.open': '修改服务器配置',
      'edit.close': '收起服务器配置',
      'advanced.runtime': '自动运行与守护',
      'advanced.details': '技术详情',
      'detect.checking': '检测中…',
      'detect.ssh': '本机 SSH',
      'detect.sshReady': 'OpenSSH 已就绪',
      'detect.sshMissing': '未找到 ssh 客户端',
      'detect.sshMissingHint': '先安装 OpenSSH 客户端，再重新检测',
      'detect.key': '本机密钥',
      'detect.keyFound': '已找到本机密钥',
      'detect.keyMissing': '未找到常用密钥',
      'detect.keyMissingHint': '先生成 SSH 密钥并加入服务器 root 的 authorized_keys',
      'detect.keyCustomMissing': '填写的私钥路径不存在',
      'detect.login': 'SSH 免密登录',
      'detect.loginPending': '填写服务器地址后自动检测',
      'detect.loginOk': '免密 SSH 通过',
      'detect.nonRoot': '已连接，但用户不是 root',
      'detect.nonRootHint': '安装 Caddy 需要 root 权限，请在服务器开放 root 公钥登录',
      'detect.tcpFail': 'SSH 端口不可达',
      'detect.tcpFailHint': '检查服务器地址、SSH 端口与安全组 22 端口',
      'detect.authFail': '免密认证未通过',
      'detect.authFailHint': '确认这台电脑的 .pub 已加入服务器 root 的 authorized_keys，且私钥路径正确',
      'detect.timeout': 'SSH 检测超时',
      'detect.sshFail': 'SSH 检测失败',
      'detect.os': '服务器系统',
      'detect.osUnknown': '等待 SSH 连接',
      'detect.rootReady': 'root 权限已确认',
      'detect.waiting': '待连接',
      'detect.caddy': '服务器 Caddy',
      'detect.caddyReady': '已安装',
      'detect.caddyMissing': '首次开通时安装',
      'detect.tunnel': '隧道端口',
      'detect.tunnelListening': '正在监听',
      'detect.tunnelIdle': '尚未监听',
      'detect.trust': '计划入口的宿主信任',
      'detect.trustOk': '入口已信任',
      'detect.trustAuto': '开通时自动加入',
      'detect.trustManual': '需手工配置',
      'detect.trustPending': '填写入口后检测',
      'detect.dsh': '本机 DSH',
      'detect.dshReady': '服务已就绪',
      'detect.localPortMismatch': '实际端口与插件 localPort 不一致，隧道会指向错误端口',
      'validate.vps': '先填服务器公网 IP 或主机名',
      'validate.sshUser': '填写 SSH 用户',
      'validate.sshPort': 'SSH 端口需在 1–65535 之间',
      'validate.password': '密码至少 8 位',
      'validate.passwordUser': '用户名只能用字母、数字、点、下划线、短横线，长度 1–32',
      'progress.setup': '正在开通手机访问…',
      'progress.setupHint': '首次会在服务器安装 Caddy，通常需要一两分钟，请保持页面打开。',
      'progress.status': '正在检测隧道与服务器端口…',
      'progress.stop': '正在断开隧道…',
      'progress.rotate': '正在更换密码并重签凭据…',
      'progress.trust': '正在更新宿主信任列表…',
      'progress.autostart': '正在保存自启动设置…',
      'notice.setupGenerated.title': '已开通，请保存自动生成的密码',
      'notice.setupUpdated.title': '手机访问已更新',
      'notice.setupFailed.title': '开通没有完成',
      'notice.rotateOk.title': '密码已更换',
      'notice.rotateFailed.title': '更换密码没有完成',
      'notice.stopStopped.title': '隧道已断开',
      'notice.stopNone.title': '当前没有运行中的隧道',
      'notice.trustOk.title': '手机入口已加入 DSH 信任列表',
      'notice.trustFailed.title': '自动加入信任列表失败',
      'notice.requestFailed.title': '操作没有完成',
      'notice.trustAutoFailed': '开通成功，但需要把入口手动加入 connection.trustedHosts 才能访问。',
      'notice.loadFailed': '读取面板状态失败，请重试。',
      'notice.unknown': '发生未知错误，请重试。',
      'notice.rotateRequired': '请先填写至少 8 位的新密码。',
      'notice.autoStartOn.title': '已开启：随本机 DSH 启动自动连接',
      'notice.autoStartOff.title': '已关闭：下次启动 DSH 不再自动连接',
      'notice.autoStartFailed.title': '更新自启动开关失败',
      'notice.setupPartial.title':
        '服务器已配置，但隧道未就绪。密码已生成，请立即保存；可点「检测连接」或稍候自动重连。',
      'result.entryLabel': '手机入口',
      'result.userLabel': '登录用户名',
      'result.passwordLabel': '自动生成的登录密码',
      'result.passwordOnce': '只显示这一次，请立即保存到密码管理器。',
      'result.copy': '复制',
      'result.copied': '已复制',
      'result.close': '关闭提示',
      'result.open': '打开入口',
      'result.autoTrusted': '已自动加入 DSH 信任列表，手机可以直接访问。',
      'result.manualTrust': '还需把手机入口加入宿主 connection.trustedHosts。',
      'result.rotateDone': '新密码已生效，旧密码与旧登录设备已失效。',
      'current.title': '当前连接',
      'current.notConfigured': '还没有配置。填好上面的服务器信息，点一次「开通手机访问」。',
      'current.tunnel': '隧道进程',
      'current.tunnelAlive': '运行中',
      'current.tunnelDown': '未运行',
      'current.tunnelStopped': '已手动停止',
      'current.tunnelPaused': '自启动已关闭',
      'current.port': '服务器回环端口',
      'current.portListening': '正在监听',
      'current.portAbsent': '未检测到',
      'current.portUnknown': '待检测',
      'current.portChecking': '检测中',
      'current.trust': '宿主信任入口',
      'current.trusted': '已信任',
      'current.untrusted': '待加入',
      'current.trustUnknown': '需手动配置',
      'current.entry': '手机入口',
      'current.entryLegacy': '旧版密钥入口不在面板显示；请用 agent 工具重新开通密码模式。',
      'current.user': '登录用户名',
      'current.transport': '访问方式',
      'current.transportHttps': 'HTTPS · 已加密',
      'current.transportHttp': 'HTTP · 仅可信网络',
      'current.httpWarning':
        '当前使用 HTTP 明文传输，只适合可信网络。长期公网使用请点下方「修改服务器配置」，填写域名启用 HTTPS。',
      'current.lastSetup': '最近开通',
      'current.lastRotate': '最近换密',
      'current.never': '暂无记录',
      'current.notes': '检测备注',
      'autostart.label': '随 DSH 启动自动连接',
      'autostart.descOn': '已开启：下次打开本机 DSH 会自动拉起隧道',
      'autostart.descOff': '已关闭：下次打开 DSH 不会自动连接；当前隧道保持不变，可手动断开',
      'autostart.aria': '切换是否随 DSH 启动自动连接',
      'autorestart.label': 'DSH 退出后自动重启',
      'autorestart.descOn': '守护进程正在监视本次 DSH；意外退出后会在后台重新拉起 dsh web',
      'autorestart.descOff': '已关闭：DSH 退出后保持关闭，不会自动重启',
      'autorestart.inactive': '自动重启已开启，但守护进程当前未运行；可关闭后再打开开关重试',
      'autorestart.aria': '切换 DSH 意外退出后是否自动重启',
      'autorestart.restarts': '已自动重启 {n} 次',
      'autorestart.lastExit': '最近退出码 {code}',
      'notice.autoRestartOn.title': '已开启：DSH 意外退出后会自动重启',
      'notice.autoRestartOff.title': '已关闭：DSH 退出后不再自动重启',
      'notice.autoRestartFailed.title': '开启自动重启失败',
      'progress.autorestart': '正在配置 DSH 守护进程…',
      'audit.title': '已登录设备审计',
      'audit.subtitle':
        '手机入口成功登录的设备。同一 IP 同浏览器/系统合并；累计请求包含页面、资源与 API，不是登录次数。',
      'audit.refresh': '检测登录设备',
      'audit.refreshing': '正在读取服务器登录日志…',
      'audit.ready': '登录审计已启用',
      'audit.notReady': '登录审计未就绪',
      'audit.empty': '还没有检测到通过手机入口登录的设备。',
      'audit.deviceCount': '共 {n} 台',
      'audit.onlineCount': '{n} 台在线',
      'audit.unknownCount': '{n} 台新设备待确认',
      'audit.newBadge': '新设备',
      'audit.trustedBadge': '可信设备',
      'audit.online': '在线',
      'audit.offline': '离线',
      'audit.trust': '标为可信',
      'audit.untrust': '取消可信',
      'audit.lastSeen': '最近活动',
      'audit.firstSeen': '首次发现',
      'audit.requests': '累计请求',
      'audit.ip': '来源 IP',
      'audit.unknownWarning': '发现 {n} 台未确认设备。若其中有你不认识的设备，请立即更换密码并下线全部设备。',
      'audit.unknownInline': '{n} 台新设备待确认；若不是你本人，请更换密码并下线全部设备。',
      'audit.note':
        '可信标记只保存在本机，用于区分新设备提醒。「累计请求」统计页面、插件资源、API 等所有成功请求，不是登录次数；要立即踢掉全部已登录设备，请更换密码并轮换会话凭据。',
      'audit.deployHint':
        '服务器还没有登录审计日志。部署只更新 Caddy 片段并平滑重载，不更换密码，也不会断开现有登录。',
      'audit.deploy': '部署登录检测',
      'audit.deploying': '正在部署登录检测…',
      'audit.deployed': '登录检测已部署，Caddy 已平滑重载。',
      'audit.deployFailed': '部署登录检测失败',
      'audit.loadFailed': '读取登录设备失败',
      'audit.newDeviceNotice': '发现新的未确认设备：{label} · {ip}',
      'audit.trustedNotice': '已标为可信设备',
      'audit.untrustedNotice': '已取消该设备的可信标记',
      'audit.revoke': '更换密码并下线全部设备',
      'audit.failedTitle': '失败登录尝试',
      'audit.failBlocked': '{n} 次错误尝试已被密码拦截',
      'audit.failSources': '{n} 个来源',
      'audit.moreFailures': '其余 {n} 个来源保留在自动清理记录中',
      'audit.about': '名单与统计说明',
      'audit.failedSummary': '{n} 次失败尝试',
      'audit.suspiciousSummary': '{n} 个来源高频失败',
      'audit.burst': '高频失败',
      'audit.failedAttempts': '{n} 次尝试',
      'audit.failuresNote':
        '公网扫描器常会尝试猜密码，Caddy 已返回 401 拒绝；这里只记录，不保存输入的密码，也不自动限速或封禁。',
      'audit.suspiciousWarning':
        '检测到 {n} 个来源各失败至少 {threshold} 次，可能有人在猜密码。请确认密码强度并考虑更换密码。',
      'audit.forget': '忘记记录',
      'audit.forgetActiveHint': '在线设备下次请求日志时会重新出现；忘记只删除本机记录，不会让设备下线。',
      'audit.forgotten': '已从本机审计名单移除记录',
      'audit.forgetFailed': '移除审计记录失败',
      'audit.retention': '自动清理：设备记录保留 90 天、最多 200 台；失败来源保留 7 天、最多 100 个。',
      'audit.failuresEmpty': '尚未观察到 401 失败登录尝试。',
      'progress.auditTrust': '正在保存设备可信标记…',
      'progress.auditDeploy': '正在部署登录检测…',
      'action.check': '检测连接',
      'action.checking': '检测中…',
      'action.stop': '断开隧道',
      'action.stopping': '断开中…',
      'action.stopConfirm': '断开后手机将立即失去访问，之后可重新开通恢复。',
      'action.rotate': '更换密码',
      'action.hideRotate': '收起',
      'action.trust': '加入信任列表',
      'action.open': '打开入口',
      'rotate.title': '更换登录密码',
      'rotate.desc': '必须设置与旧密码不同的新密码。提交后旧密码、旧 cookie 与已登录设备全部失效。',
      'rotate.newPassword': '新密码（至少 8 位）',
      'rotate.newPasswordPlaceholder': '输入新的手机登录密码',
      'rotate.userLabel': '新用户名（可选）',
      'rotate.userPlaceholder': '留空保持当前用户名',
      'rotate.submit': '更换密码并下线旧设备',
      'rotate.submitting': '正在更换…',
      'rotate.cancel': '取消',
      'phone.title': '模拟真机',
      'phone.live': '真实页面 · 可交互',
      'phone.caption': '连接后显示本机真实 DSH；未开通时登录表单为模拟预览。点地址栏查看连接详情。',
      'phone.liveActualTitle': '本机真实 DSH 页面',
      'phone.liveLoading': '正在加载真实 DSH 页面…',
      'phone.loginTitle': '需要登录',
      'phone.loginSubtitle': '此入口受密码保护',
      'phone.username': '用户名',
      'phone.password': '密码',
      'phone.autoPassword': '自动生成',
      'phone.waiting': '等待开通',
      'phone.httpNote': 'HTTP 明文 · 仅建议可信网络',
      'phone.httpsNote': 'HTTPS · 证书由 Caddy 管理',
      'phone.busyTitle': '正在建立安全通道',
      'phone.busyDesc': '安装 Caddy、写入门禁、建立反向隧道',
      'phone.busyStep1': '安装或检查 Caddy',
      'phone.busyStep2': '生成密码哈希与会话',
      'phone.busyStep3': '启动反向 SSH 隧道',
      'phone.offlineTitle': '手机入口暂时离线',
      'phone.offlineDesc': '在电脑上启动 dsh web，隧道会自动重连。',
      'phone.pendingUpdate': '配置有修改，开通后生效',
      'phone.connectedPill': '已通过你的服务器连接',
      'phone.headline': '在手机上，继续用 DSH。',
      'phone.subhead': '会话、工作区和工具都在你的电脑上运行。',
      'phone.suggestion1': '继续会话',
      'phone.suggestion2': '新建对话',
      'phone.composer': '给 DSH 发消息…',
      'phone.authAria': '手机登录预览',
      'phone.connectedAria': '手机上的 DSH 已连接',
      'phone.offlineAria': '手机入口离线',
      'phone.busyAria': '正在开通手机访问',
      'phone.simulated': '交互演示',
      'phone.enableAndLogin': '开通并登录',
      'phone.applyUpdate': '更新并登录',
      'phone.fillServerFirst': '填写服务器后开通',
      'phone.usernameAria': '虚拟手机用户名',
      'phone.passwordAria': '虚拟手机密码',
      'phone.sendAria': '发送演示消息',
      'phone.connectionDetails': '连接详情',
      'phone.close': '关闭',
      'phone.back': '返回',
      'phone.newTitle': '新对话',
      'phone.sampleTitle': '示例会话',
      'phone.sampleUser': '帮我看看这台电脑上的 DSH。',
      'phone.sampleReply': '这是虚拟手机的示例会话。继续输入，可以体验交互演示。',
      'phone.demoReply':
        '交互演示：这条消息只显示在虚拟手机里，没有发送到真实 DSH。点「连接详情 → 打开真实入口」可进入真实会话。',
      'phone.demoNotice': '交互演示 · 消息不会离开这个面板',
      'phone.newEmptyTitle': '有什么可以帮你？',
      'phone.newEmptyDesc': '输入一句话，点击发送体验交互。',
      'phone.composerAria': '虚拟手机消息输入框',
      'phone.openReal': '打开真实入口',
      'phone.reconnect': '重新检测连接',
      'phone.sheetEntry': '手机入口',
      'phone.sheetUser': '登录用户',
      'phone.sheetTransport': '访问方式',
      'phone.sheetDemoNote': '连接后屏幕加载本机真实 DSH；在其中的操作会影响本机会话。',
    }

    const EN = {
      entry: 'Remote Access',
      kicker: 'DSH CONTROL PANEL',
      title: 'Remote Access',
      subtitle:
        'Bring the DSH running on this computer to your phone. Enter your server once; the panel handles the rest.',
      refresh: 'Refresh',
      loading: 'Loading status',
      loadErrorTitle: 'Panel status is unavailable',
      loadErrorHint: 'Make sure DSH is running, then try again.',
      retry: 'Retry',
      'status.connected': 'Phone entry connected',
      'status.reconnecting': 'Tunnel reconnecting',
      'status.stopped': 'Tunnel stopped',
      'status.autostartOff': 'Autostart off',
      'status.idle': 'Not enabled yet',
      'guide.title': 'Three steps',
      'guide.step1.title': 'Prepare a server',
      'guide.step1.desc': 'Debian or Ubuntu; root key-only SSH; open ports 22, 80 and 443.',
      'guide.step2.title': 'Fill in and enable',
      'guide.step2.desc': 'Enter the VPS and login details, then click Enable phone access once.',
      'guide.step3.title': 'Open on your phone',
      'guide.step3.desc': 'Sign in with the URL and credentials shown here and continue using DSH.',
      'form.title': 'Connect your own server',
      'form.configuredTag': 'Configured · edit and reapply',
      'form.vpsLabel': 'Server address',
      'form.vpsPlaceholder': 'VPS public IP or hostname',
      'form.vpsHint': 'This DSH connects outbound to it',
      'form.sshUserLabel': 'SSH user',
      'form.sshPortLabel': 'SSH port',
      'form.keyLabel': 'SSH private key path',
      'form.keyPlaceholder': 'Leave empty for ~/.ssh/id_ed25519',
      'form.keyHint': 'Used only on this machine; never uploaded',
      'form.domainLabel': 'Domain (optional)',
      'form.domainPlaceholder': 'e.g. dsh.example.com',
      'form.domainHint': 'Adds HTTPS automatically; empty uses IP + HTTP',
      'form.userLabel': 'Phone username',
      'form.passwordLabel': 'Phone password',
      'form.passwordPlaceholderNew': 'Leave empty to generate a 16-character password',
      'form.passwordPlaceholderExisting': 'Leave empty to keep the current password',
      'form.passwordHint': 'At least 8 characters; never stored in plaintext',
      'form.showPassword': 'Show password',
      'form.hidePassword': 'Hide password',
      'form.submit': 'Enable phone access',
      'form.resubmit': 'Update and reapply',
      'form.busy': 'Configuring…',
      'form.securityNote':
        'Submitted locally only while this panel is open. The password goes through SSH stdin to Caddy to generate its hash.',
      'detect.title': 'Auto-detect configuration',
      'detect.rerun': 'Check again',
      'detect.compactChecking': 'Checking this computer and server…',
      'detect.localReady': 'This computer is ready; SSH and key details are filled automatically',
      'onboard.requirements': 'Prepare a Debian / Ubuntu VPS with root key-only SSH and ports 22 and 80 open',
      'edit.open': 'Edit server configuration',
      'edit.close': 'Hide server configuration',
      'advanced.runtime': 'Autostart & watchdog',
      'advanced.details': 'Technical details',
      'detect.checking': 'Checking…',
      'detect.ssh': 'Local SSH',
      'detect.sshReady': 'OpenSSH is ready',
      'detect.sshMissing': 'ssh client not found',
      'detect.sshMissingHint': 'Install the OpenSSH client, then check again',
      'detect.key': 'Local key',
      'detect.keyFound': 'Local key found',
      'detect.keyMissing': 'No common key found',
      'detect.keyMissingHint': 'Generate an SSH key and add it to root authorized_keys first',
      'detect.keyCustomMissing': 'The entered private key path does not exist',
      'detect.login': 'Key-only SSH',
      'detect.loginPending': 'Enter a server to check automatically',
      'detect.loginOk': 'Passwordless SSH passed',
      'detect.nonRoot': 'Connected, but the user is not root',
      'detect.nonRootHint': 'Installing Caddy requires root; enable root key login on the server',
      'detect.tcpFail': 'SSH port is unreachable',
      'detect.tcpFailHint': 'Check the server address, SSH port and port 22 in the firewall',
      'detect.authFail': 'Key authentication failed',
      'detect.authFailHint':
        'Make sure this computer’s .pub is in root authorized_keys and the key path is correct',
      'detect.timeout': 'SSH check timed out',
      'detect.sshFail': 'SSH check failed',
      'detect.os': 'Server OS',
      'detect.osUnknown': 'Waiting for SSH',
      'detect.rootReady': 'root access confirmed',
      'detect.waiting': 'Waiting',
      'detect.caddy': 'Server Caddy',
      'detect.caddyReady': 'Installed',
      'detect.caddyMissing': 'Install on first setup',
      'detect.tunnel': 'Tunnel port',
      'detect.tunnelListening': 'Listening',
      'detect.tunnelIdle': 'Not listening yet',
      'detect.trust': 'Planned host trust',
      'detect.trustOk': 'Entry is trusted',
      'detect.trustAuto': 'Added automatically on setup',
      'detect.trustManual': 'Configure manually',
      'detect.trustPending': 'Enter an endpoint to check',
      'detect.dsh': 'Local DSH',
      'detect.dshReady': 'Service ready',
      'detect.localPortMismatch':
        'Actual port differs from plugin localPort; the tunnel would target the wrong port',
      'validate.vps': 'Enter the server public IP or hostname first',
      'validate.sshUser': 'Enter an SSH user',
      'validate.sshPort': 'SSH port must be between 1 and 65535',
      'validate.password': 'Password must be at least 8 characters',
      'validate.passwordUser': 'Username allows letters, digits, dot, underscore and hyphen, 1–32 characters',
      'progress.setup': 'Enabling phone access…',
      'progress.setupHint':
        'The first run installs Caddy on your server and may take a minute. Keep this page open.',
      'progress.status': 'Checking the tunnel and server port…',
      'progress.stop': 'Stopping the tunnel…',
      'progress.rotate': 'Rotating password and credentials…',
      'progress.trust': 'Updating DSH trusted hosts…',
      'progress.autostart': 'Saving autostart preference…',
      'notice.setupGenerated.title': 'Phone access is ready — save the generated password',
      'notice.setupUpdated.title': 'Phone access updated',
      'notice.setupFailed.title': 'Setup did not finish',
      'notice.rotateOk.title': 'Password changed',
      'notice.rotateFailed.title': 'Password change did not finish',
      'notice.stopStopped.title': 'Tunnel stopped',
      'notice.stopNone.title': 'No running tunnel to stop',
      'notice.trustOk.title': 'Phone entry added to DSH trusted hosts',
      'notice.trustFailed.title': 'Could not update trusted hosts',
      'notice.requestFailed.title': 'Request failed',
      'notice.trustAutoFailed':
        'Setup succeeded, but the entry must be added to connection.trustedHosts manually before it can be used.',
      'notice.loadFailed': 'Could not read panel state. Try again.',
      'notice.unknown': 'Something went wrong. Try again.',
      'notice.rotateRequired': 'Enter a new password of at least 8 characters first.',
      'notice.autoStartOn.title': 'Autostart enabled for the next DSH launch',
      'notice.autoStartOff.title': 'Autostart disabled for the next DSH launch',
      'notice.autoStartFailed.title': 'Could not update autostart',
      'notice.setupPartial.title':
        'Server configured but the tunnel is not ready yet. Save this password now; use Check connection or wait for auto-reconnect.',
      'result.entryLabel': 'Phone URL',
      'result.userLabel': 'Username',
      'result.passwordLabel': 'Generated password',
      'result.passwordOnce': 'Shown once. Save it to your password manager now.',
      'result.copy': 'Copy',
      'result.copied': 'Copied',
      'result.close': 'Dismiss',
      'result.open': 'Open URL',
      'result.autoTrusted': 'Added to DSH trusted hosts — your phone can connect now.',
      'result.manualTrust': 'Add the phone entry to connection.trustedHosts on the host.',
      'result.rotateDone': 'The new password is active; old credentials and signed-in devices are revoked.',
      'current.title': 'Current connection',
      'current.notConfigured':
        'Not configured yet. Fill in the server details above and click Enable phone access once.',
      'current.tunnel': 'Tunnel process',
      'current.tunnelAlive': 'Running',
      'current.tunnelDown': 'Not running',
      'current.tunnelStopped': 'Stopped manually',
      'current.tunnelPaused': 'Autostart off',
      'current.port': 'Server loopback port',
      'current.portListening': 'Listening',
      'current.portAbsent': 'Not detected',
      'current.portUnknown': 'Not checked',
      'current.portChecking': 'Checking',
      'current.trust': 'Host trust',
      'current.trusted': 'Trusted',
      'current.untrusted': 'Not added',
      'current.trustUnknown': 'Configure manually',
      'current.entry': 'Phone URL',
      'current.entryLegacy':
        'The legacy key URL is hidden here. Re-run setup in password mode with the agent tool.',
      'current.user': 'Login user',
      'current.transport': 'Transport',
      'current.transportHttps': 'HTTPS · encrypted',
      'current.transportHttp': 'HTTP · trusted networks only',
      'current.httpWarning':
        'This entry uses plain HTTP and suits trusted networks only. For long-term internet use, edit the server configuration below and add a domain to enable HTTPS.',
      'current.lastSetup': 'Last enabled',
      'current.lastRotate': 'Last rotated',
      'current.never': 'None yet',
      'current.notes': 'Check notes',
      'autostart.label': 'Auto-connect when DSH starts',
      'autostart.descOn': 'On: the next DSH launch brings the tunnel up automatically',
      'autostart.descOff':
        'Off: the next DSH launch stays disconnected; the current tunnel is unchanged and can be stopped manually',
      'autostart.aria': 'Toggle auto-connect on DSH start',
      'autorestart.label': 'Restart DSH after it exits',
      'autorestart.descOn':
        'A watchdog is monitoring this DSH; after an unexpected exit it relaunches dsh web in the background',
      'autorestart.descOff': 'Off: when DSH exits it stays closed and is not restarted automatically',
      'autorestart.inactive':
        'Autostart is on, but the watchdog is not running; turn the switch off and on to retry',
      'autorestart.aria': 'Toggle automatic restart after an unexpected DSH exit',
      'autorestart.restarts': 'Automatically restarted {n} times',
      'autorestart.lastExit': 'Last exit code {code}',
      'notice.autoRestartOn.title': 'Enabled: DSH restarts automatically after an unexpected exit',
      'notice.autoRestartOff.title': 'Disabled: DSH stays closed after exit',
      'notice.autoRestartFailed.title': 'Could not enable automatic restart',
      'progress.autorestart': 'Configuring the DSH watchdog…',
      'audit.title': 'Signed-in devices',
      'audit.subtitle':
        'Devices signed in through the phone entry. Same-IP browser/OS families merge; total requests includes pages, assets and APIs — not sign-ins.',
      'audit.refresh': 'Scan signed-in devices',
      'audit.refreshing': 'Reading server access logs…',
      'audit.ready': 'Login audit active',
      'audit.notReady': 'Login audit not ready',
      'audit.empty': 'No device has signed in through the phone entry yet.',
      'audit.deviceCount': '{n} devices',
      'audit.onlineCount': '{n} online',
      'audit.unknownCount': '{n} new devices to confirm',
      'audit.newBadge': 'New device',
      'audit.trustedBadge': 'Trusted',
      'audit.online': 'Online',
      'audit.offline': 'Offline',
      'audit.trust': 'Mark as trusted',
      'audit.untrust': 'Remove trust',
      'audit.lastSeen': 'Last active',
      'audit.firstSeen': 'First seen',
      'audit.requests': 'Total requests',
      'audit.ip': 'Source IP',
      'audit.unknownWarning':
        '{n} unconfirmed devices found. If any device is unfamiliar, change the password immediately to sign out every device.',
      'audit.unknownInline':
        '{n} new device(s) to confirm. If they are not yours, change the password and sign out every device.',
      'audit.note':
        'Trusted marks are stored only on this computer for new-device alerts. Total requests counts every successful page, asset and API request, not sign-ins. To force every signed-in device offline, rotate the password and session credential.',
      'audit.deployHint':
        'The server has no login audit log yet. Deploying only updates the Caddy snippet with a graceful reload; it keeps the password and current sign-ins.',
      'audit.deploy': 'Deploy login audit',
      'audit.deploying': 'Deploying login audit…',
      'audit.deployed': 'Login audit deployed and Caddy reloaded gracefully.',
      'audit.deployFailed': 'Could not deploy login audit',
      'audit.loadFailed': 'Could not read signed-in devices',
      'audit.newDeviceNotice': 'New unconfirmed device: {label} · {ip}',
      'audit.trustedNotice': 'Marked as a trusted device',
      'audit.untrustedNotice': 'Trusted mark removed',
      'audit.revoke': 'Change password and sign out every device',
      'audit.failedTitle': 'Failed sign-in attempts',
      'audit.failBlocked': '{n} wrong attempts already blocked by the password',
      'audit.failSources': '{n} sources',
      'audit.moreFailures': '{n} more sources remain in the auto-cleaned record',
      'audit.about': 'About this list and its counts',
      'audit.failedSummary': '{n} failed attempts',
      'audit.suspiciousSummary': '{n} high-frequency sources',
      'audit.burst': 'High-frequency failures',
      'audit.failedAttempts': '{n} attempts',
      'audit.failuresNote':
        'Public scanners often guess passwords; Caddy rejects them with 401. This only records attempts, never entered passwords, without automatic rate limiting or banning.',
      'audit.suspiciousWarning':
        '{n} sources each failed at least {threshold} times; someone may be guessing passwords. Verify password strength and consider rotating it.',
      'audit.forget': 'Forget record',
      'audit.forgetActiveHint':
        'An online device will reappear on its next logged request; forgetting only removes the local record and does not sign the device out.',
      'audit.forgotten': 'Removed the record from this computer’s audit list',
      'audit.forgetFailed': 'Could not remove audit record',
      'audit.retention':
        'Automatic cleanup: device records kept 90 days (max 200); failure sources kept 7 days (max 100).',
      'audit.failuresEmpty': 'No 401 failed sign-in attempts observed yet.',
      'progress.auditTrust': 'Saving device trust…',
      'progress.auditDeploy': 'Deploying login audit…',
      'action.check': 'Check connection',
      'action.checking': 'Checking…',
      'action.stop': 'Stop tunnel',
      'action.stopping': 'Stopping…',
      'action.stopConfirm': 'Phone access ends immediately. Reapply later to restore it.',
      'action.rotate': 'Change password',
      'action.hideRotate': 'Collapse',
      'action.trust': 'Add to trusted hosts',
      'action.open': 'Open URL',
      'rotate.title': 'Change login password',
      'rotate.desc':
        'Choose a new password different from the old one. Old credentials, cookies and signed-in devices are revoked on submit.',
      'rotate.newPassword': 'New password (8+ characters)',
      'rotate.newPasswordPlaceholder': 'Enter a new phone password',
      'rotate.userLabel': 'New username (optional)',
      'rotate.userPlaceholder': 'Leave empty to keep the current username',
      'rotate.submit': 'Change password and sign out devices',
      'rotate.submitting': 'Rotating…',
      'rotate.cancel': 'Cancel',
      'phone.title': 'Device lab',
      'phone.live': 'Real page · Interactive',
      'phone.caption':
        'Connected shows the real local DSH; before setup the sign-in form is a preview. Click the address bar for connection details.',
      'phone.liveActualTitle': 'Real local DSH page',
      'phone.liveLoading': 'Loading the real DSH page…',
      'phone.loginTitle': 'Sign in required',
      'phone.loginSubtitle': 'This entry is protected by a password',
      'phone.username': 'Username',
      'phone.password': 'Password',
      'phone.autoPassword': 'Auto-generated',
      'phone.waiting': 'Not enabled yet',
      'phone.httpNote': 'Plain HTTP · trusted networks only',
      'phone.httpsNote': 'HTTPS · Caddy-managed certificate',
      'phone.busyTitle': 'Building a secure path',
      'phone.busyDesc': 'Installing Caddy, configuring the gate, opening the tunnel',
      'phone.busyStep1': 'Install or check Caddy',
      'phone.busyStep2': 'Hash password and create session',
      'phone.busyStep3': 'Start the reverse SSH tunnel',
      'phone.offlineTitle': 'Phone entry is offline',
      'phone.offlineDesc': 'Start dsh web on this computer; the tunnel reconnects automatically.',
      'phone.pendingUpdate': 'Changes take effect after applying',
      'phone.connectedPill': 'Connected through your server',
      'phone.headline': 'Your DSH, now in your pocket.',
      'phone.subhead': 'Sessions, workspaces and tools keep running on your computer.',
      'phone.suggestion1': 'Continue session',
      'phone.suggestion2': 'New session',
      'phone.composer': 'Message DSH…',
      'phone.authAria': 'phone sign-in preview',
      'phone.connectedAria': 'DSH connected on phone',
      'phone.offlineAria': 'phone entry offline',
      'phone.busyAria': 'enabling phone access',
      'phone.simulated': 'Interactive demo',
      'phone.enableAndLogin': 'Enable and sign in',
      'phone.applyUpdate': 'Update and sign in',
      'phone.fillServerFirst': 'Enter a server first',
      'phone.usernameAria': 'Virtual phone username',
      'phone.passwordAria': 'Virtual phone password',
      'phone.sendAria': 'Send demo message',
      'phone.connectionDetails': 'Connection details',
      'phone.close': 'Close',
      'phone.back': 'Back',
      'phone.newTitle': 'New session',
      'phone.sampleTitle': 'Sample session',
      'phone.sampleUser': 'Help me look at DSH on this computer.',
      'phone.sampleReply':
        'This is the virtual phone sample conversation. Keep typing to try the interactive demo.',
      'phone.demoReply':
        'Interactive demo: this message stays in the virtual phone and is not sent to real DSH. Open Connection details → Open real entry for a real session.',
      'phone.demoNotice': 'Interactive demo · messages never leave this panel',
      'phone.newEmptyTitle': 'What can I help with?',
      'phone.newEmptyDesc': 'Type a message and tap send to try the interaction.',
      'phone.composerAria': 'Virtual phone message input',
      'phone.openReal': 'Open real entry',
      'phone.reconnect': 'Recheck connection',
      'phone.sheetEntry': 'Phone URL',
      'phone.sheetUser': 'Login user',
      'phone.sheetTransport': 'Transport',
      'phone.sheetDemoNote':
        'When connected, this screen loads the real local DSH; actions inside affect the local session.',
    }

    const COPY = { zh: ZH, en: EN }
    // 三款生图真机机壳（透明底 WebP，600px 宽，由本地生图 MCP 生成后裁切）。
    // 内屏区域为空白占位，由下方真实 UI 覆盖；几何按机壳内屏量取，保证 iframe 视口尺寸不变。
    const SHELL_ART = {
      iphone:
        'data:image/webp;base64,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',
      xiaomi:
        'data:image/webp;base64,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',
      mate: 'data:image/webp;base64,UklGRuRGAABXRUJQVlA4WAoAAAAQAAAAVwIA6wQAQUxQSG8WAAABh8egbSRH5xx/1u0LgYjI4bcs2ZNcmy5Tjtnzd9a8jiiNJElZkp9/wq+YVET/Fblt2zCzPRd9BMz2SAK7A0A9UJA0D/VRrh6vXim39RbV6095RtrX9RkPX1rSQawkHapCMwDgKG7bxpHj/dcOytVnREwA60ahtkKFt0KFKqhwBRX6aMx1HvAGbdshSdu2rdtxZFZ39djmaRuXr9u2bdu2bdu2bdunjTl7VMPqqsrj2H90Zha65oqoPa47IiImgJIbSZIkSdWygP7/a2cN01OI3RVZQERMgG9JkixJkmyLST3+/4cnXWguf0DgPRARE0BJkiRJtmIWDfe/MB22yCzmsYRFREwAnllISGHxk8DMsDcFFIKgyiyUi0DO+RomAiTWa8v2Td1tR2+rtNCxePmRfr/3yrmrABEyds2R0Xjw9uvu31Vt6S51ipWtJQvfUb+6erl/ea37W7//LPUCu0ZIuQwDykNHjr3vyeHK5pVAo1ULHxU0js5dWvnnX3rsqZwAAnn+hVgZnWMPPPzeSwrUZgMEQgsfDAMDggCqcObHH3n02csQlOaaokZw7PVveJttJsBqxCLaALHe9Ld/9F9/d4VOTjavFC3bjtc9+Ja3YqZ1C3EzC+r/0R/+6csW4mg+BTPe8t2P379iVQhikZ4T5eD//un3/noYyHNHJtv3bu9+/V5GFiOL91GIrJ76628+J5PNE4Vs3a94/+WOjWIQC3nLqdSg/+PfeFXS/IiWO+/5+cdNSYEFfjYF43N/9azivCituvdT3x1MLPxNplMft5LQPBCjw+//6ZtTED4wxf57HCHMA+NVX3f3MEbcoI26r3sgDDeaqOIDh1HAF+ajb1dsvIMfsCsjnGGkPHScoI0jceNOEfGHIXP0bvKGUdrzFltAeETFavfrlixsDCPftlIF4RQFW5bZkJm+kfGN3S3k2RP9AuEdt5Zo1qywEf7RYMCMS4zwkau7duaZghcwF1GM3m3nuTA7lvmrfsdHUJWf/hezxBM9DCdZjs4ws8ZLVzH85Nnr0Yxwfg1PmfgjpJko+G3kKci9n6AzC5F/vBjMVVjvlfeinJ7S5ifI+Mq09CnHR2FqJZ+G4Szj4O53ZmrF8G0/rXAXdNLn3lmF6agq37lT4S7F1o8p85R4uw8d4DBj9SGvQtNQ3vJxlB6DyBfJpmG86nU5uAxx/9uiKbD0uQR8psVPmYa4/m785m2vymFigW8qzGso7fgoykkpHTqB3xR3nBiECUU+9gByG2F400dTTEbG/ST8ZuDm7cMwkSK9z70ExxHtrd4CTQQe7o7kOFRxJ1kT0Ki7H+E5Aw/vt0lEXvMWRNcRR696FTYB446VoVwHYv8klMJ+hO8MvOsWNB63vjfRe+RX7WeSx3YNg/MA9k0gc5CA/zyJjSNW3ojcR+ArA+Pve6cU3Qd0ywkcQDjQcBiNYezEhcajjH+rDwmvQePEjyE4EOMdxtuxHR+6pZvUSuzCiRbbGXdHdCLLh9EYu+VEuofGCHy4zIMod9+S2Mq4AR9qXE9SC+XNwYmIlR2tYKVwItDdSvul4EaWd6AWYlN0I91trWCrFxHLm2krthRepNp6F6EFbC+dCMYm1EJscyPQJbWALRF5kRJTU+AGMl60wGh7AHMiojNGxo9G0To4kqK0JiWWHUkMtDQKT0KrGB1JAWoiyJGItuZKgrVBeBK1MldirTBHYrSXI8ljmCMxtYrBkWRr9WZRTa2CPAleNbeTfIm1wZEKr7q1EmZJHjNDMmGrqoYk7CfqsDMkRxbSORASs5T2ykgGj5Cs8BkSs5R+giAkFltJjc6QWPhRkrTKqFbdKivIYGREAV11OjMSg82FdMMMSYxSuiqW1EqphkFI9rCQxiil0bfVMLPS0gD2YWTkIwzraNwqVq2mVtwqUa2mVSJMSXrVzJLI6K4kvRoEJanVGGlIFODOmZGoVc0siYxSamFK0qupFddK0ioWtiRjZkgSlNJVxT5KYnSGxEEpjbAlOWpVHiGxUVfNylmVR1VYSMNaGsD+3sjI2m8xddIqqlioSlehKhoS18qHpdTMqDidGRlSVksyksEZkpUCHiGxZHCGZIQtSa9OkCWJ0RmSFX6EZNgMiYNcVR9VoSvLClnZb1UGoygxjWtF0OnMiElMwyxJr26tSEqnRPgMyfFRFRZSs5Racq28MxgZObKQTlBXoSqvJKZWKU1gPiXjVSu1siTJ2hkSyas4WaPidGZE1iKmEbci5FPKDEH+RHbIULYGOxKHt3z4l37dR8WGMyPE0Vt85sd+y2dS1Dw6Amm0xsOEGpbSsiSxnj1GSIAVstj23mIaMNazqj5qooaeCqsxKPX0RFbT0xBwqmowJ5bryIlC3b+rCVrnvjdj4lwZjJh0bKym8UBN9NZVrUl766o96XDfmy2Ju6vq93LS7Xdq6+XzavL8oSZd2OeNljzDYupDV7UmfnqryFv1teKDOXkmK1V154xJR1H73xUezpw8Pqryn3/1rcKFPUZLnMOdsyXzQ/wfK4PRkjo2VlO5v1cTvH2oyf7khZxgl54qV3LCQ09nblATvGlNnFtQu0FNevivb014cDXdvd3VpK+Xnra8VPd7MyflpavkZKZLT8sL1GSmi9bE4fp5Ofl0gZzIW/XhrInzcDVpbz19r9DNnJQwd86acNXV9KGn7Q1q8syaymAUZWO/Up2bOXmv6mtleqmUl0dN7u7fzaJsrKbt7Ydqb5VdXyrE9ayJ0+VRk2eXU29nTXwI6oPWxIee1u1RE3mrfH86GIyWkJyft6iyrJATu5w1UW5XEx6gJl7c92ZLnr8uquxXant71MTPrad6MycYjP290RKHl2pfL1qT+XR5rybIy1Vrom8VHqrqztmS9khqb5UuDEZMVk5W0768VT3cOVvSHkWtg33eaAnJea6mMpjT2RIJp9p01sTMrWTV/E61Bq1JS2piTdYkoxpXVbpCTYQ5lQHR1qXUIPLXGA7VePL7STWExPRn//4Pj4PVhDQVj/0EkWbICKSIrI49RkYuJDL17pwRMQ1preto1YZ93uiIsIaYVrR0OjOS28Q0y63Q+gyJrJWrqlblJ6qwNhoSWWg/UP+kVUZyp3wiSknG6L2SBLGSCJ8ZccxCGm+pOB8GGTmzkM6BkPiwprLHKEpMwyAkvTq1skyr8hM1pRL/XyqSiTtnRmLAHiMjq1ZNWuX76rpVrFa1dmaFkqhdSseAklirrkJICrXqKiVRu5DKovkUMLxqbGdKAkFNlCRlMqHhexmRndxx9AbLDS6jIe399J/7qa8sG/5eRiBz2w2f+mWUNa6kOY24BdXclYQY6ZC0rqcF9eak3ulsidUUVQ3mpFlrYg1dNStd/VAVV1Wiwh6jJaFmcz0N5s7Zks/nYI/REuWlenM6Y/KJd2pfL/YkrmdNnh81qYN9GC3hUtTWy3s54f6hKuQEvPxS7aUib9Wn7+Vkupw1KV4qnx8P/48twTi/t5jKa9Ub1KT1tqpCTephOfneeuq8VehgMFoSd1ZTfaAmzS8nZnX0JKmmp0b9WZM3v2oNWpPmnqjGnbMl//+wOVGTNWl2NbUGgqKarz2p/9AU9vdGS/xqaPj71MQaeprdSsRqyMmQYOv+XUnMAv+IYO57MyMGOv3LJNaf66gGvZe/4ZGQvYkx/MrX3/XDZGpdRhO//b0vJNF4ZgSWu2RreoRksEZbFlILP0IyCekqhCRGKR3hsyRBH0Ji4TMkPwxC0qsjGZwh+YnoIyRWq/5vREkmgMHIiIUf6+hjdIZk1aorBVASC78Xkof9RE3HaEiOVXHnLEpN3SoTZEkw+3ujKF1135tFYY9RlB+pUytmEJKSPUMS4r43M2LyIzW1MuwMSdh/9F0GITmyH6iplV41g5DksB+oJuwxMjJkg3V0a2VYSl0rYRoSS+6Ukn2vJQEpjbCG5NiVlC57LyTH74XELKUHStKrT62U7HsheYxSmiANyapVYpOUTlIqa5cKdl9nUcpKSayQlkbUksQmKXXSKsJnSYweIZmglFpYs7KQDjtDYvYIyZGF1AdCIskgpSPIHiMjK+UlptEvxO57syi/WO2KVUnp1sqwR0hSK0sYjIyYxDTs80LSq8vuQlKyliTE6eyIweaqqllZSM3uQhIGIVFQSqOKfVQlpWuXyhGysh+oVkpF0Tt7jIxYGBZSo1cSq1WOlCRhC6mNWhoEIXls8nv1e1U5q+JCOgkyJGuXihOS0hG2JDKiJBNkSaxWjdEjJBPg/t3MiIV1Ub2spNTMkoTNkHwYhCTsJ+qyR0h6NcySHM+QmD1CcmQhDTtDcvy8qqR0mIZk2X8Ohqawx8jIGrhzZuSo6+gEpfRRqy57hOTosmJIwlIamzxCMgk5Q7I2cSG1Qh4h+UT0DEmELcnxsvIIyRhREjENybCUbhCExGILadgjJApgMDISQaczIwqIqadVssiSLGEfRkaw+zqL8iM17CyJTSzJJKSrZ1VS6lr5qZV1qyit8hH+vJAMe4TEjIU0hMHIyJKN/UB9amWNLEnJUpIcCIlSK/yuJEYupBZ0OjNydCH1wZB8glJq4TMkD4OQyGwhnaDfq4+QLDtDIqOUTlolatUPsyS9GvYIyZGF9GEpDWEwMiKDjYU0Klh3zoxkweZ+oIZpSWLyLcmRhXQcktKNyRkSRZSFNGKEpFddKxv0CEmEKYkPayqDkZGQ7fPWUQfdhSSq2Peq8hPVaZXpFYU8QrI2OUMyCkmphTUkx5SYtTStYkF3zowMiamZJTlqSMIeITmeVYGqpNS1klpZt4oC2GN0pGHdOTPyGLDH6Ij8tn3eOhphDcn31ZlWeRZpSFo1CnHnjIhlElPEYEQkeuQ3d86IWKO8bf9uHbXwIyQlq1V5hGQGpdQKMSXWl9UwDYkZhGRltJDGalgIicNWUqOqMhgZWbI91tFPQs6QjKDTmZE12FxIHdRVLYkRhMSq2O9VBbKykCboDMnvwWGfVxL7jT1GRo7sB6oTYkke+c3pzEjUqk6nRKtOtVwqUUpFilwrX13PkJj9RLVSKZb1bdXsDMkMgpAogP29kZEIOp0ZGectphuXSqJ+ZZ83irKd+7FKVNw5MxKS0mjlSjlbkhwMydFlxaqk1OzMiDUK6SpU5ZOVrj6awv8hIyYxDYOQHD+vKmdGopXJ71X9gRKWUhN3zoyU7FmVn6hbK1MrvRr2CMnR/UA1oyPWKCSk0SO/sceISLOOUipHyIjlUjnfZSRa+c2dMyJnV1UNiRUSUsvCdqRm6Ui0MgmpNQqBjJxZUxmMiEQhG/u1+l5VtCoXFf+PRdl0FbXM/l+qrpVeHbeKeiWtsrVyhKwspCHs7zMy8n113CobpBmJViZd/byqpDTseyE5QlWq6v59Z1F+sZqVsyofQmL2NSTHy8qjKiykYSk1g5DksKpUlT1GRkJ+pIZBSkz+XkiskDMlGELy5VWzsh+oQ9y/78xIr7pWetVKpVgWPjMSrUxCao1SKVHUqpFL5QhNYR9GUTZYRa1RSEijlYlmpFmtEMiIZRWs+94sSkw/0yrPIksyZobk+AhJgs6Q9GoYhOTIMhqFMBgRkVZ+21hIVxULVTlDEvZIiUlKrRBICdaQDHHfmxnB7DGKUlYIiVlXISvLqDUKCWkU4UdGzmdGLDOX0Whl0tXvNcXpLEpMwyxJr4aRFUtSsmdVHiEJS2lkoiH58mpWzqp8CMlHISm1sCVZRknmQEiO7Lcq+/uMjJhsuh+rkJWF1AoiI5aFX0e+vpKVR1XOjERhLqSRSUr/YxoSK2g/UCOXyvEMSVhXv9cUp7MoZbUkPhiS46MqZ1VSaqVURq3qWulVMwhJDgupCYORkSP7eWqNQj4vI99XozDIiBSZ/ERNrZhRkhyoSkq/sZh8LyTHfyUJcToz8nvw1srUytGS5GBIetXsDMkoJKVWxWpIzCAkx1eSEPZ5IyPHx6JKV1ZVo+L+fWdGTGJ6OEMS9i3J8arCXUgeGewMSYRdSJel1ExD8o8mb4Qk+ksjgB8R4yY3Yu0sMvAi1uFJchPGPxJ9CPRewlq9PMJciHHp7BiXEl40DWm/5keqNayFcW7kRtbO03516ESMfk/Wwrg0ciKwNgq01bnkRvpEa2EhveBExEu0z/wq8iAWLv8eqRU8Y/jQ4VlsjDPJiVRXaG+smhMZncZawanTTuTimTBO/g6yAxG/yfjP4ULtf7AxxDkfkl5m/FXMhfw3NobxzLfFyn0YP9VnbNkjmAP5KybAJQcCz6Kx4Pnznew8LAxOMb7xf79Kch6ZnzyLjReqVcx9/MNIjB85hf9cJUwg8Tt/0UmuI5W/85/kCVg88yzZd/A3vWiTCPzdoDTHYZ2z/8Vkq/BL/0F2HBW/+VdFmggxf9GDRLdR8G5vX0Umq+roB2BeQ2nnJ4EmROD795ucRuDu90qBSSsdfQCnIdvyRRiTN769xGlw8ktymIK49S2zz4BPVGaaVn4C5jJy98OZbuTBDxlEhxHs2w6gqSjzNnjMIa9m2tHe4mMo3UXgnTebpoQ4VJicReQ1txOYunjPpSxfkffeR8H0w/DQzfiKirej0gwAx3cTHIVxZFcSM3q0U3mKy0eZ2awbSW5iyGdgMxM48EaikxBvt2zMrti0hFyEWFpBM0Rg13bkIMTeHQRm2tizDf8oDh5HzHhm3yb3EAY734rAzOfybS+ZuQYTgcRGHP3CZZljsIIRG1MlZ/r4RVFdjtoY609VBHMJZuHF/0lh42Su/j0hO4QMvUfYyJZ5/r+vQnYGWeHMb7xAtZFqnztHNlcwtMHjf7hGtg1mkf/4rUul+YE85NQvPklgHoZX/uZpgjmBzNrP/lt/ScxH5X/+dSSzhZ8B//2+x6gyczLD6q/8sEZSsgVeTpD58sOv/2MZ8zMgdv74M6d751bP9RZvvV7v/NnV873VZ795Bwpivgqx5+P/+Jleb1UxLNrOrp7u9R75nY/fw+aCeRxF8Z4/8Hfngo1CCIszq1bP9079zre/ARSY0yoiXP9B973xpCmDtPgyw4J6f/El77ETxVJoToHKAopjtz7wqrtL6q1BiyKrUw3k8NTPvM1hoCzEnA/lCOKmrTfc/tZvGHREy2xzRvobYb8X+/1If08UaJmqpV/5+0ee7Z8BlYFroUQGCOy+68TtbzlULJeKcimwELbRoL+WrPzTR1584clLZgAhiGunwGgOuw/s2LHrtdsrrVsOwgISymZIMA36EJIgSVKHkWCagBKRkF4qCRDLTLxYBppZdghBiEckSUbixX0QDOkiAbkC4gRFMGbEIkxakngxCDrmIRICDGNIkCBCJEkC7CJkLIIlGeCRsHZk1CF6uEICCU0G2REIJsJSS64Lw1xnnZf+/eJLz704oK0wrsFCCLIxSYmQjPV+9kech0V3QHdCdo/ZUkSb48MWO4Rz++50DPIVGuYyG8QIuLGIwlIMcyyrO6y040W+DwPSsJfp9pOifD5L1cIPs7PUt8HPznzTHR8WFwocb8sO7EGzfNxBWdhiGMIdCmYPhZ1tG6Qddgrm2KHv7LGzVaDMHPM1QOL4YSHiKBgQHNp2+dUVwDBs3bVdCBEbEoYMDER9ZPz2xl+m8Ts1fnWJv3LzuAoQ9+TnZ/JrBoJgJsQWZmaY8aapmJPSn9jv337Zr22/H+kP9adrLZw0AFZQOCBOMAAAEFwBnQEqWALsBD5hMJRIJCKmoSBw+YDQDAlpbtwA/7/UfUP8f/ff0vv/sPiNT+7/pF7EHwn+hvuM/D/QD+Z8nX1Afy/+Gdt3+p/pn///YE+G/zP6QPsA/gn8L/vX7GftH8Q2AX0AfwP+Jf2X+e/f////yD+l/739jv/////iZ+Tf5f9b+5D+Q/1z9V/9N3AHoAfwD+Nf//3rsZB6nH0j/b8wbJn+g7KDyVbvJYPm7+uv/C/ID4Jv8/trX+v9IT6S9Qn6//y/ND4AD0Nb7AV+r358dNjUgQQK/8f1if3L0lehp5nf2L9W7/q/rN7xf7F6gH61+tb6wnoZ/sr6zXqof2P/u/ur7Rf/26wD//9Yvxi/E/xS/xv5K/uZ7G/jP2T+d/MTOZfhb99/iv3T+KvdbwC/W//A4VG1/oHe5f1P/l/4jxnf8L8xvej7K+wJ/Kf5t/n/7h+Q/zj4yP171BP49/Rv8V/Zv8J/u/83///nu/z/2X/dn3T/m3+V/9H+g+Ar+S/07/l/3z/Me+B7Af3H///uH/qn/w/z/Dv9uD6uvF4b9pSMFw0JYp+ng1K3ChW7VFJoAUlDHImORK6A0MHLgcBjkTHImORMciV0BoayS6cuBwGOIcfkFPMyVD0YmHIot8XBTS+KKv5OrHfpNxhbN9O9MD9kYlCXAJGve/fwnn+13E14OTCQ1iammMcxio65xOgfy21YGawM1gZrAzSmn+TiDc+rwZGqerAzWA/quO+TN229xNIy4PtweXas+FSbnNSbzCcCYZDav0T+IYmPMaw2uhCDlTypl/Mv5l/EfsV/TDWZIrVm8X6s/VnuxmxFksYDKFgV9UMeh14JJdmsjuxPt11rLxqx+GgEFdHuGvF+rP1YBBkY4p1lPNfAibot9n7ZQXjEA+wHr9VKGVaVSVzCArdWHecOVWvKzX4KTqFEe6Zr9WfrrWJzZiv1erP1Z+rQeX8+ADuStwlhJHtWrN1EPGbHGu3aFg7EA+wH2A+wH2A+wH2A+6070ZKOc+FL6KpP8pGC+jEGYTT/5l/Mv5l/Mv5l/Mv5l/MLFKzGrZqHn+07A8cLzTs1+rP1Z+rP1Z+rP1Z+rY1MAAf0AxGUPKDFR90zX6s/Vn6s/Vn6s/Wid0Jpx5oChFQ9cI0HYgH2A+wH2A+wH2A+wH3Zzs9jXoE2s14v1Z+rP1Z+rP1Z+rY1MKEAdqVnBKuAfYD7AfYD7AfYD7AfYF5y+zBoxFWsKAy7ni0R4vMv5l/Mv5l/Mv5l/Mv5xrzPpM/WjOxFLLc47nHc47nHc47nHc47twMR/iwnnIaW92eHQ/hc47nHc47nHc47nHc47noAkYiyC2jEOh/C5x3OO5x3OO5x3OO5x3PQAKi7XszHGiffEYXdSBMQD7AfYD7AfYD7AfYD7s5KhnVfVrt23oBlXvNtdY7nHc47nHc47nHc47kQylo7X13R6ZHkj3TNfqz9Wfqz9Wfqz9WxqIJZB7dD660fnAWnQ873WUF4xAPsB9gPsB9gPsB9gXnTB0At3YtMQFtMdzjucdzjucdzjucdzk8CKN3+AQyAbX0Omyik/fqz9Wfqz9Wfqz9Wfq0IFAa1yDqXlBjoNeL9Wfqz9Wfqz9WfqzEs7s7AA3z6PTAdZJsB9gPsB9gPsB9gPsB92zeiyluqJt/qtJn53+4L3Be4L3Be4L3Be4MDDowwQoOzx0uKZ4OlFzVuhe4L3Be4L3Be4L3BeRCzZsgWSvWVIOrWQqmfi6F7gvcF7gvcF7gvcF7i2f12OEK12XuC9wXuC9wXuC9wXuDAw8zZj+kpUfIFyeSyHLYqIZhDMIZhDMIZhDMIZhEARuhtGGpkNxAFLdg7EA+wH2A+wH2A+wH2A+7OQv3KYdqWsyWKrfLY+6MHYgH2A+wH2A+wH2A+wH3Zzrm6CP9biUHjEA+wH2A+wH2A+wH2BedMHDZiuA5tIGvF+rP1Z+rP1Z+rP1Z/ExF1XE3YnC8NqgO/Vn6s/Vn6s/Vn6s/Vn8TC7c+wtmQ0JkP9VU814v1Z+rP1Z+rP1Z+rP1pJ4RkRPCLmCFa7L3Be4L3Be4L3Be4L3BgYeZuGZ4PDgiJVwD7AfYD7AfYD7AfYD6/HTGw7PY16BNrNeL9Wfqz9Wfqz9Wfq2NS/+3YocwJA14v1Z+rP1Z+rP1Z+rP4mIu+/p6IS9YjWEGKj7pmv1Z+rP1Z+rP1Z+gps9mtnhNh62m8ekwNvC5x3OO5x3OO5x3OO5x3PQA5r1p3HGrTb/i6F7gvcF7gvcF7gvcF7i2df9RqKE6dMJ+rP1Z+rP1Z+rP1Z+rP4lQAjySjKqFae+yrXZe4L3Be4L3Be4L3Be4MDD1801KPaJxNlGcdzjucdzjucdzjucdyNJlmM/qF0EEK12XuC9wXuC9wXuC9wXuDAwJNosH3vdbiUHjEA+wH2A+wH2A+wH2BdT0e5wbFCKCFbsHYgH2A+wH2A+wH2A+wH3ZzWt7t+hijZffO3UgTEA+wH2A+wH2A+wH2A+7ObCU6YYstzjucdzjucdzjucdzju4KrwgcwJA14v1Z+rP1Z+rP1Z+rP4mF24GjPv8RUKLvKDFR90zX6s/Vn6s/Vn6s/Wkmo7LPYRzkqSuWzrUUstzjucdzjucdzjucdzju4KXqnmHzc73IHnksVH3TNfqz9Wfqz9Wfqz9aJ3Qkn7a2o8vvC7CcLzTs1+rP1Z+rP1Z+rP1Z+rY1FkCcvBE6fegzmBIGvF+rP1Z+rP1Z+rP1Z/ExF4pN9GDsQD7AfYD7AfYD7AfYD7s516eKaYpckGKj7pmv1Z+rP1Z+rP1Z+tJNR2Wf9MLzTs1+rP1Z+rP1Z+rP1Z+rY1MBzYq2Aki3lWO5x3OO5x3OO5x3OO5uiMLKsNbVKeVLDzak3OO5x3OO5x3OO5x3OPRLamA5oktDpwHGIB9gPsB9gPsB9gPsBkHi27bAi8oMVH3TNfqz9Wfqz9Wfqz9aSdOlWGillucdzjucdzjucdzjucd3EzhrfpkeLzL+ZfzL+ZfzL+ZfzL+ca9fTf0wxZbnHc47nHc47nHc47nHduK9syV8dabAiJVwD7AfYD7AfYD7AfYD7AvOaWd8iEUt2DsQD7AfYD7AfYD7AfYD7s5rfpt9GDsQD7AfYD7AfYD7AfYD7tm9MBzRJaTWgOMQD7AfYD7AfYD7AfYEEWpDtgRebUm5x3OO5x3OO5x3OO5x5/bXsrOnSrDYOxAPsB9gPsB9gPsB9gPuzmt+m39MoPGIB9gPsB9gPsB9gPsC86YbypbT78DbBUQzCGYQzCGYQzCGYQzCIEbrjpzAZHeChTsBJqFRgKmhod6wH2A+wH2A+wH2A+wH2HXKhQAZplQXDy8Kj+L8AO7uo/9c8+qkU6YYl2VtzjucdzjucdzjucdzjsCGdcqIvvglJC4YjZxEErdV6i8ljlfKUkDMqsG+xAPsB9gPsB9gPsB9gPXoGsc+hlQL7nf57GVVYW4VWL+lOVzmfYHL1btp1AEit9gs8nqZ2jlxJZoFUcyOEevqTPP+cDm14L/S0YuggbS0Y14ObXgv9LRi169xckrL4+reTj/Ah7Ev8jqBidGrfyQ/vElr1PCrwK3eC/6nJjbowoD0RMyyL4MKtIMxaMSPs31jFZdBcBnCgP6+ulyOTzCSt76Lbo+AzdXea2RHQrmK4IPYre9sGbBeW1QfyHyTmW3fHan15frh23FJ6M3ETq8YA0oa+um3e++Eb9g6dS3RoAAP7/1KOq+MIUnPXjWkEkBFGvRUUqQ3VFHVINEYJjdLOfSfdvS9/Lkrx0nmfBbRm4eeFU5SQ+t/kXk5VvLOPPP1vL+EBe9o1LX7P6DTzp98yHTRV4M3eEW5sfLxVyFHkgTeRYe1nX4p0baKmNLCMXMKZWeueznwWxddnGID5goKL9MV8hZAaT2e4inexzFE/Cgf+fILvbd0xXeFWrISGyBbxYW9g+pfeFH3ayGR6jU14WNnEDXSua9OkiMohiFmCpTnN/lzweZxVT5nj+PsOgKMzAsilbUShB35HYVsql+/gjpSIqmKPZbnAet/3fQLb1x7EtJFEBJbPiny5NEDZBvxj5KVJjyQ/9huiozJB92JTqxcqjO9LjOQzV3plGX9wuS+qk9B5IVK8BLzgJeczhERYvpNa6NHuBYUokpiZtZ9OD9TEcovq1yVaY8rR4OFwxVE4J0sdxINWkA1tSyuri7AVIv0HWlkWgBPCNWlGgsdtBlZvxK7JruAl5zYBaXR7dFT5qnu14hb85srCzYIw5HhBl9F2zT5YdU3PlVD2MkwDzfwzoG04FO+QeVRzEBvo+Ki2iTZq6TJJTS7yCA3Cj9GZ/JdAPcCdlPaEmk2o205eX6nDbSswn9IQveBO7NnzOzfdhXOselLbL7Vv3jSdq9s3bs6TLlCuBX32FTokB+7IDbjGh5DqWgz/EuJ9TPLxBjVIEvcAlxG6Ahn0ttGVkFdcQjCOiYbZ4ZI4lFVb6iMEuM9JO6gvSi+/t9KRehLLzl5zJpJ6azU7t0CCxRXe1Br+5QFtr/Abz6EzJTNy+g2MatBkcm2uSFhP3g7hXXaMx6Qp9jOcbp8j57QWMmUJFDefDzAfNe/+LlA90MqVJKdtmp/ykb10KkLes2ly486iIeCv3FJX5xbUORTtyyEJK5xk1BRCTQ/5eEN7u0s/WZmlJnbvM9DqnexVdZ+7R3oToIAiKlTHwZKhqV8jaeLj3/cMGqm2/E0LwoZK/YDdRKEliLmmSfpxSiBkA+D3Ipq7fsFTizaOoDshV8sGMSRMdMFieodZDIlwCItSeczqfGJ1J/WMbysT1p0pO0ltCaKPicaf1od84uhoTV0z/9hix6yh1j2B3/nhGcKo0AXuAeyZszACBq4P3WBqfAwtgjgC0h2dRSU7AbOKQ9sVEMOdHucCQ+YmRnl6A7+kSeg9dml+ged11PMIqpvoQwNyLf+UZ6CNYBoLAAmMa0PgDJv4XIRGWd8f8YbT9c7tsDiRP0PWBuTp/8/+tGQP/wAvaIP7dhe3IsiVXWYO59V3dBjNE+7SxyI50dd6YknegX6N16DkN+dKp3JhqgXpo2gYSpKdFrT0S9gdfFIGttFb4cvs9rdIELcD5DET2htCux8Kitj/SuJw+y8foZ/vwMcXvfvX92Yfb033JzElelpY76MjGfXPZE4h/Fi8tWjylkHX4BwbPLDVCducmwvPmlCdEGNrsBH6+0OBf39wycRLUdVLXS1QjGrH49OQ0foudK8IffK3yR74OwdIrAk8ieouQQ4h9d8sDMsXJ5QeWanZMfUiGN2CxoyTtXSyof4tK7BznFDohIBCuCcE46AkJo86vG2lypPEUGo+BJWDklPZaimmUBJWPmlkyJFHerL1w+w+0i9+gAboM7Vvw6LQH6biLnac1wBZwVpn1/WZ+6H8JpLPlcg4yytbfuVp82299PjllBqrP6O1AWteI1uFpmLDV2k5ynrFMWaGK5tZmIjhMRJ4OIsYSosGZ1HNGRHyf9gJ/k86/bc1nJ+eQztkDQSM2zNtkPfl9Fx1XHL1EKDPYa1lo1G+M/nNzx6Ee7QOlUa4NIYaiRYCRG/rXZzaXsmoYczf3PqPiO62xCdTBiyvQWh5bkjSp8THzdAzpKJXynu3fXOocFcrrvZhvfAq8b9YCEppml5ktFleCn3OkTGJwi28CZKJTrRFEzE/sF6fIcz+zuQKf7cLTnLHgSAV97ysvJgIDutlzv+r7UIRCwXdX57ILrTMdf7E36gdwwh3juHbJNstvhJENmQlbpIAAAwF3+yl615ozWh0L/zCvsBslIDKHW/mwADTU5Gv6VNEIDk0HoTOiw+KCa3b/9ZoIxX8aca72AqLpZxszaEKv5iIw1G4wRAdKldVzQjmk929Xfmv/3h45i09BZLzm86qBYcR3aL+Bn6xVsrvZ5QX+L7ldWuDHmI+uNEamtvIuJtpGvlByU+UBQwxD4rDyWjppuW/PhDaR9JeHP97CQROLX75TPp1r/2dWrVQG7mkTm5lfYIEgLxh6N4QAa/kadxvDaDEwBBF6GQ8pz83rBWa+HWdZSIDxXGDOm63GiI9Wjn1RBNkVn2+nLPwx9P5cez87gnayjtlbH4eEGhxfeXz6gY+Ho2X9j/L2tyzamSj1Dgr3mhcbb/PAVM6eGeMXWR7k9O+HgEHxxy1fB9z0y+28Rj7LzT/H1+SwVN87XsbGHu+xVF6SznIKS3HD0R5y9CLAJDaxOB7rAbYkP1ahooECKE8vjBipybOQKb5AFC4aq/t+9L4DP5jLJogPPHKByYpF9GcM7ge3scEGhIK7bPSv/xJiizNYlwfYAqU/GZPWEd73hDVKvMTz/5Y9MutNzq6es+1gGy9UYdiTtxIkzNO37HJb4Smd5mZvmOwL0hwxeSTSYkqYdjgzD9Ke9LUnf/8eyMLa8P44FF2lOwfhHWCs1NqcQh6MpfXDldL4MtkKuif2LNqinJgFmYVGBxS2Ize6YQIU16wNIzbRSmw2mWU9IikoFBt4giH7dEg5eIAfJbLIsuYniZ9lQKhH9Dh/EM2sV8KN3/xlnjBrJUC3dp3dGG2gDqG640ABY2JYP347R9q5jbqpNwnfpHffmkXdpa6ZzjKvQAFmKSzOhG9yoNXZwc+AFB1rOvS5tH7x6TlVe69K2t65Lg7Eaf4uO8uUA8pycPAIkkuKozvzTghUcNuKXtFy8xU6NrRkFR/fX7L9SLrfHS9e/Zh1OYKonjFBp1mr04mYis6Iq5mpqjyQNuA/vFi/GlR6iICi0NNNNZ/L1E93MDFPkCAMJY1DfEtnlJIAHieEK3db5uucOgXyDBN+0YAjSvN9ATNfsDZ+A5LNtSJXmbFOYXo9cklO3CCGuUzpAu8p+tcy7Xi2q7iO0UZ7Bn7f6Zs+Es4Tl8coMjsqN49OzPNbSaPLjhuk0E2pZbs5fE+DW8+ud+AJog9ob+eMqRkAAMYHcoJ3gEtjeZDuldLf1yPVn2HJNBgZegCOS24EtRFJK73bLT0lnicZ824iLvWQt6mToHkudZHUSN7OjV29GeMsFnGhDzNPKeVL+UdotRoqlb0XuGnbYEkEthzkqAAJaHBz26il2uo+lTq37KgPEEAjV3VxdYRp3lV2jJOY4bdV6Cw36ICgYU/WdFdzV9Czjy49p5meqhdlAsyjMcwfp5t5rbc1qQwbc0s2IATahR+TN2fdMdcrT/PgAD0y43Y2D3jW5KZ1i23yyZ238CCo6gik2GNbCQutGKA8zOVwbaYEO7QpZlrhFNqK524oNo/GK/qdQ89+Pc198AGLEcYnetQZ15Wzvg/QFlaU96PuxfkZQ+AD27afVHFbqzTSyngfyYffhXzYEOHBNOcbITK3ak9ASpJK63SMhQi0689H4zpEsfU6Rl2Yh3YqABDCSebdQ0meFOyU/n0QB7w/uJjokYpu5rHfGh7xoEfoE+/FOQgcH6C4q3eh5WTIpSvyCqDLSlQAI1AuASfzVmn2su5FYiH9+3vlVBun6Zl4w1sBSHMu47PcUhKR/+Gsi8oA6/jvdf+FV8yPo18UGRvdfi2HhEsekD6uR8b5i7anQanVMqS2MwS51uNFq/6k0U18AEELuMvDdcx834OhZIYq/ZZBCVJnnFMFa9vJV35k53X7fvCcZ25FCQkbLsN7qXcBlrzlNjvt7I9hME65I/bbs6PL9fS2MmEGpo5JkvAt6vFV+pj/akCnyVgsqpw55JlhLX7KJyoAE8hVfsN8fsg0l1/aahfKI4RfI916Jv/oBtxbYpdYly5c6+0qAfZO2027GGCGwtBC42s2ObCh1ubgsQjHJHjZ0vjouqcybl8CHws89Gwj9zo7m94sDM1jxQ7Pv9YyPutr0Fl/c2TxSoADJwAgDEf1Yhs7ySiG6mLk3FyRWPdkDGy5MDnw/KPGMF9T/DiqCCSuTWo+lAiB98MVY3ICUXfpOYi3V+6AxpojAjkFrut+lV8eao3eJZiU9hekmyqmNk9NT8v0MfGJX+m0oO3C8GdzP/2gp/Bg/1WuRh1ePKBJmJn3Xy4/ae+JVw6lKm7nIcXkVKygG7W7toHLtmP4YtQASJxu8qjQ7xEaQ7RU9ADeLHXWHgf10C2n3Mg7sGHBRM7vloZbyglPcSBX8PphvTrzAC8pBo9VcMv+Jh4A52dvLrhUqUAAlLhysfcMdnPeLBRrr2lBjIGvYfjAJF2pUvWdVRF8qdy8DCUBklFtqxRp6PkEZvjhwnsDbzsbY4nXGrOo8QSmeqMWRrssZ07em/pIACPAWmr8/Vt0eVaiLwW/PJ2ZWltJXrt21DEtpyWmkNufAcIvKuxTounTC7QbQ7PPBXAtQsn0SWbbq1V9eKL0/ull/b3C7bQq0kADBAaMgF6byj3FIzTrpIbzwEuBiyWxQMmsHNxyM72/cNBJGbsDEki0gMXSbI1/UP/BX1TpMzgglxEsKRiNyC9E3DmFw2HCZcdLLZqEaQu1KCNeYCQDt7JxtI5stwauVqi/2gAOiXCPVt89R532A0iLFv3FmYSGCSClyKJQEWnQp/Nu2epS/J0Rr2NAPFAM9BWOdkmZSBJi7ZnkqgpF+fbAd2kNpaAArn5kzLmFL5NmJm8bXRykTS8PARmkksI3hFq0qxF2Tej3B3daiMyFRATl6+XuY3yi1mpOClWU/ia9BbP1t2+PaBbhqumIYtGwgulnLqN2gAE/d6DNWYd+3FKL09UMJzSv2qF4Fa2NWt27Gu6mQhb18FsEUZqcRc+HFpuOcnbMJqAunShTvVMuCVKj9n/ICVZdwCORguDmKmEiEvsLcLa+i2gz/4T9fzNxm3gEjOubg5Y9UlqMO2oHlQLWcW41pIAOT9pdO+zKr047DaPrq/IEu4D/MXEa+S9bq+wiN1i9tfRfJetN++S6ig9+joL7GtB1PNynxjetLgjmj88jsmDI+qbHyP1azUOPliK8NoALQBvP4+qYhfH7c/n4VqCABiqfJMpJxaxue+fYMFxKq0Gk/sPck2jKPNvZQbYGxUUCBJ1OlQRqn8o+9k1zmr83EJ3so2GgAeOlsCUi1HkjIT/750Z4l/P/JOP0aL1f8LJMuC3/ihjs5+tuRw/oiCaWyafjwSAARnBM7/GnHwxN8JCMcZ2Lo+wxFQOYoXVSNOFws8tUaV9maCPCYCGucIoBUORc6Y1IZSc88oGQ7/pp0aL64aHhEWVrrYus3UH9QBGrwAHw0A9v6thF4LJz5P5ky37R2u63bH/5Iyq+FhfTHiGGi3HPoyKEeV9tSeJGEl/NJ+umFu4/6NtpFMMzD4pdOstRCy7se36fNAXzrswUin82kORn9rNHohm2i9PlVgBCDBUMXt3XsGWT4uwrUboqvyOpoZJIHiWURbiFK4EDnN90B7uDbr2/+ZscPHP6/OEf5rTW0G4sZIU6tszD+vznVuDd6l7wYirlUAAAFl62j9dJv1Vtz2P7nPykdvHkmhlscNvZzKSQlDnyD0HUjFNSdeRy2mp/ohmk4QqU6lvwipl4EbM+IH1/QjazRShVNRhWwJgO3r/UQK9DmQMFqR+TvUg+Xqa2Bhvi0oPSoAB5UPE5voJqRVol5S9H8d8wMQZYCXkFpUSfxKr+92UkorMjM0B7oVOM+Gsnos4YKd+f+ESjKOgmm2WILIypvckdEwOZSLg6cXzYUJuwCKjVixWTmvDpyLDahylMiDt01/azOd6v8ZCsIu2wB9fpHJ85IVVC+XP4hqB6dzIEbUABCrWkq6wzJmTlpcLWkXt4Ya8pXni8x0MjLYEGNoKbM4no63wARXUpKaFZFMVwtzNsY9I7xaAunwxliMtFjuvbTt8Zhnd0BJxOWB02jotAiSe0sjDqfIH74Zorf1bHTSJoZlB14rQCZ+1tbswAC1QmYP2UCX3KLIXWhHhrnq62e3PHZh+RU1erpGxBHPwZWH4wmZ98FU4b/uckhWwCqF7NHiIeU9M1IWv3tEMQwg0JI+kzGoqmtLDLzFK+et4iz4M+tPy+1hhMN9xNKgARKSwHyoblC099stJKALtuH2uX57Veq4X3OkdH+haIzxpxBvAkXyIlkrZJhHzc1CNIXapdXl6YNrNRWQXSoR6ovVW1q/gAAVB9jt/pxja7UdnJ97d7xLc6Wb9UhdW18Zpmz1Xjb5zRnOv5tfhs+QlifVomf2cZiHBtYG9ycakwpyh9Zq/YOeOJzkpvwrBYR2MDT60sl3LNjF45oKH/XjyVZRoXBU0871TbWMRogUU0pysvrVVbB2Oqf+AzZFTucg0PufpegALKLwCu+tb99tPacrXJbiM00xtYh8cguEnEc+obT1MMBQJN3AZYWGAb7zuJnFU7BQexN2JFloCCzBWcjTmGIwzBYYt/fWM/5QnWT9+3JVYsePxXBuwmHWo7Ywc+PQasB1NKlCJPXqGl40WG3zGzIR5Y/KdcZAmBEG/CEo5wAEF/UxdF+VuHp3zSa6SUUrtwhB301gs5DDCR/i06/fNidH6Q8f2x+zgjGICaUaGNmD5uPHErpF02cvPi18yL3r2ZP2qZm5edb9y1fmKb+QAARJPPYOjGNaungeJ0kRLYQFtq7T1C24r0Z6DoFkk/jXfDLrdgt0ykTAOymnWu+Sm1Qc4ABfuVj2PiOIL1EfIJPxNE4z9gZ/T3HtrvoeMev+FII8HVGCYAZMlUnGtEvY7CEuU5JypP6EsLOvVp+b1HfhmQ7aAPs6VPmQFvGKc0qAB2LonjGGAiOkP81qzHBRAtZsXR/ZKNKn/jaE29Wn7yEu9RGXRypmiZ690jkzi4NS5/Vj8vkCRZALAAD3PiGFse6wAM4NfdjZwC7XgmgqXz7c3TKM1PmyTPcGXae48byuK73hsfVQ59PKfE2SYj9HBQXedcI1DyzgADBAu6KLqqJ5DsdoVCJW7H2YkNOg2zH1Rga23GDXd/8L3aqiu6P/B/wN8WQfWHy65qXvyqoH4Nx1raWQIMU1oAAA18mDzNmnhG1jAFU1ccjULl+nl2UxDEReuaeU8qYDFWbkzteS/3alYABucKhyu4Kbh8pk7N9lvS78uG3mLfGk2QILOQFH9Lvt5DugJs8nCym/woXq18NgYAW+/wiyyWQx8Zwwr9bzhC1/0G7qR/8mEF5uicVG0aiEW8NiHUARpD9v3hGnGjI4ABPa5Pf7siO2TETYtbW7QN/97GdHIe/B+nI7J3MTTYSRKEVfenk2Z/UWsYw//TiNXIwOAeo4FkdRB/tQf2tq4AAChPzvWzOLKXK4XrDHm2Uvj1JXkUQ7l2HhoeC+pBOMBGk+ZkGpAAX2y8Q1j0ye7HaBHflSzDTPLIv4TO/Z6mE/d0wlJJ7VpwZ9Yy8cl83x4ISAzpYDGBz0HQLJSIKFwjNQAAIfc8N9kgOk2W94NyLRujTMuzWT9Jxos7NHYUq+YV35fa1+AAA1PI4gYJQdKsbCddfDOKHnGjBqXlnGjSVcZcAYM/Bm0HlOancExSLmxVGFzPzqVI6VWuDT4uIqGA1AAADFE4sJmrSqDOVVWc7wb8xYrdMYf5OTLyV7KSYkC4H9AAAxVCKzKFLt1JtCUDRK/YE8fgeB3TvZUOzp9m5rrXxMF0e+f5jXiliAbFidMC/6sfAAoaqCTgjObEkpYV8V6fnMTBTvaZUxH02j25LCXzJMKAVveSky0X1/VaXYpmpxoMm3004Xp5f4HC5GVBDMJBQsDVpfqxHLzvKMQ7IFRUA7KwmCRbFslpHUQAAEO3Nst15mvngvpIreHZHvADam+kkOA9m11ZjSz9sAEzeobT1MMBQJN5lRvmvMP/n+s3LmuVYbBRWj76H2+IsdcL31J8+5Mj6m9cNV2y53r3P4dWAAF5qa631D81KlNupySEwR46PuEXjLAVhKZJzXLS9tRUrzFqXmsiCD2cO7/JDY8HjH7/kW/fPl+mz8XNkKPjcAh7g4nAztN4KO4T+cjBetY7lfeKB100mtsU72mwACteTR+X9/kmYw+u32Ly/CE4lcWtcPUt0OzixEEb++ANWZVoJf9RgNWWsDJLjH/UOGks+Wj/8/BLu9rVSVTJ3XQAz6eI3K9k+pyUAAnXmmr7HCPb6Xv2UddtgpKJkR7dgdd63KGzWYkzXaKA3hnCdrwmzrEa4gNL/oEtrwpj4uhxtseLOLRyFBNjCH3LJUAEz5AIMAAAJ7BL81vxqvV3ST27bonkxw6gf/trSOxpKMsLyEv/zxuv/nldyzbcuAizs/of65tuXARZYLzc9hFwfOXGs91+SeYByiyS+J+qrSLFgmw7AAK3Rr9wJIemiisoNF1LMOnE0B3/aiWWA5We09mvRuxCMAGLM6ALXc6tdPFKdF06a93gVWBXv72EuC37pIACVQ+zrNWLTSV7nSfI00hvvIgX5REGZY7U0WQDY7HLJL0Olje+UaZlTRy1kzlWNAn+xgh3jBbX0mq7QykrKmAlFZ2GYGsJYgj6pc2VuIGclQACYC5nL5RveCTy3K0wasZPZXxSMyGiGNWJpc920Id1oM3zcZvcArIJY/Qn37Q0AAcFqDzW9ikENiQtMMns5vyAuMEO5kKM3oIgkuByVr9pArD+8EbHK1a5yzdsqyH6XpXb6ABdice7PPj/VpYOTckMUlP8A3jsqTk2wJEgVm4u3mnOzq1cOUk7Yd8XBo5SGtnjQ5SGtnjQkGLhSKx9GOe5AABJrCFC2U17WMBO+Y8dg/+rQlC9fwr3KN8Dc3J/s53whh+kH89zkLsMwK3eLIR8Ju7NjUNUQkvQyK9/LjVIsuw4Re4LAkklgSJUVJXWA3AAD0wGhQy8MIwT73HglJGRP/0QolnNHSK+J680Dso+v6a9R4pdrwps+gdH+xg1+zn624FNNXjTphor7YHo/sWoIYAA4wy5eYgwfed7clRt0+L3mRLWjBAX3Njzs/5kHl+X2F33lGjrQXUJAAO4XljldS8p2ktismEh2gam3IujaWRK/Ks/72yTwr0UZo4+OLrnP9eBv8E5fQZCaV71aRMgv8fVAABzrOIjgqx1IrXhM8TmKCBMnGlC140Kjym9KXFT/uYPrQJGoSR72/2MGv2c/W3DUqs0HNXkhUOlsEZYhT68qJVet4G/wTl9Bid1KzWN/js2dCUJGJMQs/9oYg/hrFK+AAOo1+CXI5/oK6rrETgE9vBr8kciXcyUSHJ0ZNtObFnGd6icvR9K2R34MhxWLlhUpg/fYx2YV8AAOzd5cPrQ1TwO6BBQgAoGejthibOILEzkSABxhSBBXHuDVzzZnOu1G/ktrHqCzmD7AFKXxVpb7DSRxvA0i9hgAAaH+iJoFn1qZjqvxitZuUNv5vjwQkBnP7PYeT+TO77qSAAERU6+o3YUGysYnREZtfteRM33WLOc01Xna3TvBhAuRPd/7V3opCNv/1p5HGa1g6DreG9tjrOhMi5343t8xTIABTdoyrs7ZvMT4gN5ft1ltyG42j6T6aN32mY0mgIZn5I8kiJQY4b+BunYAAgWlwPJ0cirKZMnDYhY43caiBnG2SaDBJSjXDlaMJ/VUE+XT8WLqZ+B2cLgAbsBaH/bmi9qrcP0ZBeojLoeg+lYv/sZrFg1W26+SVVn4TE4S8C2rPr1EUXEyyiF0FTq8zaaM1oADVFOqvn9bwTetzbAYUbFy5HSTwCQirCbXrsfGzMWoC1gNOYCQJZ2tfFNzj+Ec8MRkOHhznFi/qGQp7F5nEYkEBGaa69+78sRp6s/nTEarXPb45dRRBsfBBvdbV7ThrajmkkfA1Ci56vP1+6A0sxEvhl2PobZZIjJtEL9Zk/ykxVqBF3sJn/UdgJU1lUAAAIFHKzVL1hbsgTJ29oa8RCPIVs8UtTihxZwLR+kYOqzBkfN65x3Fg2Gn1nFZ4EKOOBPvtp0l17zfHk76U6OGx227RwOHia6mFpR8Ca9WrrWeE6udhQUwMc0yvZaYui80GmmlMYubPOJBYVXSK/NFoZOqiy85DsfQ74pUMEzEQby7Oj1zoLdnMTqx/sy7AYCMLHQ49rng1WrAuxrNyfxvdxtZMeQ3uwPEhLltP559UKhM2OZ2alE86iFbBGlUwPHUqgkrj+t6sYe9VikNpM1SPDXhLuL0cXpAAFsJhDS8Z7UlwPGBfPVtFKA1PbvTUu5XUKBjEqCF7THVUzunvNQkcB//ShdzhTTMxWKyk8MHC/QB/0AHpIxm+7Ym2cq4Um9B1WftykIdLxfkGMAhp9m65bgq7HvJXZjutEmdswLZ8d9OmBt83ZMMRrQIe0GNjTiIrTWa/Nqm6PRbC9NKkZ8Zvk1lsM/9CCCMbj/gAD/8yfkFAiiFkPAl7XMxJszWtU/k4CYXyWAy8m8BQMYmVlagSmEQugdxgIqct/ffJMXDsbdHqCiYc7/p/2tCaJW2RK1Un9Y6oaCZJ+gSD5GZrxNPYit5jKBd6cSPphCSlMpJztD0ZyJLWHLyQbgHYABywFR4DAa6oWQH5h45L5Ae8V4PKKSyQ13VOrvSb3MA+2+ioX/GV4kZaqBuiqz3u+003dU/7e4DqYlIsRLgLQlpuvFu62fPhIOgoV2zf+Oh4CO9NWET/gsjyHgV5TnHf43Hdpqvq53SRVZknh0lDfgeyRGQuwhX3JzVS6idPo98N88hzcQzw5R/1Cz9Lv/GCVxquA+WFT3xhadJ47MxKMImaI6rGcfW5pUF3f1tiNjs6OAfpBj4xxSoYnb057BseA1dQctAd175jrF8EuKddj7VzRTFULYqI6D97Ng7IOpBnS76DVHiBYcHAoXu/JhKP97EFD+LqQt+2PZPuO4Kc8hIos7qebDGzwfY0l4MfXKoMGxdFstJiZ4g8L8+9/cSpUqmk9YwMsx4Kgcm3bPqqYluYIsQFz5ZQ4u3fe4Z6DbW8tMIh8DqbTLZYo/+vvHvpM8pTqrLxhi87+jP4zveNkkwjkoV5nWw/4FRwMkAqYcs0SaQk0aDQJdy6gnuGnCavetesvEgBznhXXbGbi6gWXXiXhDL6mRWGmRgNTeKt3PpbVR4TOcRjNOp8tVfNdYCwDwIT5Hgbpk/kxfI49ii1aANfGTnZFDOB7dU2n1JTZRVBvC/dU4icFEUZaTMD18YYX5QZF6DAJHPLkK9Nto2QYXj9W33s3QZvHO4/YPjXVwFUZMR5ohI4pImUrONkOd+18jbh+M8q06PmSOvmMwKJO//osPgCuJzFvleqCggB+Fofxosv1zVEJGwP71Xbfpk+s2iuI6nPX81HKMhTYOq7SnBOS0fU9/NpFw2ol5PX51hlnMkksOVKfIpQ6z4GQGAvFSG+poZ7ueaVqvDICKmeUe2cBjj4LpHSjQv9cbK8HgVeP1rx3k7LAlL9ibHIW/BQNNq6zPhh1U4Yt9VCgA2SAh4lBenUWyCEKibloUb/XneadhIt2RKRkMa4U69YwYCPzExZsdjm6VpIM2fRRl616fs1XQIg7KZ/xrcpKcbilLSCg7odMOjtEDmxDy91kIxrUVBtKvfQdA6TYp2Z9fhbUMchaPSoGhGagtZnfax1m1Tw7nfZ+NrBIs71/a2Re/agcFP3xb1ZyvVbgVrq8cybbJp7GX+6QiirB7rCDPDr2O//m/7jtcEjfCv4yhtGJy9ATo95jDTZybBJM6V/f5gVOg+EhMKrWV7VJ6nlYxck52HOBGBLls6N+6XbJxN1qSwD2eiNjWjSwyPfL6zF3HIvfkJOayhiC+skkNO9AjBOBLkKM5CCPPnGz7fYfG78EgvqpxWBPz3jZjjMzFwCtRmXmJF42o+T48KCho7IJq/WYn7xUcJE/AQAeic60Vblsp+wdJAzjuBnT/FCs4V5nHQcWfmNbh6FV76gudT04lPVD+SkvxIbnU86UwUR/Ji+lW9ksKbuz+yYL2KfJ/vilRnJjSOrpdoWNmp1/Sjq6OMUyDSnHgBU9sSKSPHRBXbAExMClsBPfvZfe15X8qsXIPEt3lsN4hB465botMbrZTFe7rvPvH/g1yX82919jmqco4zCIzo9AhZlGOwNk6oUGmby9XQ3b0u/7nTdP5KEnGIf0PViGICZl/XxbYL+QYP7lUasosw1iemDHxnU+xBr4TXr4D+OPmfPA/jkeJk6aBz/xa4faFkzbXWIN9SxMdeiiQUImQF4J+qWvHBV4hN/peaiwzWK4yfZAJ+2ANMpNss5x8slqDpofUPkP0aqhjIdQ2iK5s1ABy0/a85uVU1M7vFLB2/KGt+G7lXte7N+mBClhNJR07879kKX4t9IVpt9oxNGY33L9Fr/qY01doKPDBprlJdDkXYbzYYnxjDiKMPEPEY1ENUKULC5gX4BZRJPolAaAyPYeERKW0APILuetQNac8QwV3LRnUZy36Isi8fyTievAvwahGUxqieuev8mA3H1O2K6UZOzcovI4xxKXOmSRtK0XHwwWtRqGhmR3N3NEbT74z9YMgpiCZbTm4p08uDdJ28F4jwgn3b3X4aUCMGJ9bmgIO7k5p/cikrnI1HGVJjyfyD7GOtu+7Ixz4vOS5nUOhNzxqtzHksMvqgGG+O0U6jYHrUp4Oc1QQYR4f/88Di0L24BAA',
    }
    const DEVICES = [
      {
        id: 'iphone18promax',
        label: 'iPhone 18 Pro Max',
        tabLabel: 'iPhone 18 Pro Max',
        os: 'ios',
        osName: 'iOS 27',
        display: '6.9″ OLED · 2868 × 1320',
        w: 440,
        h: 956,
        pad: 15,
        outer: 68,
        inner: 56,
        shell: { image: 'iphone', outerW: 468, outerH: 975, screenLeft: 14, screenTop: 11 },
        scale: 0.52,
        cutout: 'island',
      },
      {
        id: 'xiaomi18promax',
        label: '小米 18 Pro Max',
        tabLabel: '小米 18 Pro Max',
        os: 'android',
        osName: 'Android 17 · 澎湃OS 4',
        display: '6.9″ LTPO · 2624 × 1208',
        w: 436,
        h: 947,
        pad: 12,
        outer: 50,
        inner: 40,
        shell: { image: 'xiaomi', outerW: 456, outerH: 966, screenLeft: 8, screenTop: 9 },
        scale: 0.52,
        cutout: 'punch',
      },
      {
        id: 'mate90promax',
        label: '华为 Mate 90 Pro Max',
        tabLabel: 'Mate 90 Pro Max',
        os: 'harmony',
        osName: 'HarmonyOS 7.0',
        display: '6.9″ 双层 OLED · 2848 × 1320',
        w: 438,
        h: 945,
        pad: 15,
        outer: 54,
        inner: 39,
        shell: { image: 'mate', outerW: 454, outerH: 963, screenLeft: 5, screenTop: 9 },
        scale: 0.52,
        cutout: 'punch',
      },
    ]

    const ICONS = {
      remote: ['M3 5h12v8H3z', 'M7 19h5M9.5 13v6', 'M20 7h1.5v10H20z', 'M20 7v10'],
      refresh: ['M20 11a8 8 0 10-2.3 6.3', 'M20 4v7h-7'],
      copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
      check: ['M5 12l4 4L19 6'],
      close: ['M6 6l12 12M18 6L6 18'],
      lock: ['M6 10h12v10H6z', 'M8 10V7a4 4 0 018 0v3'],
      eye: [
        'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z',
        'M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
      ],
      eyeOff: [
        'M3 3l18 18',
        'M10.6 6.2A11 11 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3 3.7M6.2 7.4A17 17 0 002 12s3.6 6.5 10 6.5a11 11 0 004-.7',
      ],
      play: ['M8 5l11 7-11 7z'],
      stop: ['M7 7h10v10H7z'],
      key: ['M14.5 8a4.5 4.5 0 10-3.8 4.4L4 19v2h3v-2h2v-2h2l1-1a4.5 4.5 0 012.5-8z'],
      server: ['M4 4h16v6H4zM4 14h16v6H4z', 'M8 7h.01M8 17h.01'],
      shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M8.5 12l2.3 2.3 4.7-4.8'],
      offline: ['M9 7V3M15 7V3M7 7h10v4a5 5 0 01-5 5 5 5 0 01-5-5z', 'M4 4l16 16'],
      alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h.01'],
      info: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M12 11v5', 'M12 8h.01'],
      checkCircle: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M8 12l2.7 2.7L16 9'],
      external: ['M7 17L17 7', 'M8 7h9v9'],
      chevron: ['M7 10l5 5 5-5'],
      send: ['M5 12l14-7-4 14-4-5-6-2z'],
      spark: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'],
      phone: ['M7 2.5h10a2 2 0 012 2v15a2 2 0 01-2 2H7a2 2 0 01-2-2v-15a2 2 0 012-2z', 'M10 18h4'],
      menu: ['M4 7h16M4 12h16M4 17h16'],
      arrow: ['M5 12h14M13 6l6 6-6 6'],
      back: ['M15 5l-7 7 7 7'],
      wifi: ['M3 9a14 14 0 0118 0', 'M6.5 12.5a9 9 0 0111 0', 'M10 16a3.5 3.5 0 014 0', 'M12 19h.01'],
    }

    const STYLE = `
.dra-page{height:100%;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-sizing:border-box}
.dra-page *{box-sizing:border-box}
.dra-shell{max-width:1360px;margin:0 auto;padding:clamp(24px,3.6vw,46px) clamp(18px,3.2vw,40px) 64px}
.dra-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:24px}
.dra-head-main{display:flex;align-items:flex-start;gap:15px;min-width:0}
.dra-mark{width:48px;height:48px;border-radius:14px;flex:none;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2563eb,#0ea5e9);box-shadow:0 10px 26px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}
.dra-mark svg{display:block}
.dra-kicker{font-size:11px;line-height:1;letter-spacing:.12em;font-weight:500;color:var(--dsw-alias-brand-primary);margin:3px 0 7px}
.dra-title{font-size:clamp(25px,2.4vw,31px);line-height:1.15;font-weight:500;letter-spacing:-.02em;margin:0}
.dra-subtitle{font-size:13px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:7px 0 0;max-width:670px}
.dra-head-side{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;flex:none;padding-top:5px}
.dra-pill{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12px;font-weight:500;white-space:nowrap}
.dra-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dra-pill.is-ok .dra-dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent)}
.dra-pill.is-warn .dra-dot{background:var(--dsw-alias-state-warn-primary)}
.dra-pill.is-error .dra-dot{background:var(--dsw-alias-state-error-primary)}
.dra-icon-btn{width:32px;height:32px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);display:grid;place-items:center;cursor:pointer;padding:0;transition:border-color .15s,color .15s,background .15s}
.dra-icon-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.dra-icon-btn:disabled{opacity:.55;cursor:default}
.dra-startup-toggle{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 6px 0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
.dra-startup-toggle>svg{flex:none}
.dra-startup-toggle:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.dra-startup-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-startup-toggle:disabled{opacity:.55;cursor:default}
.dra-startup-toggle.is-on{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-startup-toggle.is-on>svg{color:var(--dsw-alias-state-success-primary)}
.dra-startup-knob{position:relative;width:28px;height:16px;border-radius:999px;background:var(--dsw-alias-border-l2);flex:none;transition:background .15s}
.dra-startup-knob i{position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(15,35,80,.2);transition:transform .15s}
.dra-startup-toggle.is-on .dra-startup-knob{background:var(--dsw-alias-state-success-primary)}
.dra-startup-toggle.is-on .dra-startup-knob i{transform:translateX(12px)}
.dra-icon-btn svg{display:block}
.dra-spin{animation:draSpin .9s linear infinite}
.dra-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(292px,354px);gap:26px;align-items:start}
.dra-main{display:flex;flex-direction:column;gap:16px;min-width:0}
.dra-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:16px}
.dra-guide{display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:center;padding:15px 18px}
.dra-guide-label{display:flex;align-items:center;gap:8px;padding-right:18px;border-right:1px solid var(--dsw-alias-border-l1);font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary);white-space:nowrap;align-self:stretch}
.dra-guide-label svg{color:var(--dsw-alias-brand-primary)}
.dra-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.dra-step{display:flex;gap:9px;min-width:0;align-items:flex-start}
.dra-step-num{width:22px;height:22px;border-radius:8px;flex:none;display:grid;place-items:center;font-size:11px;font-weight:500;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-step-title{font-size:12.5px;line-height:1.35;font-weight:500;margin:2px 0 3px}
.dra-step-desc{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.dra-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.dra-card-title{font-size:16px;line-height:1.35;font-weight:500;margin:0}
.dra-card-sub{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin:4px 0 0}
.dra-tag{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);color:var(--dsw-alias-state-success-primary);font-size:11px;font-weight:500;white-space:nowrap}
.dra-form-card{padding:clamp(18px,2.1vw,24px)}
.dra-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 14px}
.dra-field{display:flex;flex-direction:column;min-width:0}
.dra-field.span2{grid-column:1/-1}
.dra-label{font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary);margin-bottom:6px;display:flex;align-items:center;gap:5px}
.dra-optional{font-weight:400;color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-input{width:100%;height:38px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:0 11px;outline:none;transition:border-color .15s,box-shadow .15s}
.dra-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.78}
.dra-input:hover{border-color:var(--dsw-alias-label-secondary)}
.dra-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.dra-input-wrap{position:relative}
.dra-input-wrap .dra-input{padding-right:42px}
.dra-eye{position:absolute;right:4px;top:4px;width:30px;height:30px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);display:grid;place-items:center;border-radius:8px;cursor:pointer;padding:0}
.dra-eye:hover{color:var(--dsw-alias-label-primary)}
.dra-hint{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin-top:5px}
.dra-form-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:19px;padding-top:17px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-security-note{display:flex;align-items:flex-start;gap:7px;font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary);max-width:440px}
.dra-security-note svg{flex:none;margin-top:1px;color:var(--dsw-alias-state-success-primary)}
.dra-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 15px;border-radius:10px;border:1px solid transparent;font:inherit;font-size:13px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,opacity .15s,transform .1s}
.dra-btn:active{transform:translateY(1px)}
.dra-btn:focus-visible,.dra-eye:focus-visible,.dra-icon-btn:focus-visible,.dra-device:focus-visible,.dra-link-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-btn:disabled{opacity:.58;cursor:default;transform:none}
.dra-btn svg{display:block}
.dra-btn-primary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dra-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary))}
.dra-btn-secondary{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.dra-btn-secondary:hover:not(:disabled){border-color:var(--dsw-alias-label-secondary)}
.dra-btn-danger{background:transparent;border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary)}
.dra-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent)}
.dra-btn-sm{height:32px;padding:0 11px;font-size:12px;border-radius:9px}
.dra-notice{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12.5px;line-height:1.55}
.dra-notice.is-success{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice.is-warn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice-icon{flex:none;margin-top:1px;color:var(--dsw-alias-brand-primary)}
.dra-notice.is-success .dra-notice-icon{color:var(--dsw-alias-state-success-primary)}
.dra-notice.is-error .dra-notice-icon{color:var(--dsw-alias-state-error-primary)}
.dra-notice.is-warn .dra-notice-icon{color:var(--dsw-alias-state-warn-primary)}
.dra-notice-body{flex:1;min-width:0}
.dra-notice-title{font-weight:500}
.dra-notice-text{color:var(--dsw-alias-label-secondary)}
.dra-notice-close{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:3px;margin:-3px -3px 0 0;border-radius:6px;cursor:pointer;display:grid;place-items:center}
.dra-notice-close:hover{color:var(--dsw-alias-label-primary)}
.dra-result{padding:16px 18px;border-radius:16px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1));display:flex;flex-direction:column;gap:11px}
.dra-result-head{display:flex;align-items:flex-start;gap:10px}
.dra-result-icon{color:var(--dsw-alias-state-success-primary);flex:none;margin-top:1px}
.dra-result-title{font-size:13.5px;font-weight:500;line-height:1.45;flex:1}
.dra-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.dra-result-cell{padding:10px 12px;border-radius:11px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);min-width:0}
.dra-result-cell.span2{grid-column:1/-1}
.dra-result-key{font-size:11px;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-result-val{font-size:13px;font-weight:500;display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.dra-result-val code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;overflow-wrap:anywhere;min-width:0}
.dra-secret{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:15px!important;letter-spacing:.045em;color:var(--dsw-alias-state-success-primary)}
.dra-link-btn{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11.5px;font-weight:500;padding:4px 6px;border-radius:7px;cursor:pointer;text-decoration:none;white-space:nowrap}
.dra-link-btn:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.dra-result-note{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.dra-result-note svg{flex:none;color:var(--dsw-alias-state-success-primary)}
.dra-current{padding:clamp(18px,2.1vw,24px)}
.dra-autostart{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin-bottom:14px}
.dra-autostart-copy{min-width:0}
.dra-autostart-title{font-size:12.5px;font-weight:500;line-height:1.4}
.dra-autostart-desc{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin-top:2px}
.dra-switch{width:40px;height:24px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);position:relative;cursor:pointer;padding:0;flex:none;transition:background .18s,border-color .18s;touch-action:manipulation}
.dra-switch-thumb{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-secondary);transition:transform .18s,background .18s}
.dra-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.dra-switch.is-on.is-degraded{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
.dra-switch.is-on .dra-switch-thumb{transform:translateX(16px);background:var(--dsw-alias-bg-base)}
.dra-switch:disabled{opacity:.55;cursor:default}
.dra-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-audit{padding:clamp(18px,2.1vw,24px)}
.dra-audit-head{margin-bottom:8px}
.dra-audit-head .dra-card-title{display:flex;align-items:center;gap:7px}
.dra-audit-head .dra-card-title svg{color:var(--dsw-alias-brand-primary)}
.dra-audit-state{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:10.5px;line-height:1.3;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-audit-state i{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary)}
.dra-audit-state.is-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-2))}
.dra-audit-state.is-ok i{background:var(--dsw-alias-state-success-primary)}
.dra-audit-state.is-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 32%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-2))}
.dra-audit-state.is-warn i{background:var(--dsw-alias-state-warn-primary)}
.dra-audit-sub{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0 0 12px}
.dra-audit-hint{display:flex;align-items:flex-start;gap:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);border-radius:11px;padding:10px 12px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin-bottom:11px}
.dra-audit-hint.is-setup{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-audit-hint svg{flex:none;margin-top:2px}
.dra-audit-stats{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:11px}
.dra-audit-stats span{padding:4px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);font-size:10.5px;line-height:1.3;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dra-audit-stats .is-online{color:var(--dsw-alias-state-success-primary)}
.dra-audit-stats .is-new{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 28%,var(--dsw-alias-border-l1))}
.dra-audit-warning{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 14px;padding:11px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1));margin-bottom:12px}
.dra-audit-warning-copy{display:flex;align-items:flex-start;gap:8px;flex:1 1 260px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-state-error-primary)}
.dra-audit-warning-copy svg{flex:none;margin-top:2px}
.dra-audit-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.dra-audit-spin{display:inline-block;width:12px;height:12px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite;flex:none}
.dra-audit-empty{display:flex;align-items:center;justify-content:center;gap:8px;padding:16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:12px;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);text-align:center}
.dra-audit-loading{margin-bottom:0}
.dra-audit-list{display:grid;gap:9px;margin-bottom:12px}
.dra-audit-device{padding:12px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);transition:border-color .15s,background .15s}
.dra-audit-device.is-new{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 34%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 4%,var(--dsw-alias-bg-layer-2))}
.dra-audit-device.is-online{border-left:3px solid var(--dsw-alias-state-success-primary)}
.dra-audit-device.is-new.is-online{border-left-color:var(--dsw-alias-state-warn-primary)}
.dra-audit-device-head{display:flex;align-items:flex-start;gap:10px}
.dra-audit-avatar{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.dra-audit-who{flex:1;min-width:0}
.dra-audit-name{font-size:12.5px;font-weight:500;line-height:1.45;overflow-wrap:anywhere}
.dra-audit-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}
.dra-audit-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:9.5px;line-height:1.4;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-audit-badge i{width:5px;height:5px;border-radius:50%;background:currentColor}
.dra-audit-badge svg{display:block}
.dra-audit-badge.is-on,.dra-audit-badge.is-trusted{color:var(--dsw-alias-state-success-primary)}
.dra-audit-badge.is-new{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-audit-trust{flex:none;height:27px;padding:0 9px;font-size:10.5px}
.dra-audit-facts{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(3,minmax(0,1fr));gap:8px 12px;margin-top:11px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-audit-facts>div{display:flex;flex-direction:column;gap:2px;min-width:0}
.dra-audit-facts span{font-size:9.5px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.dra-audit-facts strong,.dra-audit-facts code{font-size:10.5px;line-height:1.45;font-weight:500;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dra-audit-facts code,.dra-audit-path code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dra-audit-path{margin-top:8px;padding:5px 7px;border-radius:7px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:9.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dra-audit-path code{font-size:9.5px}
.dra-audit-note{display:flex;align-items:flex-start;gap:6px;margin:0;font-size:10.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-audit-note svg{flex:none;margin-top:2px}
.dra-audit-note span{min-width:0}
.dra-audit-stats .is-fail{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,var(--dsw-alias-border-l1))}
.dra-audit-brute-warning{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 46%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1))}
.dra-audit-row-actions{display:flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.dra-audit-failures{margin-top:12px;padding:12px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dra-audit-failures-head{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-primary);margin-bottom:8px}
.dra-audit-failures-head svg{color:var(--dsw-alias-state-warn-primary)}
.dra-audit-failcount{margin-left:auto;padding:2px 7px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-error-primary);font-size:10px;font-weight:500}
.dra-audit-failure-empty{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dra-audit-failure-list{display:grid;gap:7px}
.dra-audit-failure{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dra-audit-failure.is-suspicious{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 5%,var(--dsw-alias-bg-layer-2))}
.dra-audit-failure-main{min-width:0;flex:1}
.dra-audit-failure-title{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:11.5px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dra-audit-failure-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;margin-top:4px;font-size:10px;color:var(--dsw-alias-label-secondary)}
.dra-audit-failure-meta code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;color:var(--dsw-alias-label-primary)}
.dra-audit-failnote,.dra-audit-retention{margin-top:7px!important;font-size:10px!important}
@media (max-width:560px){.dra-audit-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.dra-audit-device-head{flex-wrap:wrap}.dra-audit-row-actions{margin-left:44px}}
.dra-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.dra-metric{padding:11px 12px;border-radius:12px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);min-width:0}
.dra-metric-key{font-size:11px;color:var(--dsw-alias-label-secondary);margin-bottom:6px}
.dra-metric-val{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;line-height:1.35}
.dra-metric-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dra-metric-dot.ok{background:var(--dsw-alias-state-success-primary)}
.dra-metric-dot.warn{background:var(--dsw-alias-state-warn-primary)}
.dra-metric-dot.err{background:var(--dsw-alias-state-error-primary)}
.dra-metric-sub{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:4px;line-height:1.45;overflow-wrap:anywhere}
.dra-current-entry{margin-top:12px;padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--dsw-alias-bg-layer-2)}
.dra-current-entry-main{min-width:0}
.dra-current-url{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:13px;font-weight:500;margin-top:3px}
.dra-current-url code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;overflow-wrap:anywhere}
.dra-meta-list{display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:13px;padding-top:13px;border-top:1px solid var(--dsw-alias-border-l1);font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dra-meta-item b{font-weight:500;color:var(--dsw-alias-label-primary);margin-left:4px}
.dra-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}
.dra-notes{margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-notes div+div{margin-top:3px}
.dra-rotate{margin-top:14px;padding:14px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dra-rotate-desc{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:5px 0 12px}
.dra-rotate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dra-rotate-actions{display:flex;gap:8px;margin-top:12px}
.dra-empty{padding:6px 0 2px;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-loading{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--dsw-alias-label-secondary);font-size:13px}
.dra-big-spin{width:24px;height:24px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite}
.dra-load-error{max-width:420px;margin:60px auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
.dra-load-error-icon{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 11%,transparent);color:var(--dsw-alias-state-error-primary)}
.dra-load-error-title{font-size:15px;font-weight:500}
.dra-load-error-text{font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.65;margin-bottom:6px}
.dra-preview{position:sticky;top:24px;padding:18px 18px 16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:18px;min-width:0}
.dra-preview-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.dra-preview-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:500}
.dra-preview-title svg{color:var(--dsw-alias-brand-primary)}
.dra-live{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:500;color:var(--dsw-alias-state-success-primary);white-space:nowrap}
.dra-live .dra-dot{width:5px;height:5px;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 15%,transparent);animation:draBlink 2.4s ease-in-out infinite}
.dra-devices{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:17px}
.dra-device{height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,color .15s}
.dra-device:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.dra-device[aria-pressed="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l2));color:var(--dsw-alias-label-primary);font-weight:500}
.dra-phone-stage{position:relative;margin:0 auto 12px}
.dra-phone-frame{position:absolute;top:0;left:0;transform-origin:top left;background:linear-gradient(145deg,#202630,#080a0f 52%,#171c25);box-shadow:0 24px 46px rgba(0,0,0,.32),inset 0 0 0 1.5px rgba(255,255,255,.11),inset 0 0 0 4px #0b0d12;box-sizing:border-box}
.dra-phone-screen{width:100%;height:100%;overflow:hidden;position:relative;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);display:flex;flex-direction:column}
.dra-phone-cutout{position:absolute;z-index:5;background:#05070b;pointer-events:none}
.dra-phone-cutout.island{top:11px;left:50%;transform:translateX(-50%);width:104px;height:30px;border-radius:18px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.04),0 1px 3px rgba(0,0,0,.55)}
.dra-phone-cutout.notch{top:0;left:50%;transform:translateX(-50%);width:120px;height:23px;border-radius:0 0 15px 15px}
.dra-phone-cutout.punch{top:12px;left:50%;transform:translateX(-50%);width:11px;height:11px;border-radius:50%;box-shadow:inset 0 0 0 2px #0d1520,0 0 0 1px rgba(255,255,255,.05)}
/* 挖孔/灵动岛内的镜头：深蓝镜片渐变 + 左上高光点，模拟真实前摄反光 */
.dra-phone-lens{position:absolute;top:50%;translate:0 -50%;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#28345c 0%,#0c1226 46%,#04060d 78%);box-shadow:inset 0 0 1.5px rgba(120,160,255,.5)}
.dra-phone-lens::after{content:"";position:absolute;top:1.5px;left:2px;width:2px;height:2px;border-radius:50%;background:rgba(170,200,255,.45)}
.dra-phone-cutout.island .dra-phone-lens{right:6px}
.dra-phone-cutout.punch .dra-phone-lens{inset:0;top:auto;translate:none;width:100%;height:100%;border-radius:50%}
.dra-phone-cutout.punch .dra-phone-lens::after{top:2px;left:2.6px;width:1.8px;height:1.8px}
/* 灵动岛左侧的听筒网罩 */
.dra-phone-speaker{position:absolute;top:50%;left:10px;translate:0 -50%;width:34px;height:3px;border-radius:2px;background:rgba(255,255,255,.045);box-shadow:inset 0 .5px 1px rgba(0,0,0,.8)}
/* 生图机壳的内圈黑边：金属外框与真实屏幕之间的连续黑环，白色内容下也能读出完整轮廓；不拦截事件 */
.dra-phone-bezel{position:absolute;z-index:3;pointer-events:none;border:3px solid #05070b;box-sizing:border-box;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06),0 0 0 1px rgba(0,0,0,.55)}
/* 屏幕玻璃：极淡斜向反光 + 顶部弧边高光，不拦截事件 */
.dra-phone-glass{position:absolute;inset:0;z-index:6;pointer-events:none;border-radius:inherit;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.045) 45%,rgba(255,255,255,.015) 49%,transparent 54%),linear-gradient(180deg,rgba(255,255,255,.05) 0,transparent 2.5%)}
@media (prefers-color-scheme:dark){.dra-phone-glass{background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.03) 45%,transparent 54%),linear-gradient(180deg,rgba(255,255,255,.04) 0,transparent 2.5%)}}
.dra-pv-status{height:44px;flex:none;padding:0 22px;display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:500;line-height:1;position:relative;z-index:4}
.dra-pv-status.notch{padding-top:3px}
.dra-pv-signal{display:flex;align-items:center;gap:4px}
.dra-pv-bars{display:flex;align-items:flex-end;gap:1.6px;height:10px}
.dra-pv-bars i{display:block;width:2.6px;border-radius:1px;background:var(--dsw-alias-label-primary)}
.dra-pv-bars i:nth-child(1){height:4px}.dra-pv-bars i:nth-child(2){height:6px}.dra-pv-bars i:nth-child(3){height:8px}.dra-pv-bars i:nth-child(4){height:10px}
.dra-pv-battery{width:20px;height:10px;border:1.3px solid var(--dsw-alias-label-primary);border-radius:3px;position:relative;margin-left:2px;opacity:.9}
.dra-pv-battery::before{content:"";position:absolute;left:1.5px;top:1.5px;bottom:1.5px;width:12px;border-radius:1px;background:var(--dsw-alias-label-primary)}
.dra-pv-battery::after{content:"";position:absolute;right:-3.5px;top:2.5px;width:2px;height:3px;border-radius:0 1px 1px 0;background:var(--dsw-alias-label-primary);opacity:.65}
.dra-pv-browser{flex:none;height:30px;margin:0 13px 7px;padding:0 11px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);min-width:0}
.dra-pv-browser svg{flex:none}
.dra-pv-url{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:-.01em}
.dra-pv-view{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
.dra-pv-home{flex:1;min-height:0;display:flex;flex-direction:column;padding:5px 18px 10px;background:radial-gradient(circle at 86% 0%,color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent),transparent 52%),var(--dsw-alias-bg-base);overflow:hidden}
.dra-pv-appbar{height:40px;flex:none;display:flex;align-items:center;gap:9px}
.dra-pv-mini-mark{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2563eb,#0ea5e9);flex:none}
.dra-pv-appname{font-size:12.5px;font-weight:500;flex:1;letter-spacing:-.01em}
.dra-pv-online{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:500;color:var(--dsw-alias-state-success-primary)}
.dra-pv-online i{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent)}
.dra-pv-hero{flex:1;display:flex;flex-direction:column;justify-content:center;padding:8px 1px 14px;min-height:0}
.dra-pv-connected{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;padding:5px 9px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);color:var(--dsw-alias-state-success-primary);font-size:10.5px;font-weight:500}
.dra-pv-connected svg{display:block}
.dra-pv-headline{font-size:25px;line-height:1.32;font-weight:500;letter-spacing:-.025em;margin:13px 0 8px}
.dra-pv-subhead{font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0;max-width:275px}
.dra-pv-suggestions{display:flex;gap:7px;margin-top:16px}
.dra-pv-chip{padding:7px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:11px;font-weight:500;color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px}
.dra-pv-chip svg{color:var(--dsw-alias-brand-primary)}
.dra-pv-composer{flex:none;height:50px;border-radius:18px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);display:flex;align-items:center;justify-content:space-between;padding:0 7px 0 14px;box-shadow:0 6px 18px rgba(0,0,0,.08);margin-bottom:8px}
.dra-pv-composer span{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dra-pv-send{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dra-pv-homebar{width:92px;height:4px;border-radius:4px;background:var(--dsw-alias-label-primary);opacity:.24;margin:0 auto;flex:none}
.dra-pv-home.is-compact{padding-top:0;padding-bottom:8px}
.dra-pv-home.is-compact .dra-pv-hero{padding-top:2px;padding-bottom:10px}
.dra-pv-home.is-compact .dra-pv-headline{font-size:21px;margin-top:10px}
.dra-pv-home.is-compact .dra-pv-subhead{font-size:11.5px;line-height:1.55}
.dra-pv-home.is-compact .dra-pv-suggestions{margin-top:11px}
.dra-pv-home.is-compact .dra-pv-composer{height:45px;margin-bottom:7px}
.dra-pv-login-bg{position:absolute;inset:0;opacity:.24;filter:blur(.4px);pointer-events:none;overflow:hidden}
.dra-pv-auth{position:relative;z-index:1;margin:auto;width:calc(100% - 34px);padding:20px 18px 17px;border-radius:18px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-overlay);box-shadow:0 18px 42px rgba(0,0,0,.22);text-align:center}
.dra-pv-auth-icon{width:42px;height:42px;border-radius:13px;margin:0 auto 10px;display:grid;place-items:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-pv-auth-title{font-size:17px;font-weight:500;line-height:1.3;margin:0}
.dra-pv-auth-sub{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin:4px 0 3px}
.dra-pv-auth-origin{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 auto 4px;max-width:250px}
.dra-pv-auth-field{text-align:left;margin-top:10px}
.dra-pv-auth-label{font-size:10px;line-height:1.3;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-pv-auth-value{height:35px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);display:flex;align-items:center;padding:0 10px;font-size:12px;color:var(--dsw-alias-label-primary);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.dra-pv-auth-value.is-placeholder{color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-pv-auth-value.is-bullets{letter-spacing:.12em;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dra-pv-auth-btn{height:38px;border-radius:10px;margin-top:14px;display:flex;align-items:center;justify-content:center;gap:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:12px;font-weight:500;opacity:.72}
.dra-pv-auth-note{margin-top:11px;display:flex;align-items:center;justify-content:center;gap:5px;font-size:10px;line-height:1.4;color:var(--dsw-alias-state-warn-primary)}
.dra-pv-auth-note.secure{color:var(--dsw-alias-state-success-primary)}
.dra-pv-pending{align-self:center;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:10px;font-weight:500;margin:8px auto 0}
.dra-pv-busy{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px 28px;text-align:center;background:radial-gradient(circle at 50% 32%,color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent),transparent 55%),var(--dsw-alias-bg-base)}
.dra-pv-busy .dra-mark{width:58px;height:58px;border-radius:18px;animation:draPulse 1.8s ease-in-out infinite}
.dra-pv-busy-title{font-size:16px;font-weight:500;margin:18px 0 6px}
.dra-pv-busy-desc{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0}
.dra-pv-progress{width:100%;height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;margin-top:20px}
.dra-pv-progress span{display:block;width:42%;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--dsw-alias-brand-primary),var(--dsw-alias-state-success-primary));animation:draSlide 1.4s ease-in-out infinite}
.dra-pv-busy-steps{width:100%;margin-top:16px;display:grid;gap:7px;text-align:left;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dra-pv-busy-steps span{display:flex;align-items:center;gap:7px}
.dra-pv-busy-steps i{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);flex:none}
.dra-pv-offline{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px 32px;text-align:center;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--dsw-alias-state-warn-primary) 11%,transparent),transparent 55%),var(--dsw-alias-bg-base)}
.dra-pv-offline-icon{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-pv-offline-title{font-size:16px;font-weight:500;margin:16px 0 6px}
.dra-pv-offline-desc{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0}
.dra-preview-meta{text-align:center}
.dra-preview-device{font-size:12px;font-weight:500}
.dra-preview-device span{font-weight:400;color:var(--dsw-alias-label-secondary);margin-left:5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px}
.dra-preview-caption{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:5px auto 0;max-width:290px}
.dra-footnote{font-size:11px;line-height:1.65;color:var(--dsw-alias-label-secondary);padding:0 3px}
.dra-phone-screen button,.dra-phone-screen input{font-family:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.dra-pv-mini-mark{border:0;padding:0;cursor:pointer;flex:none}
.dra-pv-online{border:0;background:transparent;padding:3px 2px;cursor:pointer;font:inherit}
.dra-pv-connected{border:0;cursor:pointer;font:inherit;transition:background .15s,transform .1s}
.dra-pv-connected:hover{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 17%,transparent)}
.dra-pv-chip{cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary);transition:border-color .15s,background .15s,transform .1s}
.dra-pv-chip:hover,.dra-pv-chip:active{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.dra-pv-chip:active,.dra-pv-auth-btn:active:not(:disabled),.dra-pv-send:active:not(:disabled),.dra-pv-connected:active,.dra-pv-sheet-open:active{transform:scale(.97)}
.dra-pv-composer-input{flex:1;min-width:0;height:100%;border:0;background:transparent;outline:none;font-size:12px;color:var(--dsw-alias-label-primary);padding:0 6px 0 0}
.dra-pv-composer-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:1}
.dra-pv-send{border:0;padding:0;cursor:pointer;transition:transform .1s,opacity .15s}
.dra-pv-send:disabled{opacity:.55;cursor:default}
.dra-pv-send svg{display:block}
.dra-pv-auth-btn{border:0;cursor:pointer;font:inherit;width:100%;transition:opacity .15s,transform .1s,background .15s}
.dra-pv-auth-btn:hover:not(:disabled){opacity:1}
.dra-pv-auth-btn:disabled{opacity:.55;cursor:default}
.dra-pv-auth-btn svg,.dra-pv-online svg,.dra-pv-connected svg,.dra-pv-chip svg,.dra-pv-mini-mark svg{display:block}
.dra-pv-input{width:100%;outline:none;font:inherit;padding:0 10px;color:var(--dsw-alias-label-primary);transition:border-color .15s,box-shadow .15s}
.dra-pv-input::placeholder{color:var(--dsw-alias-label-secondary);font-size:10.5px;opacity:1}
.dra-pv-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.dra-phone-screen button:focus-visible,.dra-phone-screen input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-pv-offline-action{height:34px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 14px;margin-top:16px;cursor:pointer;transition:transform .1s,background .15s}
.dra-pv-offline-action:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,var(--dsw-alias-bg-layer-1))}
.dra-pv-offline-action:active:not(:disabled){transform:scale(.97)}
.dra-pv-offline-action:disabled{opacity:.55;cursor:default}
.dra-pv-offline-action svg{display:block}
.dra-pv-chat{flex:1;min-height:0;display:flex;flex-direction:column;padding:5px 14px 9px;background:radial-gradient(circle at 86% 0%,color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent),transparent 48%),var(--dsw-alias-bg-base);overflow:hidden}
.dra-pv-chat .dra-pv-appbar{padding:0 2px}
.dra-pv-back{width:30px;height:30px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);display:grid;place-items:center;padding:0;cursor:pointer;flex:none}
.dra-pv-back:hover{border-color:var(--dsw-alias-border-l2)}
.dra-pv-thread{flex:1;min-height:0;overflow-y:auto;padding:10px 2px 12px;display:flex;flex-direction:column;gap:9px;scrollbar-width:thin}
.dra-pv-thread::-webkit-scrollbar{width:4px}
.dra-pv-thread::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:4px}
.dra-pv-bubble{max-width:86%;padding:9px 11px;border-radius:15px;font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
.dra-pv-bubble.user{align-self:flex-end;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-bottom-right-radius:5px}
.dra-pv-bubble.assistant{align-self:flex-start;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary);border-bottom-left-radius:5px}
.dra-pv-chat-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px 22px;min-height:0}
.dra-pv-chat-empty-icon{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,var(--dsw-alias-bg-layer-2));margin-bottom:13px}
.dra-pv-chat-empty-title{font-size:18px;line-height:1.35;font-weight:500;letter-spacing:-.02em;margin:0 0 7px}
.dra-pv-chat-empty-desc{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:0}
.dra-pv-demo-strip{display:flex;align-items:center;justify-content:center;gap:5px;font-size:9.5px;line-height:1.35;color:var(--dsw-alias-label-secondary);margin:0 2px 7px;text-align:center}
.dra-pv-demo-strip svg{flex:none;color:var(--dsw-alias-state-warn-primary)}
.dra-pv-sheet-backdrop{position:absolute;inset:0;z-index:20;border:0;padding:0;margin:0;background:rgba(0,0,0,.28);cursor:pointer;display:block}
.dra-pv-sheet{position:absolute;left:0;right:0;bottom:0;z-index:21;border-radius:22px 22px 0 0;border:1px solid var(--dsw-alias-border-l2);border-bottom:0;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);padding:15px 16px 18px;box-shadow:0 -14px 38px rgba(0,0,0,.24)}
.dra-pv-sheet-grip{width:34px;height:4px;border-radius:4px;background:var(--dsw-alias-border-l2);margin:0 auto 12px}
.dra-pv-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px}
.dra-pv-sheet-title{font-size:14px;font-weight:500}
.dra-pv-sheet-close{width:28px;height:28px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);display:grid;place-items:center;padding:0;cursor:pointer}
.dra-pv-sheet-close:hover{color:var(--dsw-alias-label-primary)}
.dra-pv-sheet-row{padding:8px 0;border-top:1px solid var(--dsw-alias-border-l1);display:flex;justify-content:space-between;gap:12px;font-size:11px;line-height:1.45}
.dra-pv-sheet-row span:first-child{color:var(--dsw-alias-label-secondary);flex:none}
.dra-pv-sheet-row code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;text-align:right;overflow-wrap:anywhere;min-width:0}
.dra-pv-sheet-note{font-size:10.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin:8px 0 12px}
.dra-pv-sheet-open{height:38px;border-radius:10px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:12px;font-weight:500;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:6px;transition:transform .1s,opacity .15s}
.dra-pv-sheet-open:hover{opacity:.9}
.dra-pv-sheet-open svg{display:block}
/* 三台 2026 旗舰样本：按各自 OS 的外观、状态栏与壁纸分别渲染。 */
.dra-preview-device{font-size:12.5px;font-weight:600;letter-spacing:-.01em}
.dra-preview-os{font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin-top:2px;font-variant-numeric:tabular-nums}
.dra-phone-frame::before,.dra-phone-frame::after{content:"";position:absolute;width:3px;border-radius:3px;background:rgba(255,255,255,.14);pointer-events:none}
.dra-phone-frame.os-ios{font-family:-apple-system,"SF Pro Text","Segoe UI",sans-serif;background:linear-gradient(145deg,#a99c8f 0%,#413b34 20%,#1c1a19 47%,#0e0d0f 54%,#2c2823 78%,#8a7d70 100%);box-shadow:0 28px 54px rgba(0,0,0,.4),0 5px 12px rgba(0,0,0,.26),inset 0 0 0 1px rgba(255,255,255,.26),inset 0 0 0 2.5px #0c0b0d}
.dra-phone-frame.os-ios::before{left:-2px;top:128px;height:44px;box-shadow:0 64px 0 rgba(255,255,255,.1)}
.dra-phone-frame.os-ios::after{right:-2px;top:172px;height:94px}
.dra-phone-frame.os-android{font-family:"MiSans","Segoe UI",sans-serif;background:linear-gradient(145deg,#c6d3e3 0%,#4a607a 19%,#1d2c42 46%,#0a1120 54%,#31507a 79%,#9db0c6 100%);box-shadow:0 28px 54px rgba(12,26,46,.36),0 5px 12px rgba(0,0,0,.24),inset 0 0 0 1px rgba(255,255,255,.34),inset 0 0 0 2.5px #101a2a}
.dra-phone-frame.os-android::before{left:-2px;top:148px;height:70px}
.dra-phone-frame.os-android::after{right:-2px;top:138px;height:52px;box-shadow:0 66px 0 rgba(255,255,255,.12)}
.dra-phone-frame.os-harmony{font-family:"HarmonyOS Sans SC","Microsoft YaHei",sans-serif;background:linear-gradient(145deg,#d8b4a7 0%,#634748 19%,#2c1c24 46%,#120b10 54%,#4a2c30 79%,#b38d7f 100%);box-shadow:0 28px 54px rgba(40,12,20,.4),0 5px 12px rgba(0,0,0,.26),inset 0 0 0 1px rgba(255,255,255,.3),inset 0 0 0 2.5px #1b1015}
.dra-phone-frame.os-harmony::before{left:-2px;top:138px;height:78px}
.dra-phone-frame.os-harmony::after{right:-2px;top:146px;height:64px}
/* 钛/金属中框细节：iOS 天线带两条 1px 亮线；统一外圈黑描边（内圈黑边由各 os 规则收窄为 2.5px，露出金属环） */
.dra-phone-frame.os-ios{background-image:linear-gradient(90deg,transparent 17.6%,rgba(255,255,255,.26) 17.75%,transparent 17.9%),linear-gradient(90deg,transparent 82.1%,rgba(255,255,255,.26) 82.25%,transparent 82.4%),linear-gradient(145deg,#a99c8f 0%,#413b34 20%,#1c1a19 55%,#4a443c 100%)}
.dra-phone-frame.os-ios,.dra-phone-frame.os-android,.dra-phone-frame.os-harmony{box-shadow:0 24px 46px rgba(0,0,0,.32),0 5px 12px rgba(0,0,0,.24),inset 0 0 0 1px rgba(255,255,255,.28),inset 0 0 0 2.5px #0b0d12,0 0 0 1px rgba(0,0,0,.45)}
/* 生图真机机壳：透明底 WebP 铺满外框，真实 UI 覆盖量取好的内屏窗口；外壳侧键/天线来自图片，隐藏 CSS 伪元素。 */
.dra-phone-frame.has-shell{background:none;box-shadow:0 26px 46px rgba(8,16,40,.3),0 8px 16px rgba(8,16,40,.18),0 0 0 1px rgba(8,16,40,.38)}
.dra-phone-frame.has-shell::before,.dra-phone-frame.has-shell::after{display:none}
.dra-phone-shell{position:absolute;inset:0;z-index:1;display:block;width:100%;height:100%;object-fit:fill;pointer-events:none;user-select:none;-webkit-user-drag:none}
.dra-phone-screen{position:relative;z-index:2}
/* 状态栏：iOS 时间 semibold；三系统手势条宽窄/透明度不同 */
.dra-phone-frame.os-ios .dra-pv-time{font-weight:600;letter-spacing:.005em}
.dra-phone-frame.os-ios .dra-pv-homebar{width:112px;height:4.5px;opacity:.3}
.dra-phone-frame.os-android .dra-pv-homebar{width:96px;height:4px;opacity:.26}
.dra-phone-frame.os-harmony .dra-pv-homebar{width:126px;height:5px;opacity:.24}
.dra-phone-frame.os-ios .dra-phone-screen{background:linear-gradient(165deg,color-mix(in srgb,var(--dsw-alias-bg-base) 82%,#93c5fd 18%),var(--dsw-alias-bg-base) 48%,color-mix(in srgb,var(--dsw-alias-bg-base) 90%,#c4b5fd 10%))}
.dra-phone-frame.os-android .dra-phone-screen{background:linear-gradient(165deg,color-mix(in srgb,var(--dsw-alias-bg-base) 85%,#fb923c 15%),var(--dsw-alias-bg-base) 50%,color-mix(in srgb,var(--dsw-alias-bg-base) 91%,#38bdf8 9%))}
.dra-phone-frame.os-harmony .dra-phone-screen{background:linear-gradient(165deg,color-mix(in srgb,var(--dsw-alias-bg-base) 86%,#fb7185 14%),var(--dsw-alias-bg-base) 50%,color-mix(in srgb,var(--dsw-alias-bg-base) 91%,#22d3ee 9%))}
.dra-phone-frame.os-ios .dra-pv-home{background:radial-gradient(circle at 16% 0%,color-mix(in srgb,#93c5fd 22%,transparent),transparent 46%),radial-gradient(circle at 88% 8%,color-mix(in srgb,#c4b5fd 20%,transparent),transparent 46%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-android .dra-pv-home{background:radial-gradient(circle at 12% 2%,color-mix(in srgb,#fb923c 22%,transparent),transparent 48%),radial-gradient(circle at 92% 14%,color-mix(in srgb,#38bdf8 17%,transparent),transparent 46%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-harmony .dra-pv-home{background:radial-gradient(circle at 86% 0%,color-mix(in srgb,#fb7185 19%,transparent),transparent 48%),radial-gradient(circle at 12% 12%,color-mix(in srgb,#22d3ee 15%,transparent),transparent 48%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-ios .dra-pv-chat{background:radial-gradient(circle at 86% 0%,color-mix(in srgb,#93c5fd 15%,transparent),transparent 48%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-android .dra-pv-chat{background:radial-gradient(circle at 14% 0%,color-mix(in srgb,#fb923c 14%,transparent),transparent 48%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-harmony .dra-pv-chat{background:radial-gradient(circle at 86% 0%,color-mix(in srgb,#fb7185 13%,transparent),transparent 48%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-ios .dra-pv-offline{background:radial-gradient(circle at 50% 32%,color-mix(in srgb,#93c5fd 12%,transparent),transparent 56%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-android .dra-pv-offline{background:radial-gradient(circle at 50% 32%,color-mix(in srgb,#fb923c 12%,transparent),transparent 56%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-harmony .dra-pv-offline{background:radial-gradient(circle at 50% 32%,color-mix(in srgb,#fb7185 11%,transparent),transparent 56%),var(--dsw-alias-bg-base)}
.dra-phone-frame.os-ios .dra-pv-status{padding:0 30px;font-variant-numeric:tabular-nums}
.dra-phone-frame.os-android .dra-pv-status{padding:0 24px 0 22px;font-size:12px;font-weight:600}
.dra-phone-frame.os-harmony .dra-pv-status{padding:0 19px 0 24px;font-size:12px;font-weight:600}
.dra-pv-network{font-size:8.5px;font-weight:800;letter-spacing:-.04em;line-height:1}
.dra-pv-battnum{font-size:9px;font-weight:600;font-variant-numeric:tabular-nums}
.dra-pv-signal svg{display:block}
.dra-phone-frame.os-android .dra-pv-bars i{border-radius:2px 2px 1px 1px}
.dra-phone-frame.os-harmony .dra-pv-battery{border-radius:4px;width:22px;height:11px}
.dra-phone-frame.os-harmony .dra-pv-battery::before{background:#f472b6}
.dra-pv-browser.os-ios{height:29px;margin:0 19px 8px;padding:0 12px;justify-content:center;border-radius:999px;border-color:color-mix(in srgb,#93c5fd 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#93c5fd 9%,var(--dsw-alias-bg-layer-2));font-size:10px;letter-spacing:-.01em}
.dra-pv-browser.os-android{height:34px;margin:0 15px 8px;padding:0 14px;border-radius:13px;border-color:color-mix(in srgb,#fb923c 17%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#fb923c 6%,var(--dsw-alias-bg-layer-2));font-size:11px}
.dra-pv-browser.os-harmony{height:32px;margin:0 15px 8px;padding:0 14px;border-radius:16px;border-color:color-mix(in srgb,#fb7185 18%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#fb7185 6%,var(--dsw-alias-bg-layer-2));font-size:10.5px}
.dra-pv-browser.is-action{cursor:pointer;font-family:inherit;transition:border-color .15s,background .15s}
.dra-pv-browser.is-action:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l2))}
.dra-pv-browser.is-action:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-pv-live-wrap{position:relative;background:var(--dsw-alias-bg-base)}
.dra-pv-live-frame{display:block;width:100%;height:100%;flex:1 1 0;min-height:0;border:0;background:var(--dsw-alias-bg-base)}
.dra-pv-live-loading{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;gap:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:12px;pointer-events:none}
.dra-pv-login-bg{opacity:1;filter:none;background:radial-gradient(circle at 18% 12%,color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent),transparent 46%),radial-gradient(circle at 84% 78%,color-mix(in srgb,#a78bfa 13%,transparent),transparent 48%)}
.dra-phone-frame.os-ios .dra-pv-homebar{width:132px;height:4px;opacity:.5}
.dra-phone-frame.os-android .dra-pv-homebar{width:86px;height:3px;opacity:.36}
.dra-phone-frame.os-harmony .dra-pv-homebar{width:106px;height:3px;opacity:.4}
.dra-pv-globalbar{position:absolute;left:0;right:0;bottom:9px;z-index:6;display:flex;justify-content:center;pointer-events:none}
.dra-pv-globalbar .dra-pv-homebar{margin:0}
.dra-devices{gap:5px;margin-bottom:15px}
.dra-device{padding:0 8px;font-size:10.5px}
.dra-detect{margin:0 0 18px;padding:12px 13px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:13px;background:var(--dsw-alias-bg-layer-2)}
.dra-detect-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.dra-detect-title{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:500}
.dra-detect-title svg{color:var(--dsw-alias-brand-primary)}
.dra-detect-state{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-detect-spin{width:12px;height:12px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite}
.dra-detect-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dra-detect-item{padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);min-width:0}
.dra-detect-key{font-size:10.5px;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-detect-val{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:500;line-height:1.4;min-width:0}
.dra-detect-val span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dra-detect-sub{font-size:10px;line-height:1.4;color:var(--dsw-alias-label-secondary);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dra-detect-hint{display:flex;align-items:flex-start;gap:6px;margin-top:9px;font-size:11px;line-height:1.55;color:var(--dsw-alias-state-warn-primary)}
.dra-detect-hint svg{flex:none;margin-top:1px}
.dra-advanced[hidden]{display:none!important}
.dra-disclosure-row{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:10px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-disclosure-btn{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;padding:3px 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:400;cursor:pointer;transition:color .15s}
.dra-disclosure-btn:hover{color:var(--dsw-alias-label-primary)}
.dra-disclosure-btn:focus-visible,.dra-edit-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-disclosure-btn svg:last-child,.dra-edit-toggle svg:last-child{transition:transform .15s}
.dra-disclosure-btn.is-open svg:last-child,.dra-edit-toggle.is-open svg:last-child{transform:rotate(180deg)}
.dra-requirements{display:flex;align-items:flex-start;gap:8px;margin:0 2px 12px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65}
.dra-requirements svg{flex:none;margin-top:2px;color:var(--dsw-alias-brand-primary)}
.dra-edit-disclosure{margin-top:12px}
.dra-edit-toggle{width:100%;justify-content:center;gap:7px}
.dra-edit-disclosure .dra-form-card{margin-top:12px}
.dra-detect-compact .dra-detect-head{margin-bottom:0}
.dra-detect-compact .dra-detect-hint{margin-top:0;align-items:center;color:var(--dsw-alias-label-secondary)}
.dra-detect-summary{display:flex;align-items:center;gap:7px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.dra-detect-summary svg{flex:none}
.dra-detect-summary.is-ready{color:var(--dsw-alias-state-success-primary)}
.dra-audit-review{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px 14px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 6%,var(--dsw-alias-bg-layer-1));margin-bottom:12px}
.dra-audit-review .dra-audit-warning-copy{align-items:center;color:var(--dsw-alias-label-primary);font-size:11.5px}
.dra-audit-review .dra-audit-warning-copy svg{color:var(--dsw-alias-state-warn-primary);margin-top:0}
.dra-http-warning{margin:10px 0 0;padding:9px 12px}
.dra-http-warning .dra-audit-warning-copy{color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-http-warning .dra-audit-warning-copy svg{align-self:flex-start;margin-top:2px}
.dra-audit-device{padding:10px 12px}
.dra-audit-device.is-new{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.dra-audit-device.is-new.is-online{border-left-color:var(--dsw-alias-state-success-primary)}
.dra-audit-device-head{align-items:center}
.dra-audit-avatar{width:32px;height:32px;border-radius:9px}
.dra-audit-name-row{display:flex;align-items:center;flex-wrap:wrap;gap:5px 7px}
.dra-audit-summary{display:flex;align-items:center;flex-wrap:wrap;gap:3px 14px;margin:7px 0 0 42px;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.5;font-variant-numeric:tabular-nums}
.dra-audit-summary code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary)}
.dra-audit-list{gap:8px;margin-bottom:10px}
.dra-audit-failures{margin-top:10px;padding:0;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.dra-audit-failures>summary{display:flex;align-items:center;flex-wrap:wrap;gap:5px 8px;padding:10px 12px;cursor:pointer;list-style:none;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dra-audit-failures>summary::-webkit-details-marker{display:none}
.dra-audit-failures>summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;border-radius:12px}
.dra-audit-failures>summary>svg:first-child{color:var(--dsw-alias-state-success-primary);flex:none}
.dra-audit-fail-summary strong{font-weight:500;color:var(--dsw-alias-label-primary)}
.dra-audit-fail-blocked{color:var(--dsw-alias-label-secondary)}
.dra-audit-fail-sources{padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:10px}
.dra-audit-fail-chevron{display:inline-flex;margin-left:auto;transition:transform .15s}
.dra-audit-failures[open] .dra-audit-fail-chevron{transform:rotate(180deg)}
.dra-audit-failures[open]>summary{border-bottom:1px solid var(--dsw-alias-border-l1)}
.dra-audit-failures .dra-audit-failnote{padding:8px 12px 2px;margin:0!important}
.dra-audit-failures .dra-audit-failure-list{padding:7px 12px 4px;gap:5px}
.dra-audit-failure{padding:7px 9px;gap:8px}
.dra-audit-failure-main{display:flex;flex-direction:column;gap:1px}
.dra-audit-failure-title{font-size:11px;line-height:1.45}
.dra-audit-failure-meta{margin-top:1px;font-size:10px;line-height:1.4}
.dra-audit-more-failures{padding:5px 12px 8px;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.5}
.dra-audit-about{margin-top:8px;padding:0 2px}
.dra-audit-about>summary{padding:4px 0;cursor:pointer;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dra-audit-about>summary:hover{color:var(--dsw-alias-label-primary)}
.dra-audit-about .dra-audit-note{margin-top:6px!important}
@keyframes draSpin{to{transform:rotate(360deg)}}
@keyframes draPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.94);opacity:.82}}
@keyframes draSlide{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
@keyframes draBlink{0%,100%{opacity:1}50%{opacity:.45}}
@media (max-width:1080px){.dra-layout{grid-template-columns:minmax(0,1fr) 310px;gap:20px}.dra-preview{padding-left:14px;padding-right:14px}.dra-guide{grid-template-columns:1fr;gap:12px}.dra-guide-label{border-right:0;padding-right:0;align-self:auto;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1)}}
@media (max-width:860px){.dra-layout{grid-template-columns:minmax(0,1fr)}.dra-preview{position:static;order:2}.dra-main{order:1}.dra-head{flex-direction:column;gap:14px}.dra-head-side{padding-top:0}.dra-steps{grid-template-columns:1fr;gap:11px}.dra-guide{grid-template-columns:1fr}.dra-form-foot{flex-direction:column;align-items:stretch}.dra-security-note{max-width:none}.dra-form-foot .dra-btn{align-self:flex-start}.dra-metrics{grid-template-columns:1fr}.dra-result-grid{grid-template-columns:1fr}.dra-rotate-grid{grid-template-columns:1fr}}
@media (max-width:560px){.dra-detect-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dra-shell{padding:18px 14px 48px}.dra-title{font-size:24px}.dra-fields{grid-template-columns:1fr}.dra-field.span2{grid-column:auto}.dra-head-main{gap:12px}.dra-mark{width:42px;height:42px;border-radius:12px}.dra-current-entry{flex-direction:column;align-items:flex-start}.dra-guide{padding:14px}.dra-form-card,.dra-current{padding:16px}.dra-card-head{flex-direction:column}.dra-btn{width:100%}.dra-actions .dra-btn{width:auto;flex:1 1 auto}.dra-icon-btn{width:32px}.dra-preview{padding:16px 10px}.dra-devices{gap:5px}.dra-device{padding:0 8px;font-size:10.5px}}
@media (prefers-reduced-motion:reduce){.dra-spin,.dra-live .dra-dot,.dra-pv-busy .dra-mark,.dra-pv-progress span{animation:none}}
`

    function cx(...parts) {
      return parts.filter(Boolean).join(' ')
    }

    function Icon({ name, size = 16 }) {
      const paths = ICONS[name] || ICONS.info
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        ...paths.map((d, index) => h('path', { key: index, d })),
      )
    }

    function formatTime(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      return date.toLocaleString(undefined, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    }

    async function copyToClipboard(text) {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text)
          return true
        } catch {
          // 非安全上下文可能禁用 Clipboard API，走临时选区兜底。
        }
      }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        return ok
      } catch {
        return false
      }
    }

    async function requestJson(path, init) {
      const res = await fetch(`${API_BASE}${path}`, {
        credentials: 'same-origin',
        ...init,
        headers: { ...(init?.body ? { 'content-type': 'application/json' } : {}), ...(init?.headers || {}) },
      })
      const text = await res.text()
      let body = null
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        body = null
      }
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`)
      return body
    }

    function hydrateForm(source) {
      return {
        vpsHost: source?.vpsHost || '',
        sshUser: source?.sshUser || 'root',
        sshPort: String(source?.sshPort || 22),
        sshKeyPath: source?.sshKeyPath || '',
        domain: source?.domain || '',
        passwordUser: source?.passwordUser || 'dsh',
        password: '',
      }
    }

    function PanelIcon({ size = 16 }) {
      return h(Icon, { name: 'remote', size })
    }

    function StatusPill({ t, state }) {
      let tone = 'is-idle'
      let label = t('status.idle')
      if (state?.configured) {
        if (state.tunnelAlive) {
          tone = 'is-ok'
          label = t('status.connected')
        } else if (state.autoStart === false) {
          tone = 'is-warn'
          label = t('status.autostartOff')
        } else if (state.autoReconnect) {
          tone = 'is-warn'
          label = t('status.reconnecting')
        } else {
          tone = 'is-warn'
          label = t('status.stopped')
        }
      }
      return h(
        'span',
        { className: `dra-pill ${tone}`, role: 'status' },
        h('i', { className: 'dra-dot' }),
        label,
      )
    }

    function Notice({ notice, t, onDismiss }) {
      if (!notice) return null
      const tone = notice.kind || 'info'
      const icon =
        tone === 'error' ? 'alert' : tone === 'warn' ? 'alert' : tone === 'success' ? 'checkCircle' : 'info'
      return h(
        'div',
        { className: `dra-notice is-${tone}`, role: tone === 'error' ? 'alert' : 'status' },
        h('span', { className: 'dra-notice-icon' }, h(Icon, { name: icon, size: 17 })),
        h(
          'div',
          { className: 'dra-notice-body' },
          notice.title ? h('div', { className: 'dra-notice-title' }, notice.title) : null,
          notice.message ? h('div', { className: 'dra-notice-text' }, notice.message) : null,
        ),
        onDismiss
          ? h(
              'button',
              {
                type: 'button',
                className: 'dra-notice-close',
                'aria-label': t('result.close'),
                onClick: onDismiss,
              },
              h(Icon, { name: 'close', size: 15 }),
            )
          : null,
      )
    }

    function CopyButton({ label, onCopy, copied, t }) {
      return h(
        'button',
        {
          type: 'button',
          className: 'dra-link-btn',
          onClick: onCopy,
          'aria-label': `${t('result.copy')} ${label}`,
        },
        h(Icon, { name: copied ? 'check' : 'copy', size: 13 }),
        copied ? t('result.copied') : t('result.copy'),
      )
    }

    function ResultCard({ t, success, state, trust, copied, onCopy, onDismiss }) {
      if (!success) return null
      const result = success.result || {}
      const entry = state?.entryUrl || result.entryUrl || ''
      const user = state?.passwordUser || result.loginUser || ''
      const generated = success.generatedPassword || ''
      const trusted = trust?.trusted === true
      return h(
        'section',
        { className: 'dra-result', 'aria-live': 'polite' },
        h(
          'div',
          { className: 'dra-result-head' },
          h('span', { className: 'dra-result-icon' }, h(Icon, { name: 'checkCircle', size: 19 })),
          h(
            'div',
            { className: 'dra-result-title' },
            t(
              success.kind === 'rotate'
                ? 'notice.rotateOk.title'
                : generated
                  ? 'notice.setupGenerated.title'
                  : 'notice.setupUpdated.title',
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dra-notice-close',
              'aria-label': t('result.close'),
              onClick: onDismiss,
            },
            h(Icon, { name: 'close', size: 16 }),
          ),
        ),
        h(
          'div',
          { className: 'dra-result-grid' },
          entry
            ? h(
                'div',
                { className: 'dra-result-cell span2' },
                h('div', { className: 'dra-result-key' }, t('result.entryLabel')),
                h(
                  'div',
                  { className: 'dra-result-val' },
                  h('code', null, entry),
                  h(
                    'span',
                    { style: { display: 'inline-flex', gap: '4px', flex: 'none' } },
                    h(CopyButton, {
                      label: entry,
                      onCopy: () => onCopy('entry', entry),
                      copied: copied === 'entry',
                      t,
                    }),
                    h(
                      'a',
                      { className: 'dra-link-btn', href: entry, target: '_blank', rel: 'noreferrer' },
                      t('result.open'),
                      h(Icon, { name: 'external', size: 12 }),
                    ),
                  ),
                ),
              )
            : null,
          user
            ? h(
                'div',
                { className: `dra-result-cell${generated ? '' : ' span2'}` },
                h('div', { className: 'dra-result-key' }, t('result.userLabel')),
                h('div', { className: 'dra-result-val' }, h('code', null, user)),
              )
            : null,
          generated
            ? h(
                'div',
                { className: 'dra-result-cell' },
                h('div', { className: 'dra-result-key' }, t('result.passwordLabel')),
                h(
                  'div',
                  { className: 'dra-result-val' },
                  h('code', { className: 'dra-secret' }, generated),
                  h(CopyButton, {
                    label: generated,
                    onCopy: () => onCopy('password', generated),
                    copied: copied === 'password',
                    t,
                  }),
                ),
              )
            : null,
        ),
        generated
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: 'key', size: 14 }),
              t('result.passwordOnce'),
            )
          : null,
        success.kind === 'rotate'
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: 'shield', size: 14 }),
              t('result.rotateDone'),
            )
          : null,
        success.kind !== 'rotate'
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: trusted ? 'shield' : 'alert', size: 14 }),
              trusted ? t('result.autoTrusted') : t('result.manualTrust'),
            )
          : null,
      )
    }

    function SessionsCard({ t, audit, loading, busy, onRefresh, onTrust, onForget, onDeploy, onOpenRotate }) {
      const a = audit || {}
      const devices = Array.isArray(a.devices) ? a.devices : []
      const failures = Array.isArray(a.failures) ? a.failures : []
      const working = Boolean(busy)
      const topFailures = [...failures]
        .sort(
          (left, right) =>
            Number(Boolean(right.suspicious)) - Number(Boolean(left.suspicious)) ||
            Date.parse(right.lastSeen || '') - Date.parse(left.lastSeen || ''),
        )
        .slice(0, 8)
      const formatTime = (value) => {
        const time = Date.parse(value || '')
        if (!Number.isFinite(time)) return '—'
        return new Intl.DateTimeFormat(undefined, {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(time))
      }
      const fill = (key, n) => t(key).replace('{n}', String(n))
      return h(
        'section',
        { className: 'dra-card dra-audit', 'aria-label': t('audit.title') },
        h(
          'div',
          { className: 'dra-card-head dra-audit-head' },
          h('h2', { className: 'dra-card-title' }, h(Icon, { name: 'shield', size: 16 }), t('audit.title')),
          h(
            'span',
            {
              className: cx(
                'dra-audit-state',
                a.ready ? (a.unknownCount > 0 ? 'is-warn' : 'is-ok') : 'is-idle',
              ),
            },
            h('i'),
            a.ready ? t('audit.ready') : t('audit.notReady'),
          ),
        ),
        h('p', { className: 'dra-audit-sub' }, t('audit.subtitle')),
        a.error
          ? h(
              'div',
              { className: cx('dra-audit-hint', a.needsSetup && 'is-setup') },
              h(Icon, { name: a.needsSetup ? 'info' : 'alert', size: 14 }),
              h('span', null, a.needsSetup ? t('audit.deployHint') : a.error),
            )
          : null,
        a.ready
          ? h(
              'div',
              { className: 'dra-audit-stats' },
              h('span', null, fill('audit.deviceCount', a.total || 0)),
              h('span', { className: 'is-online' }, fill('audit.onlineCount', a.onlineCount || 0)),
            )
          : null,
        a.ready && a.unknownCount > 0
          ? h(
              'div',
              { className: 'dra-audit-review', role: 'status' },
              h(
                'div',
                { className: 'dra-audit-warning-copy' },
                h(Icon, { name: 'alert', size: 14 }),
                h('span', null, fill('audit.unknownInline', a.unknownCount)),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-sm dra-btn-secondary',
                  onClick: onOpenRotate,
                  disabled: working,
                },
                h(Icon, { name: 'key', size: 13 }),
                t('audit.revoke'),
              ),
            )
          : null,
        h(
          'div',
          { className: 'dra-audit-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'dra-btn dra-btn-secondary dra-btn-sm',
              onClick: onRefresh,
              disabled: working || loading,
            },
            loading
              ? h('span', { className: 'dra-audit-spin', 'aria-hidden': true })
              : h(Icon, { name: 'refresh', size: 13 }),
            loading ? t('audit.refreshing') : t('audit.refresh'),
          ),
          a.needsSetup
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-primary dra-btn-sm',
                  onClick: onDeploy,
                  disabled: working || loading,
                },
                h(Icon, { name: 'server', size: 13 }),
                busy === 'deploy' ? t('audit.deploying') : t('audit.deploy'),
              )
            : null,
        ),
        loading && !audit
          ? h(
              'div',
              { className: 'dra-audit-empty dra-audit-loading' },
              h('span', { className: 'dra-audit-spin' }),
              t('audit.refreshing'),
            )
          : null,
        a.ready && devices.length === 0
          ? h('div', { className: 'dra-audit-empty' }, h(Icon, { name: 'phone', size: 18 }), t('audit.empty'))
          : null,
        devices.length > 0
          ? h(
              'div',
              { className: 'dra-audit-list' },
              ...devices.map((device) =>
                h(
                  'div',
                  {
                    key: device.id,
                    className: cx(
                      'dra-audit-device',
                      !device.trusted && 'is-new',
                      device.online && 'is-online',
                    ),
                  },
                  h(
                    'div',
                    { className: 'dra-audit-device-head' },
                    h('span', { className: 'dra-audit-avatar' }, h(Icon, { name: 'phone', size: 15 })),
                    h(
                      'div',
                      { className: 'dra-audit-who' },
                      h(
                        'div',
                        { className: 'dra-audit-name-row' },
                        h('span', { className: 'dra-audit-name' }, device.label),
                        h(
                          'span',
                          { className: cx('dra-audit-badge', device.online ? 'is-on' : 'is-off') },
                          h('i'),
                          t(device.online ? 'audit.online' : 'audit.offline'),
                        ),
                        h(
                          'span',
                          { className: cx('dra-audit-badge', device.trusted ? 'is-trusted' : 'is-new') },
                          device.trusted ? h(Icon, { name: 'checkCircle', size: 11 }) : null,
                          t(device.trusted ? 'audit.trustedBadge' : 'audit.newBadge'),
                        ),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'dra-audit-row-actions' },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-sm dra-btn-secondary dra-audit-trust',
                          disabled: working,
                          onClick: () => onTrust(device.id, !device.trusted),
                        },
                        device.trusted ? t('audit.untrust') : t('audit.trust'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-sm dra-btn-secondary dra-audit-forget',
                          disabled: working,
                          onClick: () => onForget(device.id, 'device'),
                        },
                        t('audit.forget'),
                      ),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'dra-audit-summary' },
                    h('code', null, device.ip),
                    h('span', null, `${t('audit.lastSeen')} ${formatTime(device.lastSeen)}`),
                    h('span', null, `${t('audit.requests')} ${device.requests}`),
                  ),
                ),
              ),
            )
          : null,
        a.ready && (a.failedAttempts > 0 || failures.length > 0)
          ? h(
              'details',
              { className: 'dra-audit-failures' },
              h(
                'summary',
                { className: 'dra-audit-fail-summary' },
                h(Icon, { name: 'shield', size: 14 }),
                h('strong', null, t('audit.failedTitle')),
                a.failedAttempts > 0
                  ? h(
                      'span',
                      { className: 'dra-audit-fail-blocked' },
                      fill('audit.failBlocked', a.failedAttempts),
                    )
                  : null,
                failures.length > 0
                  ? h(
                      'span',
                      { className: 'dra-audit-fail-sources' },
                      fill('audit.failSources', failures.length),
                    )
                  : null,
                h('span', { className: 'dra-audit-fail-chevron' }, h(Icon, { name: 'chevron', size: 13 })),
              ),
              h('p', { className: 'dra-audit-failnote' }, t('audit.failuresNote')),
              failures.length > 0
                ? h(
                    'div',
                    { className: 'dra-audit-failure-list' },
                    ...topFailures.map((failure) =>
                      h(
                        'div',
                        { key: failure.id, className: 'dra-audit-failure' },
                        h(
                          'div',
                          { className: 'dra-audit-failure-main' },
                          h('span', { className: 'dra-audit-failure-title' }, failure.label),
                          h(
                            'span',
                            { className: 'dra-audit-failure-meta' },
                            h('code', null, failure.ip),
                            h('span', null, fill('audit.failedAttempts', failure.attempts)),
                            h('span', null, formatTime(failure.lastSeen)),
                          ),
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'dra-btn dra-btn-sm dra-btn-secondary',
                            disabled: working,
                            onClick: () => onForget(failure.id, 'failure'),
                          },
                          t('audit.forget'),
                        ),
                      ),
                    ),
                  )
                : h('div', { className: 'dra-audit-failure-empty' }, t('audit.failuresEmpty')),
              failures.length > topFailures.length
                ? h(
                    'p',
                    { className: 'dra-audit-more-failures' },
                    fill('audit.moreFailures', failures.length - topFailures.length),
                  )
                : null,
            )
          : null,
        devices.length > 0 || failures.length > 0
          ? h(
              'details',
              { className: 'dra-audit-about' },
              h('summary', null, t('audit.about')),
              h(
                'p',
                { className: 'dra-audit-note' },
                h(Icon, { name: 'info', size: 13 }),
                h('span', null, t('audit.note')),
              ),
              h(
                'p',
                { className: 'dra-audit-note dra-audit-retention' },
                h(Icon, { name: 'info', size: 13 }),
                h('span', null, t('audit.retention')),
              ),
            )
          : null,
      )
    }
    function PhoneSignIn({
      t,
      displayUrl,
      scheme,
      form,
      setForm,
      dirty,
      busy,
      onRequestSetup,
      onFocusServer,
    }) {
      const hasHost = form.vpsHost.trim() !== ''
      const disabled = Boolean(busy)
      const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
      const label = dirty
        ? t('phone.applyUpdate')
        : hasHost
          ? t('phone.enableAndLogin')
          : t('phone.fillServerFirst')
      const activate = () => {
        if (disabled) return
        if (dirty || hasHost) onRequestSetup()
        else onFocusServer()
      }
      return h(
        'div',
        { className: 'dra-pv-view' },
        h('div', { className: 'dra-pv-login-bg', 'aria-hidden': true }),
        h(
          'div',
          { className: 'dra-pv-auth' },
          h('div', { className: 'dra-pv-auth-icon' }, h(Icon, { name: 'lock', size: 20 })),
          h('div', { className: 'dra-pv-auth-title' }, t('phone.loginTitle')),
          h('div', { className: 'dra-pv-auth-sub' }, t('phone.loginSubtitle')),
          h('div', { className: 'dra-pv-auth-origin' }, displayUrl),
          dirty ? h('div', { className: 'dra-pv-pending' }, t('phone.pendingUpdate')) : null,
          h(
            'div',
            { className: 'dra-pv-auth-field' },
            h('label', { className: 'dra-pv-auth-label', htmlFor: 'dra-pv-user' }, t('phone.username')),
            h('input', {
              id: 'dra-pv-user',
              className: 'dra-pv-auth-value dra-pv-input',
              value: form.passwordUser,
              onChange: update('passwordUser'),
              'aria-label': t('phone.usernameAria'),
              autoComplete: 'username',
              spellCheck: false,
              disabled,
            }),
          ),
          h(
            'div',
            { className: 'dra-pv-auth-field' },
            h('label', { className: 'dra-pv-auth-label', htmlFor: 'dra-pv-pass' }, t('phone.password')),
            h('input', {
              id: 'dra-pv-pass',
              className: 'dra-pv-auth-value dra-pv-input',
              type: 'password',
              value: form.password,
              onChange: update('password'),
              placeholder: t('phone.autoPassword'),
              'aria-label': t('phone.passwordAria'),
              autoComplete: 'new-password',
              spellCheck: false,
              disabled,
            }),
          ),
          h(
            'button',
            { type: 'button', className: 'dra-pv-auth-btn', onClick: activate, disabled, title: label },
            h(Icon, { name: dirty || hasHost ? 'arrow' : 'lock', size: 13 }),
            label,
          ),
          h(
            'div',
            { className: cx('dra-pv-auth-note', scheme === 'https' && 'secure') },
            h(Icon, { name: scheme === 'https' ? 'shield' : 'alert', size: 11 }),
            scheme === 'https' ? t('phone.httpsNote') : t('phone.httpNote'),
          ),
        ),
      )
    }

    function PhonePreview({
      t,
      form,
      setForm,
      state,
      busy,
      dirtyRemote,
      deviceId,
      onDevice,
      onProbe,
      onRequestSetup,
      onFocusServer,
    }) {
      const device = DEVICES.find((item) => item.id === deviceId) || DEVICES[0]
      const shell = device.shell || null
      const shellImage = shell ? SHELL_ART[shell.image] : ''
      const outerW = shell ? shell.outerW : device.w + device.pad * 2
      const outerH = shell ? shell.outerH : device.h + device.pad * 2
      const screenOriginX = shell ? shell.screenLeft : device.pad
      const screenOriginY = shell ? shell.screenTop : device.pad
      const configured = Boolean(state?.configured)
      const displayHost = form.domain.trim() || form.vpsHost.trim() || 'YOUR_VPS_IP'
      const draftScheme = form.domain.trim() ? 'https' : 'http'
      const displayUrl =
        configured && !dirtyRemote && state.entryUrl ? state.entryUrl : `${draftScheme}://${displayHost}`
      const scheme = configured && !dirtyRemote && state.scheme ? state.scheme : draftScheme
      const mode =
        busy === 'setup'
          ? 'busy'
          : configured && !dirtyRemote
            ? state.tunnelAlive
              ? 'connected'
              : 'offline'
            : 'login'
      const [sheetOpen, setSheetOpen] = useState(false)
      const [liveLoaded, setLiveLoaded] = useState(false)
      const sheetTriggerRef = useRef(null)
      const sheetCloseRef = useRef(null)
      const sheetDialogRef = useRef(null)
      const closeSheet = () => {
        setSheetOpen(false)
        window.setTimeout(() => sheetTriggerRef.current?.focus(), 0)
      }

      useEffect(() => {
        if (mode !== 'connected') {
          setSheetOpen(false)
          setLiveLoaded(false)
        }
      }, [mode])

      useEffect(() => {
        if (!sheetOpen || mode !== 'connected') return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closeSheet()
            return
          }
          if (event.key !== 'Tab') return
          const root = sheetDialogRef.current
          if (!root) return
          const items = [...root.querySelectorAll('button:not([disabled]), a[href]')]
          if (items.length === 0) return
          const active = document.activeElement
          if (event.shiftKey && (active === items[0] || !root.contains(active))) {
            event.preventDefault()
            items.at(-1).focus()
          } else if (!event.shiftKey && (active === items.at(-1) || !root.contains(active))) {
            event.preventDefault()
            items[0].focus()
          }
        }
        window.addEventListener('keydown', onKeyDown)
        const focusTimer = window.setTimeout(() => sheetCloseRef.current?.focus(), 0)
        return () => {
          window.clearTimeout(focusTimer)
          window.removeEventListener('keydown', onKeyDown)
        }
      }, [sheetOpen, mode])

      const aria =
        mode === 'connected'
          ? t('phone.connectedAria')
          : mode === 'offline'
            ? t('phone.offlineAria')
            : mode === 'busy'
              ? t('phone.busyAria')
              : t('phone.authAria')
      const cutoutStyle =
        device.os === 'ios'
          ? {
              top: screenOriginY + 9,
              left: screenOriginX + device.w / 2,
              transform: 'translateX(-50%)',
              width: 104,
              height: 30,
              borderRadius: 20,
            }
          : {
              top: screenOriginY + 10,
              left: screenOriginX + device.w / 2,
              transform: 'translateX(-50%)',
              width: device.os === 'harmony' ? 16 : 15,
              height: device.os === 'harmony' ? 16 : 15,
              borderRadius: '50%',
              boxShadow: 'inset -1px -1px 1.5px rgba(255,255,255,.13)',
            }
      const realEntry = state?.entryUrl || state?.publicBaseUrl || displayUrl
      let view
      if (mode === 'connected') {
        view = h(
          'div',
          { className: 'dra-pv-view dra-pv-live-wrap' },
          h('iframe', {
            className: 'dra-pv-live-frame',
            src: '/',
            title: t('phone.liveActualTitle'),
            onLoad: () => setLiveLoaded(true),
          }),
          !liveLoaded
            ? h(
                'div',
                { className: 'dra-pv-live-loading' },
                h('span', { className: 'dra-audit-spin' }),
                t('phone.liveLoading'),
              )
            : null,
        )
      } else if (mode === 'offline') {
        view = h(
          'div',
          { className: 'dra-pv-view' },
          h(
            'div',
            { className: 'dra-pv-offline' },
            h('div', { className: 'dra-pv-offline-icon' }, h(Icon, { name: 'offline', size: 25 })),
            h('div', { className: 'dra-pv-offline-title' }, t('phone.offlineTitle')),
            h('p', { className: 'dra-pv-offline-desc' }, t('phone.offlineDesc')),
            h(
              'button',
              {
                type: 'button',
                className: 'dra-pv-offline-action',
                onClick: onProbe,
                disabled: Boolean(busy),
              },
              h(Icon, { name: 'refresh', size: 13 }),
              busy === 'status' ? t('action.checking') : t('phone.reconnect'),
            ),
          ),
        )
      } else if (mode === 'busy') {
        view = h(
          'div',
          { className: 'dra-pv-view' },
          h(
            'div',
            { className: 'dra-pv-busy' },
            h('div', { className: 'dra-mark' }, h(Icon, { name: 'remote', size: 27 })),
            h('div', { className: 'dra-pv-busy-title' }, t('phone.busyTitle')),
            h('p', { className: 'dra-pv-busy-desc' }, t('phone.busyDesc')),
            h('div', { className: 'dra-pv-progress' }, h('span')),
            h(
              'div',
              { className: 'dra-pv-busy-steps' },
              h('span', null, h('i'), t('phone.busyStep1')),
              h('span', null, h('i'), t('phone.busyStep2')),
              h('span', null, h('i'), t('phone.busyStep3')),
            ),
          ),
        )
      } else {
        view = h(PhoneSignIn, {
          t,
          displayUrl,
          scheme,
          form,
          setForm,
          dirty: dirtyRemote && configured,
          busy,
          onRequestSetup,
          onFocusServer,
        })
      }
      return h(
        'aside',
        { className: 'dra-preview', 'aria-label': t('phone.title') },
        h(
          'div',
          { className: 'dra-preview-head' },
          h(
            'div',
            { className: 'dra-preview-title' },
            h(Icon, { name: 'phone', size: 17 }),
            t('phone.title'),
          ),
          h('span', { className: 'dra-live' }, h('i', { className: 'dra-dot' }), t('phone.live')),
        ),
        h(
          'div',
          { className: 'dra-devices', role: 'group', 'aria-label': t('phone.title') },
          ...DEVICES.map((item) =>
            h(
              'button',
              {
                key: item.id,
                type: 'button',
                className: 'dra-device',
                'aria-pressed': item.id === device.id,
                onClick: () => onDevice(item.id),
              },
              item.tabLabel || item.label,
            ),
          ),
        ),
        h(
          'div',
          {
            className: 'dra-phone-stage',
            style: { width: Math.round(outerW * device.scale), height: Math.round(outerH * device.scale) },
          },
          h(
            'div',
            {
              className: cx('dra-phone-frame', `os-${device.os}`, shell && 'has-shell'),
              role: 'group',
              'aria-label': `${device.label} · ${device.osName} · ${aria} · ${displayUrl}`,
              style: {
                width: outerW,
                height: outerH,
                padding: shell ? 0 : device.pad,
                borderRadius: device.outer,
                transform: `scale(${device.scale})`,
              },
            },
            shell
              ? h('img', {
                  className: 'dra-phone-shell',
                  src: shellImage,
                  alt: '',
                  'aria-hidden': true,
                  draggable: false,
                })
              : null,
            h(
              'div',
              { className: 'dra-phone-cutout', style: cutoutStyle },
              h('span', { className: 'dra-phone-lens', 'aria-hidden': true }),
              device.cutout === 'island'
                ? h('span', { className: 'dra-phone-speaker', 'aria-hidden': true })
                : null,
            ),
            h(
              'div',
              {
                className: 'dra-phone-screen',
                style: {
                  borderRadius: device.inner,
                  ...(shell
                    ? {
                        position: 'absolute',
                        left: shell.screenLeft,
                        top: shell.screenTop,
                        width: device.w,
                        height: device.h,
                      }
                    : {}),
                },
              },
              h(
                'div',
                { className: cx('dra-pv-status', `os-${device.os}`) },
                h('span', { className: 'dra-pv-time' }, device.os === 'ios' ? '9:41' : '09:41'),
                h(
                  'span',
                  { className: 'dra-pv-signal' },
                  device.os === 'ios'
                    ? h(Icon, { name: 'wifi', size: 13 })
                    : h('span', { className: 'dra-pv-network' }, '5G'),
                  h('span', { className: 'dra-pv-bars' }, h('i'), h('i'), h('i'), h('i')),
                  device.os === 'harmony' ? h('span', { className: 'dra-pv-battnum' }, '86') : null,
                  h('span', { className: 'dra-pv-battery' }),
                ),
              ),
              mode === 'busy'
                ? null
                : h(
                    'button',
                    {
                      ref: sheetTriggerRef,
                      type: 'button',
                      className: cx('dra-pv-browser', `os-${device.os}`, mode === 'connected' && 'is-action'),
                      onClick: mode === 'connected' ? () => setSheetOpen(true) : undefined,
                      title: mode === 'connected' ? t('phone.connectionDetails') : undefined,
                      'aria-label': mode === 'connected' ? t('phone.connectionDetails') : undefined,
                      'aria-haspopup': mode === 'connected' ? 'dialog' : undefined,
                      'aria-expanded': mode === 'connected' ? sheetOpen : undefined,
                      tabIndex: mode === 'connected' ? 0 : -1,
                    },
                    h(Icon, { name: scheme === 'https' ? 'lock' : 'info', size: 11 }),
                    h('span', { className: 'dra-pv-url' }, displayUrl.replace(/^https?:\/\//, '')),
                  ),
              view,
              mode === 'login' || mode === 'offline'
                ? h('div', { className: 'dra-pv-globalbar' }, h('div', { className: 'dra-pv-homebar' }))
                : null,
              sheetOpen && mode === 'connected'
                ? h(
                    React.Fragment,
                    null,
                    h('button', {
                      type: 'button',
                      className: 'dra-pv-sheet-backdrop',
                      onClick: closeSheet,
                      'aria-label': t('phone.close'),
                      tabIndex: -1,
                    }),
                    h(
                      'div',
                      {
                        ref: sheetDialogRef,
                        className: 'dra-pv-sheet',
                        role: 'dialog',
                        'aria-modal': true,
                        'aria-label': t('phone.connectionDetails'),
                      },
                      h('div', { className: 'dra-pv-sheet-grip' }),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-head' },
                        h('span', { className: 'dra-pv-sheet-title' }, t('phone.connectionDetails')),
                        h(
                          'button',
                          {
                            ref: sheetCloseRef,
                            type: 'button',
                            className: 'dra-pv-sheet-close',
                            onClick: closeSheet,
                            'aria-label': t('phone.close'),
                          },
                          h(Icon, { name: 'close', size: 14 }),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetEntry')),
                        h('code', null, realEntry),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetUser')),
                        h('code', null, form.passwordUser || state.passwordUser || 'dsh'),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetTransport')),
                        h(
                          'code',
                          null,
                          scheme === 'https' ? t('current.transportHttps') : t('current.transportHttp'),
                        ),
                      ),
                      h('p', { className: 'dra-pv-sheet-note' }, t('phone.sheetDemoNote')),
                      h(
                        'a',
                        {
                          className: 'dra-pv-sheet-open',
                          href: realEntry,
                          target: '_blank',
                          rel: 'noreferrer',
                          onClick: closeSheet,
                        },
                        t('phone.openReal'),
                        h(Icon, { name: 'external', size: 13 }),
                      ),
                    ),
                  )
                : null,
              shell
                ? h('div', {
                    className: 'dra-phone-bezel',
                    'aria-hidden': true,
                    style: {
                      left: shell.screenLeft,
                      top: shell.screenTop,
                      width: device.w,
                      height: device.h,
                      borderRadius: device.inner,
                    },
                  })
                : null,
              h('div', { className: 'dra-phone-glass', 'aria-hidden': true }),
            ),
          ),
        ),
        h(
          'div',
          { className: 'dra-preview-meta' },
          h('div', { className: 'dra-preview-device' }, device.label),
          h('div', { className: 'dra-preview-os' }, device.osName, ' · ', device.display),
          h('p', { className: 'dra-preview-caption' }, t('phone.caption')),
        ),
      )
    }

    function DetectionPanel({ t, detection, loading, busy, onRefresh, form, state }) {
      const local = detection?.local || null
      const remote = detection?.remote || null
      const plannedTrust = detection?.trust || null
      const waiting = loading && !detection
      const hasHost = form.vpsHost.trim() !== ''
      const checkedRemote = remote && !remote.skipped && hasHost
      const shortFingerprint = (value) => (value ? `${value.slice(0, 24)}…` : '')

      const sshTone = local ? (local.ssh.available ? 'ok' : 'err') : ''
      const sshValue = local
        ? local.ssh.available
          ? t('detect.sshReady')
          : t('detect.sshMissing')
        : t('detect.checking')
      const sshSub = local?.ssh.version || ''

      let keyTone = ''
      let keyValue = waiting || !local ? t('detect.checking') : t('detect.keyMissing')
      let keySub = ''
      if (local) {
        if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === false) {
          keyTone = 'err'
          keyValue = t('detect.keyCustomMissing')
          keySub = form.sshKeyPath.trim()
        } else if (local.keys.length > 0) {
          const activePath = form.sshKeyPath.trim() || local.recommendedKeyPath
          const matched = local.keys.find((item) => item.path === activePath) || local.keys[0]
          keyTone = 'ok'
          keyValue = matched.name
          keySub = matched.fingerprint ? shortFingerprint(matched.fingerprint) : t('detect.keyFound')
        } else if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === true) {
          keyTone = 'ok'
          keyValue = form.sshKeyPath.trim().split(/[\\/]/u).pop() || t('detect.keyFound')
          keySub = t('detect.keyFound')
        } else {
          keyTone = 'warn'
          keySub = t('detect.keyMissingHint')
        }
      }

      let loginTone = ''
      let loginValue = t('detect.loginPending')
      let loginSub = ''
      let hint = ''
      if (!hasHost) {
        loginValue = t('detect.loginPending')
      } else if (loading && !remote) {
        loginValue = t('detect.checking')
      } else if (remote?.skipped) {
        loginValue = t('detect.loginPending')
      } else if (remote) {
        if (remote.ok && remote.root) {
          loginTone = 'ok'
          loginValue = t('detect.loginOk')
        } else if (remote.ok && !remote.root) {
          loginTone = 'warn'
          loginValue = t('detect.nonRoot')
          hint = t('detect.nonRootHint')
        } else {
          loginTone = 'err'
          const code = remote.errorCode || ''
          loginValue =
            code === 'tcp' || code === 'unreachable'
              ? t('detect.tcpFail')
              : code === 'auth'
                ? t('detect.authFail')
                : code === 'timeout'
                  ? t('detect.timeout')
                  : code === 'ssh_client'
                    ? t('detect.sshMissing')
                    : t('detect.sshFail')
          loginSub = remote.error || ''
          hint =
            code === 'auth'
              ? t('detect.authFailHint')
              : code === 'tcp' || code === 'unreachable'
                ? t('detect.tcpFailHint')
                : code === 'ssh_client'
                  ? t('detect.sshMissingHint')
                  : ''
        }
      }
      if (!hint && local) {
        if (!local.ssh.available) hint = t('detect.sshMissingHint')
        else if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === false)
          hint = t('detect.keyCustomMissing')
        else if (local.keys.length === 0 && form.sshKeyPath.trim() === '') hint = t('detect.keyMissingHint')
        else if (state?.configured && local.dsh && local.dsh.port !== state.localPort)
          hint = t('detect.localPortMismatch')
      }

      const checked = checkedRemote && remote.ok
      const osTone = checked ? 'ok' : ''
      const osValue = checked ? remote.os || t('detect.osUnknown') : t('detect.waiting')
      const osSub = checked ? (remote.root ? t('detect.rootReady') : t('detect.nonRoot')) : ''
      const caddyTone = checked ? (remote.caddyInstalled ? 'ok' : 'warn') : ''
      const caddyValue = checked
        ? remote.caddyInstalled
          ? t('detect.caddyReady')
          : t('detect.caddyMissing')
        : t('detect.waiting')
      const tunnelTone = checked ? (remote.tunnelListening ? 'ok' : '') : ''
      const tunnelValue = checked
        ? remote.tunnelListening
          ? t('detect.tunnelListening')
          : t('detect.tunnelIdle')
        : t('detect.waiting')

      let trustTone = ''
      let trustValue = t('detect.trustPending')
      if (plannedTrust) {
        if (!plannedTrust.authority) {
          trustValue = t('detect.trustPending')
        } else if (!plannedTrust.available) {
          trustTone = 'warn'
          trustValue = t('detect.trustManual')
        } else if (plannedTrust.trusted) {
          trustTone = 'ok'
          trustValue = t('detect.trustOk')
        } else {
          trustTone = 'warn'
          trustValue = t('detect.trustAuto')
        }
      }

      return h(
        'div',
        { className: 'dra-detect dra-detect-compact' },
        h(
          'div',
          { className: 'dra-detect-head' },
          h(
            'div',
            { className: 'dra-detect-title' },
            h(Icon, { name: 'spark', size: 14 }),
            t('detect.title'),
          ),
          h(
            'div',
            { className: 'dra-detect-state' },
            loading ? h('span', { className: 'dra-detect-spin' }) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'dra-link-btn',
                onClick: onRefresh,
                disabled: loading || Boolean(busy),
              },
              loading ? t('detect.checking') : t('detect.rerun'),
            ),
          ),
        ),
        waiting
          ? h('div', { className: 'dra-detect-summary' }, t('detect.compactChecking'))
          : hint
            ? h(
                'div',
                { className: 'dra-detect-hint' },
                h(Icon, { name: 'alert', size: 13 }),
                h('span', null, hint),
              )
            : h(
                'div',
                { className: 'dra-detect-summary is-ready' },
                h(Icon, { name: local ? 'checkCircle' : 'info', size: 13 }),
                h('span', null, t(local ? 'detect.localReady' : 'detect.waiting')),
              ),
      )
    }
    function SetupForm({
      t,
      form,
      setForm,
      state,
      busy,
      onSubmit,
      showPassword,
      setShowPassword,
      detection,
      detectionLoading,
      onDetect,
      formRef,
      serverInputRef,
    }) {
      const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
      const configured = Boolean(state?.configured)
      const isBusy = busy === 'setup'
      const disabled = Boolean(busy)
      return h(
        'section',
        { className: 'dra-card dra-form-card' },
        h(
          'div',
          { className: 'dra-card-head' },
          h('div', null, h('h2', { className: 'dra-card-title' }, t('form.title'))),
          configured
            ? h(
                'span',
                { className: 'dra-tag' },
                h(Icon, { name: 'check', size: 12 }),
                t('form.configuredTag'),
              )
            : null,
        ),
        h(DetectionPanel, {
          t,
          detection,
          loading: detectionLoading,
          busy,
          onRefresh: onDetect,
          form,
          state,
        }),
        h(
          'form',
          { ref: formRef, onSubmit, noValidate: true },
          h(
            'div',
            { className: 'dra-fields' },
            h(
              'div',
              { className: 'dra-field span2' },
              h('label', { className: 'dra-label', htmlFor: 'dra-vps' }, t('form.vpsLabel')),
              h('input', {
                ref: serverInputRef,
                id: 'dra-vps',
                className: 'dra-input',
                value: form.vpsHost,
                onChange: update('vpsHost'),
                placeholder: t('form.vpsPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.vpsHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-user' }, t('form.sshUserLabel')),
              h('input', {
                id: 'dra-user',
                className: 'dra-input',
                value: form.sshUser,
                onChange: update('sshUser'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-port' }, t('form.sshPortLabel')),
              h('input', {
                id: 'dra-port',
                className: 'dra-input',
                value: form.sshPort,
                onChange: update('sshPort'),
                inputMode: 'numeric',
                autoComplete: 'off',
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field span2' },
              h(
                'label',
                { className: 'dra-label', htmlFor: 'dra-key' },
                t('form.keyLabel'),
                h('span', { className: 'dra-optional' }, '· optional'),
              ),
              h('input', {
                id: 'dra-key',
                className: 'dra-input',
                value: form.sshKeyPath,
                onChange: update('sshKeyPath'),
                placeholder: t('form.keyPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.keyHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-domain' }, t('form.domainLabel')),
              h('input', {
                id: 'dra-domain',
                className: 'dra-input',
                value: form.domain,
                onChange: update('domain'),
                placeholder: t('form.domainPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.domainHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-phone-user' }, t('form.userLabel')),
              h('input', {
                id: 'dra-phone-user',
                className: 'dra-input',
                value: form.passwordUser,
                onChange: update('passwordUser'),
                autoComplete: 'username',
                spellCheck: false,
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field span2' },
              h(
                'label',
                { className: 'dra-label', htmlFor: 'dra-password' },
                t('form.passwordLabel'),
                h('span', { className: 'dra-optional' }, configured ? '' : '· optional'),
              ),
              h(
                'div',
                { className: 'dra-input-wrap' },
                h('input', {
                  id: 'dra-password',
                  className: 'dra-input',
                  type: showPassword ? 'text' : 'password',
                  value: form.password,
                  onChange: update('password'),
                  placeholder: t(
                    configured ? 'form.passwordPlaceholderExisting' : 'form.passwordPlaceholderNew',
                  ),
                  autoComplete: 'new-password',
                  spellCheck: false,
                  disabled,
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-eye',
                    onClick: () => setShowPassword((v) => !v),
                    'aria-label': t(showPassword ? 'form.hidePassword' : 'form.showPassword'),
                    disabled,
                  },
                  h(Icon, { name: showPassword ? 'eyeOff' : 'eye', size: 16 }),
                ),
              ),
              h('div', { className: 'dra-hint' }, t('form.passwordHint')),
            ),
          ),
          h(
            'div',
            { className: 'dra-form-foot' },
            h(
              'div',
              { className: 'dra-security-note' },
              h(Icon, { name: 'shield', size: 15 }),
              h('span', null, t('form.securityNote')),
            ),
            h(
              'button',
              { type: 'submit', className: 'dra-btn dra-btn-primary', disabled },
              isBusy
                ? h('span', { className: 'dra-big-spin', style: { width: 15, height: 15, borderWidth: 2 } })
                : h(Icon, { name: 'remote', size: 16 }),
              isBusy ? t('form.busy') : t(configured ? 'form.resubmit' : 'form.submit'),
            ),
          ),
        ),
      )
    }

    function Metric({ tone, label, value, sub }) {
      return h(
        'div',
        { className: 'dra-metric' },
        h('div', { className: 'dra-metric-key' }, label),
        h(
          'div',
          { className: 'dra-metric-val' },
          tone ? h('i', { className: `dra-metric-dot ${tone}` }) : null,
          value,
        ),
        sub ? h('div', { className: 'dra-metric-sub' }, sub) : null,
      )
    }

    function CurrentCard({
      t,
      state,
      trust,
      probe,
      busy,
      copied,
      onCopy,
      onProbe,
      onStop,
      onTrust,
      onAutoRestart,
      rotateOpen,
      setRotateOpen,
      rotateForm,
      setRotateForm,
      onRotate,
      showRotatePassword,
      setShowRotatePassword,
    }) {
      const configured = Boolean(state?.configured)
      const alive = Boolean(state?.tunnelAlive)
      const [showRuntime, setShowRuntime] = useState(false)
      const [showTech, setShowTech] = useState(false)
      const portValue =
        probe?.remoteListening === true
          ? t('current.portListening')
          : probe?.remoteListening === false
            ? t('current.portAbsent')
            : busy === 'status'
              ? t('current.portChecking')
              : t('current.portUnknown')
      const portTone =
        probe?.remoteListening === true
          ? 'ok'
          : probe?.remoteListening === false
            ? 'err'
            : busy === 'status'
              ? 'warn'
              : ''
      const trustAvailable = trust?.available !== false
      const trusted = trust?.trusted === true
      const restartEnabled = state?.autoRestart === true
      const supervisorInfo = state?.supervisor || {}
      const supervisorActive = supervisorInfo.active === true
      const restartCount = Number.isSafeInteger(supervisorInfo.restarts) ? supervisorInfo.restarts : 0
      let restartDescription = restartEnabled
        ? supervisorActive
          ? t('autorestart.descOn')
          : t('autorestart.inactive')
        : t('autorestart.descOff')
      if (restartCount > 0)
        restartDescription += ` · ${t('autorestart.restarts').replace('{n}', String(restartCount))}`
      const entry = state?.entryUrl || ''
      const rotateUpdateUser = (event) =>
        setRotateForm((current) => ({ ...current, passwordUser: event.target.value }))
      const rotateUpdatePass = (event) =>
        setRotateForm((current) => ({ ...current, password: event.target.value }))
      return h(
        'section',
        { className: 'dra-card dra-current' },
        h(
          'div',
          { className: 'dra-card-head', style: { marginBottom: '12px' } },
          h('h2', { className: 'dra-card-title' }, t('current.title')),
        ),
        h(
          'div',
          { className: 'dra-autostart dra-advanced', hidden: !showRuntime },
          h(
            'div',
            { className: 'dra-autostart-copy' },
            h('div', { className: 'dra-autostart-title' }, t('autorestart.label')),
            h('div', { className: 'dra-autostart-desc' }, restartDescription),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              'aria-checked': restartEnabled,
              'aria-label': t('autorestart.aria'),
              className: cx(
                'dra-switch',
                restartEnabled && 'is-on',
                restartEnabled && !supervisorActive && 'is-degraded',
              ),
              disabled: Boolean(busy),
              onClick: () => onAutoRestart(!restartEnabled),
            },
            h('span', { className: 'dra-switch-thumb' }),
          ),
        ),
        !configured
          ? h('div', { className: 'dra-empty' }, t('current.notConfigured'))
          : h(
              'div',
              null,
              h(
                'div',
                { className: 'dra-metrics dra-advanced', hidden: !showTech },
                h(Metric, {
                  tone: alive
                    ? 'ok'
                    : state.autoStart === false && !state.autoReconnect
                      ? ''
                      : state.autoReconnect
                        ? 'warn'
                        : '',
                  label: t('current.tunnel'),
                  value: alive
                    ? t('current.tunnelAlive')
                    : state.autoStart === false && !state.autoReconnect
                      ? t('current.tunnelPaused')
                      : state.autoReconnect
                        ? t('current.tunnelDown')
                        : t('current.tunnelStopped'),
                  sub: `127.0.0.1:${state.localPort} → 127.0.0.1:${state.remotePort}`,
                }),
                h(Metric, {
                  tone: portTone,
                  label: t('current.port'),
                  value: portValue,
                  sub: `127.0.0.1:${state.remotePort} · SSH`,
                }),
                h(Metric, {
                  tone: trusted ? 'ok' : trustAvailable ? 'warn' : '',
                  label: t('current.trust'),
                  value: trusted
                    ? t('current.trusted')
                    : trustAvailable
                      ? t('current.untrusted')
                      : t('current.trustUnknown'),
                  sub: trust?.authority || state.publicBaseUrl || '',
                }),
              ),
              h(
                'div',
                { className: 'dra-current-entry' },
                h(
                  'div',
                  { className: 'dra-current-entry-main' },
                  h('div', { className: 'dra-metric-key', style: { marginBottom: '0' } }, t('current.entry')),
                  entry
                    ? h(
                        'div',
                        { className: 'dra-current-url' },
                        h('code', null, entry),
                        h(CopyButton, {
                          label: entry,
                          onCopy: () => onCopy('entry', entry),
                          copied: copied === 'entry',
                          t,
                        }),
                        h(
                          'a',
                          { className: 'dra-link-btn', href: entry, target: '_blank', rel: 'noreferrer' },
                          t('action.open'),
                          h(Icon, { name: 'external', size: 12 }),
                        ),
                      )
                    : h(
                        'div',
                        { className: 'dra-hint', style: { marginTop: '4px' } },
                        state.legacyEntry ? t('current.entryLegacy') : '—',
                      ),
                ),
              ),
              state.scheme === 'https'
                ? null
                : h(
                    'div',
                    { className: 'dra-audit-review dra-http-warning', role: 'status' },
                    h(
                      'div',
                      { className: 'dra-audit-warning-copy' },
                      h(Icon, { name: 'alert', size: 14 }),
                      h('span', null, t('current.httpWarning')),
                    ),
                  ),
              h(
                'div',
                { className: 'dra-meta-list dra-advanced', hidden: !showTech },
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.user')}:`,
                  h('b', null, state.passwordUser || 'dsh'),
                ),
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.transport')}:`,
                  h(
                    'b',
                    null,
                    state.scheme === 'https' ? t('current.transportHttps') : t('current.transportHttp'),
                  ),
                ),
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.lastSetup')}:`,
                  h('b', null, state.configuredAt ? formatTime(state.configuredAt) : t('current.never')),
                ),
                state.rotatedAt
                  ? h(
                      'span',
                      { className: 'dra-meta-item' },
                      `${t('current.lastRotate')}:`,
                      h('b', null, formatTime(state.rotatedAt)),
                    )
                  : null,
              ),
              probe?.notes?.length
                ? h(
                    'div',
                    { className: 'dra-notes dra-advanced', hidden: !showTech },
                    h('div', { style: { fontWeight: 500 } }, t('current.notes')),
                    ...probe.notes.map((note, index) => h('div', { key: index }, `· ${note}`)),
                  )
                : null,
              h(
                'div',
                { className: 'dra-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-btn dra-btn-secondary dra-btn-sm',
                    onClick: onProbe,
                    disabled: Boolean(busy),
                  },
                  h(Icon, { name: 'refresh', size: 14 }),
                  busy === 'status' ? t('action.checking') : t('action.check'),
                ),
                alive
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'dra-btn dra-btn-danger dra-btn-sm',
                        onClick: onStop,
                        disabled: Boolean(busy),
                      },
                      h(Icon, { name: 'stop', size: 13 }),
                      busy === 'stop' ? t('action.stopping') : t('action.stop'),
                    )
                  : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-btn dra-btn-secondary dra-btn-sm',
                    onClick: () => setRotateOpen((v) => !v),
                    disabled: Boolean(busy),
                  },
                  h(Icon, { name: 'key', size: 14 }),
                  rotateOpen ? t('action.hideRotate') : t('action.rotate'),
                ),
                !trusted && trustAvailable
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'dra-btn dra-btn-secondary dra-btn-sm',
                        onClick: onTrust,
                        disabled: Boolean(busy),
                      },
                      h(Icon, { name: 'shield', size: 14 }),
                      t('action.trust'),
                    )
                  : null,
              ),
              h(
                'div',
                { className: 'dra-disclosure-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: cx('dra-disclosure-btn', showRuntime && 'is-open'),
                    'aria-expanded': showRuntime,
                    onClick: () => setShowRuntime((value) => !value),
                  },
                  h(Icon, { name: 'server', size: 13 }),
                  t('advanced.runtime'),
                  h(Icon, { name: 'chevron', size: 12 }),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: cx('dra-disclosure-btn', showTech && 'is-open'),
                    'aria-expanded': showTech,
                    onClick: () => setShowTech((value) => !value),
                  },
                  h(Icon, { name: 'info', size: 13 }),
                  t('advanced.details'),
                  h(Icon, { name: 'chevron', size: 12 }),
                ),
              ),
              rotateOpen
                ? h(
                    'form',
                    { className: 'dra-rotate', onSubmit: onRotate, noValidate: true },
                    h(
                      'div',
                      { className: 'dra-card-title', style: { fontSize: '13.5px' } },
                      t('rotate.title'),
                    ),
                    h('p', { className: 'dra-rotate-desc' }, t('rotate.desc')),
                    h(
                      'div',
                      { className: 'dra-rotate-grid' },
                      h(
                        'div',
                        { className: 'dra-field' },
                        h(
                          'label',
                          { className: 'dra-label', htmlFor: 'dra-rotate-pass' },
                          t('rotate.newPassword'),
                        ),
                        h(
                          'div',
                          { className: 'dra-input-wrap' },
                          h('input', {
                            id: 'dra-rotate-pass',
                            className: 'dra-input',
                            type: showRotatePassword ? 'text' : 'password',
                            value: rotateForm.password,
                            onChange: rotateUpdatePass,
                            placeholder: t('rotate.newPasswordPlaceholder'),
                            autoComplete: 'new-password',
                            disabled: Boolean(busy),
                          }),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'dra-eye',
                              onClick: () => setShowRotatePassword((v) => !v),
                              'aria-label': t(showRotatePassword ? 'form.hidePassword' : 'form.showPassword'),
                              disabled: Boolean(busy),
                            },
                            h(Icon, { name: showRotatePassword ? 'eyeOff' : 'eye', size: 16 }),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'dra-field' },
                        h(
                          'label',
                          { className: 'dra-label', htmlFor: 'dra-rotate-user' },
                          t('rotate.userLabel'),
                        ),
                        h('input', {
                          id: 'dra-rotate-user',
                          className: 'dra-input',
                          value: rotateForm.passwordUser,
                          onChange: rotateUpdateUser,
                          placeholder: t('rotate.userPlaceholder'),
                          autoComplete: 'off',
                          disabled: Boolean(busy),
                        }),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'dra-rotate-actions' },
                      h(
                        'button',
                        {
                          type: 'submit',
                          className: 'dra-btn dra-btn-primary dra-btn-sm',
                          disabled: Boolean(busy),
                        },
                        h(Icon, { name: 'shield', size: 14 }),
                        busy === 'rotate' ? t('rotate.submitting') : t('rotate.submit'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-secondary dra-btn-sm',
                          onClick: () => setRotateOpen(false),
                          disabled: Boolean(busy),
                        },
                        t('rotate.cancel'),
                      ),
                    ),
                  )
                : null,
            ),
      )
    }

    function RemoteAccessApp({ t }) {
      const [form, setForm] = useState(EMPTY_FORM)
      const [state, setState] = useState(null)
      const [trust, setTrust] = useState(null)
      const [probe, setProbe] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState(null)
      const [success, setSuccess] = useState(null)
      const [copied, setCopied] = useState('')
      const [showPassword, setShowPassword] = useState(false)
      const [showRotatePassword, setShowRotatePassword] = useState(false)
      const [rotateOpen, setRotateOpen] = useState(false)
      const [editOpen, setEditOpen] = useState(false)
      const [rotateForm, setRotateForm] = useState({ password: '', passwordUser: '' })
      const [deviceId, setDeviceId] = useState('iphone18promax')
      const [detection, setDetection] = useState(null)
      const [detectionLoading, setDetectionLoading] = useState(false)
      const [audit, setAudit] = useState(null)
      const [auditLoading, setAuditLoading] = useState(false)
      const [auditBusy, setAuditBusy] = useState('')
      const initialized = useRef(false)
      const mounted = useRef(true)
      const copyTimer = useRef(null)
      const preflightSeq = useRef(0)
      const preflightAbort = useRef(null)
      const formRef = useRef(null)
      const serverInputRef = useRef(null)
      const auditUnknownRef = useRef(null)
      const auditSeqRef = useRef(0)
      const tRef = useRef(t)
      tRef.current = t

      const applySnapshot = useCallback((snapshot, hydrate) => {
        setState(snapshot?.state || null)
        setTrust(snapshot?.trust || null)
        if (hydrate) {
          setForm(hydrateForm(snapshot?.state))
          initialized.current = true
        }
      }, [])

      const syncState = useCallback(
        async (hydrate = false) => {
          const snapshot = await requestJson('state')
          if (!mounted.current) return
          applySnapshot(snapshot, hydrate)
          setLoadError('')
          return snapshot
        },
        [applySnapshot],
      )

      const runPreflight = useCallback(async () => {
        const seq = ++preflightSeq.current
        preflightAbort.current?.abort()
        const controller = new AbortController()
        preflightAbort.current = controller
        setDetectionLoading(true)
        const payload = {
          vpsHost: form.vpsHost.trim(),
          sshUser: form.sshUser.trim(),
          sshPort: Number(form.sshPort) || 22,
          sshKeyPath: form.sshKeyPath.trim(),
          domain: form.domain.trim(),
        }
        try {
          const body = await requestJson('preflight', {
            method: 'POST',
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          if (!mounted.current || seq !== preflightSeq.current) return
          setDetection(body)
          if (payload.sshKeyPath === '' && body.local?.recommendedKeyPath) {
            const recommended = body.local.recommendedKeyPath
            setForm((current) =>
              current.sshKeyPath.trim() === '' ? { ...current, sshKeyPath: recommended } : current,
            )
          }
        } catch (error) {
          if (!mounted.current || seq !== preflightSeq.current || controller.signal.aborted) return
          setDetection({
            local: null,
            trust: null,
            remote: { ok: false, stage: 'local', errorCode: 'failed', error: String(error?.message || '') },
          })
        } finally {
          if (mounted.current && seq === preflightSeq.current) setDetectionLoading(false)
        }
      }, [form.vpsHost, form.sshUser, form.sshPort, form.sshKeyPath, form.domain])

      const loadAudit = useCallback(async () => {
        if (!mounted.current) return
        const seq = ++auditSeqRef.current
        setAuditLoading(true)
        try {
          const body = await requestJson('sessions')
          if (!mounted.current || seq !== auditSeqRef.current) return
          const next = body?.audit || null
          setAudit(next)
          if (next?.ready) {
            const unknown = (next.devices || []).filter((device) => !device.trusted)
            const previous = auditUnknownRef.current
            if (previous) {
              const fresh = unknown.find((device) => !previous.includes(device.id))
              if (fresh) {
                setNotice({
                  kind: 'warn',
                  title: tRef
                    .current('audit.newDeviceNotice')
                    .replace('{label}', fresh.label)
                    .replace('{ip}', fresh.ip),
                })
              }
            }
            auditUnknownRef.current = unknown.map((device) => device.id)
          }
        } catch (error) {
          if (mounted.current && seq === auditSeqRef.current) {
            setAudit({
              ready: false,
              configured: true,
              error: String(error?.message || error),
              devices: [],
              total: 0,
              onlineCount: 0,
              unknownCount: 0,
            })
          }
        } finally {
          if (mounted.current && seq === auditSeqRef.current) setAuditLoading(false)
        }
      }, [])

      useEffect(() => {
        if (!state?.configured) {
          setAudit(null)
          auditUnknownRef.current = null
          return undefined
        }
        void loadAudit()
        const timer = window.setInterval(() => void loadAudit(), 20_000)
        return () => window.clearInterval(timer)
      }, [state?.configured, state?.tunnelAlive, loadAudit])

      useEffect(() => {
        mounted.current = true
        let timer = null
        const tick = async (first) => {
          try {
            const snapshot = await requestJson('state')
            if (!mounted.current) return
            applySnapshot(snapshot, first && !initialized.current)
            setLoadError('')
          } catch (error) {
            if (mounted.current && first) setLoadError(String(error?.message || error))
          } finally {
            if (mounted.current && first) setLoading(false)
          }
        }
        void tick(true)
        timer = setInterval(() => void tick(false), 5000)
        return () => {
          mounted.current = false
          clearInterval(timer)
          if (copyTimer.current) clearTimeout(copyTimer.current)
          preflightAbort.current?.abort()
        }
      }, [applySnapshot])

      useEffect(() => {
        if (busy === 'setup') return undefined
        const delay = form.vpsHost.trim() === '' ? 180 : 750
        const timer = setTimeout(() => void runPreflight(), delay)
        return () => clearTimeout(timer)
      }, [runPreflight, busy, trust?.trusted, state?.configured, state?.localPort, state?.tunnelAlive])

      const onCopy = useCallback(async (label, text) => {
        const ok = await copyToClipboard(text)
        if (!ok) return
        setCopied(label)
        if (copyTimer.current) clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(() => {
          if (mounted.current) setCopied('')
        }, 1800)
      }, [])

      const refreshClick = async () => {
        if (busy) return
        setBusy('state')
        try {
          await syncState(false)
        } catch (error) {
          setNotice({
            kind: 'error',
            title: t('notice.requestFailed.title'),
            message: String(error?.message || t('notice.unknown')),
          })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const validationError = (payload) => {
        if (!payload.vpsHost.trim()) return t('validate.vps')
        if (!payload.sshUser.trim()) return t('validate.sshUser')
        const port = Number(payload.sshPort)
        if (!Number.isSafeInteger(port) || port < 1 || port > 65535) return t('validate.sshPort')
        if (payload.password && payload.password.length < 8) return t('validate.password')
        if (!/^[A-Za-z0-9._-]{1,32}$/u.test(payload.passwordUser.trim())) return t('validate.passwordUser')
        return ''
      }

      const onSetup = async (event) => {
        event.preventDefault()
        if (busy) return
        const payload = {
          vpsHost: form.vpsHost.trim(),
          sshUser: form.sshUser.trim(),
          sshPort: Number(form.sshPort),
          sshKeyPath: form.sshKeyPath.trim(),
          domain: form.domain.trim(),
          passwordUser: form.passwordUser.trim(),
          password: form.password,
        }
        const invalid = validationError(payload)
        if (invalid) {
          setNotice({ kind: 'error', title: invalid })
          return
        }
        setBusy('setup')
        setNotice(null)
        setSuccess(null)
        setProbe(null)
        try {
          const body = await requestJson('setup', { method: 'POST', body: JSON.stringify(payload) })
          if (!mounted.current) return
          // 失败不 hydrate：保留用户已填的服务器/密钥/域名，只有成功才用状态重置表单。
          applySnapshot(body, body.ok === true)
          setProbe({
            remoteListening: body.result?.ok === true,
            notes: Array.isArray(body.result?.steps) ? body.result.steps.slice(-3) : [],
          })
          if (body.ok) {
            setSuccess({
              kind: 'setup',
              result: body.result,
              generatedPassword: body.result?.generatedPassword || '',
            })
            setRotateOpen(false)
            setEditOpen(false)
            if (body.trust && body.trust.available !== false && !body.trust.trusted) {
              setNotice({
                kind: 'warn',
                title: t('notice.trustFailed.title'),
                message: body.trust.error || t('notice.trustAutoFailed'),
              })
            }
          } else if (body.result?.generatedPassword) {
            // 服务器已写入配置并生成密码，只是隧道未就绪：密码只显示一次，必须交付给用户。
            setSuccess({
              kind: 'setup',
              result: body.result,
              generatedPassword: body.result.generatedPassword,
            })
            setNotice({
              kind: 'warn',
              title: t('notice.setupPartial.title'),
              message: body.result?.error || '',
            })
          } else {
            setNotice({
              kind: 'error',
              title: t('notice.setupFailed.title'),
              message: body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.setupFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onProbe = async () => {
        if (busy) return
        setBusy('status')
        try {
          const body = await requestJson('status')
          if (!mounted.current) return
          applySnapshot(body, false)
          setProbe({
            remoteListening: body.result?.remoteListening === true,
            notes: body.result?.notes || [],
          })
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.requestFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onStop = async () => {
        if (busy) return
        if (
          typeof window !== 'undefined' &&
          typeof window.confirm === 'function' &&
          !window.confirm(t('action.stopConfirm'))
        )
          return
        setBusy('stop')
        try {
          const body = await requestJson('stop', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          applySnapshot(body, false)
          setProbe({ remoteListening: false, notes: [] })
          setSuccess(null)
          setNotice({
            kind: body.result?.stopped ? 'success' : 'info',
            title: t(body.result?.stopped ? 'notice.stopStopped.title' : 'notice.stopNone.title'),
          })
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.requestFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onTrust = async () => {
        if (busy) return
        setBusy('trust')
        try {
          const body = await requestJson('trust', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          await syncState(false)
          setNotice(
            body.ok
              ? { kind: 'success', title: t('notice.trustOk.title') }
              : { kind: 'error', title: t('notice.trustFailed.title'), message: body.trust?.error || '' },
          )
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.trustFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onAutoStart = async (enabled) => {
        if (busy) return
        setBusy('autostart')
        try {
          const body = await requestJson('auto-start', { method: 'POST', body: JSON.stringify({ enabled }) })
          if (!mounted.current) return
          applySnapshot(body, false)
          setNotice({
            kind: 'success',
            title: t(enabled ? 'notice.autoStartOn.title' : 'notice.autoStartOff.title'),
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('notice.autoStartFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onAutoRestart = async (enabled) => {
        if (busy) return
        setBusy('autorestart')
        try {
          const body = await requestJson('auto-restart', {
            method: 'POST',
            body: JSON.stringify({ enabled }),
          })
          if (!mounted.current) return
          applySnapshot(body, false)
          if (body.ok) {
            setNotice({
              kind: 'success',
              title: t(enabled ? 'notice.autoRestartOn.title' : 'notice.autoRestartOff.title'),
            })
          } else {
            setNotice({
              kind: 'error',
              title: t('notice.autoRestartFailed.title'),
              message: body.error || body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('notice.autoRestartFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onTrustDevice = async (id, trusted) => {
        if (auditBusy) return
        setAuditBusy('trust')
        try {
          const body = await requestJson('sessions/trust', {
            method: 'POST',
            body: JSON.stringify({ id, trusted }),
          })
          if (!mounted.current) return
          // 写操作结果为准：让进行中的轮询响应过期，避免旧名单覆盖刚标的可信。
          auditSeqRef.current += 1
          setAudit(body.audit || null)
          auditUnknownRef.current = (body.audit?.devices || [])
            .filter((device) => !device.trusted)
            .map((device) => device.id)
          setNotice({
            kind: 'success',
            title: t(trusted ? 'audit.trustedNotice' : 'audit.untrustedNotice'),
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.loadFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onDeployAudit = async () => {
        if (auditBusy) return
        setAuditBusy('deploy')
        try {
          await requestJson('sessions/setup', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          setNotice({ kind: 'success', title: t('audit.deployed') })
          await loadAudit()
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.deployFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onForgetAudit = async (id, kind) => {
        if (auditBusy) return
        setAuditBusy('forget')
        try {
          const body = await requestJson('sessions/forget', {
            method: 'POST',
            body: JSON.stringify({ id, kind }),
          })
          if (!mounted.current) return
          auditSeqRef.current += 1
          setAudit(body.audit || null)
          auditUnknownRef.current = (body.audit?.devices || [])
            .filter((device) => !device.trusted)
            .map((device) => device.id)
          setNotice({
            kind: 'success',
            title: t('audit.forgotten'),
            message: kind === 'device' ? t('audit.forgetActiveHint') : '',
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.forgetFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onRotate = async (event) => {
        event.preventDefault()
        if (busy) return
        if (rotateForm.password.length < 8) {
          setNotice({ kind: 'error', title: t('notice.rotateRequired') })
          return
        }
        setBusy('rotate')
        setNotice(null)
        setSuccess(null)
        try {
          const payload = { password: rotateForm.password }
          if (rotateForm.passwordUser.trim()) payload.passwordUser = rotateForm.passwordUser.trim()
          const body = await requestJson('rotate', { method: 'POST', body: JSON.stringify(payload) })
          if (!mounted.current) return
          applySnapshot(body, body.ok === true)
          if (body.ok) {
            setRotateForm({ password: '', passwordUser: '' })
            setRotateOpen(false)
            setSuccess({ kind: 'rotate', result: body.result, generatedPassword: '' })
            if (body.trust && body.trust.available !== false && !body.trust.trusted) {
              setNotice({
                kind: 'warn',
                title: t('notice.trustFailed.title'),
                message: body.trust.error || t('notice.trustAutoFailed'),
              })
            }
          } else {
            // 失败保留换密面板与输入，用户改一下即可重交。
            setNotice({
              kind: 'error',
              title: t('notice.rotateFailed.title'),
              message: body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.rotateFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const dirtyRemote =
        Boolean(state?.configured) &&
        (form.vpsHost.trim() !== (state.vpsHost || '') ||
          form.domain.trim() !== (state.domain || '') ||
          form.passwordUser.trim() !== (state.passwordUser || ''))

      const progressText =
        busy === 'setup'
          ? t('progress.setup')
          : busy === 'status'
            ? t('progress.status')
            : busy === 'stop'
              ? t('progress.stop')
              : busy === 'rotate'
                ? t('progress.rotate')
                : busy === 'trust'
                  ? t('progress.trust')
                  : busy === 'autostart'
                    ? t('progress.autostart')
                    : busy === 'autorestart'
                      ? t('progress.autorestart')
                      : busy === 'state'
                        ? t('loading')
                        : ''

      if (loading && !state) {
        return h(
          'div',
          { className: 'dra-page' },
          h(
            'div',
            { className: 'dra-shell dra-loading' },
            h('span', { className: 'dra-big-spin' }),
            t('loading'),
          ),
        )
      }

      if (!state && loadError) {
        return h(
          'div',
          { className: 'dra-page' },
          h(
            'div',
            { className: 'dra-shell' },
            h(
              'div',
              { className: 'dra-load-error' },
              h('div', { className: 'dra-load-error-icon' }, h(Icon, { name: 'alert', size: 22 })),
              h('div', { className: 'dra-load-error-title' }, t('loadErrorTitle')),
              h('div', { className: 'dra-load-error-text' }, t('loadErrorHint')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-primary',
                  onClick: () => {
                    setLoading(true)
                    syncState(true)
                      .catch((error) => setLoadError(String(error?.message || error)))
                      .finally(() => setLoading(false))
                  },
                },
                h(Icon, { name: 'refresh', size: 15 }),
                t('retry'),
              ),
            ),
          ),
        )
      }

      return h(
        'div',
        { className: 'dra-page' },
        h('style', { 'data-dsh-remote-access': 'panel' }, STYLE),
        h(
          'div',
          { className: 'dra-shell' },
          h(
            'header',
            { className: 'dra-head' },
            h(
              'div',
              { className: 'dra-head-main' },
              h('div', { className: 'dra-mark' }, h(Icon, { name: 'remote', size: 25 })),
              h(
                'div',
                null,
                h('div', { className: 'dra-kicker' }, t('kicker')),
                h('h1', { className: 'dra-title' }, t('title')),
                h('p', { className: 'dra-subtitle' }, t('subtitle')),
              ),
            ),
            h(
              'div',
              { className: 'dra-head-side' },
              h(
                'button',
                {
                  type: 'button',
                  role: 'switch',
                  'aria-checked': state?.autoStart !== false,
                  'aria-label': t('autostart.aria'),
                  title: t(state?.autoStart !== false ? 'autostart.descOn' : 'autostart.descOff'),
                  className: cx('dra-startup-toggle', state?.autoStart !== false && 'is-on'),
                  disabled: Boolean(busy) || loading,
                  onClick: () => onAutoStart(state?.autoStart === false),
                },
                h(Icon, { name: 'play', size: 12 }),
                h('span', { className: 'dra-startup-label' }, t('autostart.label')),
                h('span', { className: 'dra-startup-knob', 'aria-hidden': true }, h('i')),
              ),
              h(StatusPill, { t, state }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-icon-btn',
                  onClick: refreshClick,
                  disabled: Boolean(busy),
                  'aria-label': t('refresh'),
                  title: t('refresh'),
                },
                h(Icon, { name: 'refresh', size: 15 }),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dra-layout' },
            h(
              'main',
              { className: 'dra-main' },
              busy
                ? h(Notice, {
                    notice: {
                      kind: 'info',
                      title: progressText,
                      message: busy === 'setup' ? t('progress.setupHint') : '',
                    },
                    t,
                  })
                : null,
              h(Notice, { notice, t, onDismiss: () => setNotice(null) }),
              h(ResultCard, {
                t,
                success,
                state,
                trust,
                copied,
                onCopy,
                onDismiss: () => setSuccess(null),
              }),
              state?.configured
                ? h(CurrentCard, {
                    t,
                    state,
                    trust,
                    probe:
                      probe ||
                      (detection?.remote?.ok
                        ? { remoteListening: detection.remote.tunnelListening, notes: [] }
                        : null),
                    busy,
                    copied,
                    onCopy,
                    onProbe,
                    onStop,
                    onTrust,
                    onAutoRestart,
                    rotateOpen,
                    setRotateOpen,
                    rotateForm,
                    setRotateForm,
                    onRotate,
                    showRotatePassword,
                    setShowRotatePassword,
                  })
                : null,
              state?.configured
                ? h(SessionsCard, {
                    t,
                    audit,
                    loading: auditLoading,
                    busy: auditBusy,
                    onRefresh: () => void loadAudit(),
                    onTrust: onTrustDevice,
                    onForget: onForgetAudit,
                    onDeploy: onDeployAudit,
                    onOpenRotate: () => setRotateOpen(true),
                  })
                : null,
              state?.configured
                ? h(
                    'div',
                    { className: 'dra-edit-disclosure' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: cx(
                          'dra-btn dra-btn-secondary dra-btn-sm dra-edit-toggle',
                          editOpen && 'is-open',
                        ),
                        'aria-expanded': editOpen,
                        onClick: () => setEditOpen((value) => !value),
                      },
                      h(Icon, { name: 'server', size: 14 }),
                      t(editOpen ? 'edit.close' : 'edit.open'),
                      h(Icon, { name: 'chevron', size: 12 }),
                    ),
                    editOpen
                      ? h(SetupForm, {
                          t,
                          form,
                          setForm,
                          state,
                          busy,
                          onSubmit: onSetup,
                          showPassword,
                          setShowPassword,
                          detection,
                          detectionLoading,
                          onDetect: () => void runPreflight(),
                          formRef,
                          serverInputRef,
                        })
                      : null,
                  )
                : null,
              !state?.configured
                ? h(
                    'div',
                    { className: 'dra-requirements' },
                    h(Icon, { name: 'server', size: 14 }),
                    h('span', null, t('onboard.requirements')),
                  )
                : null,
              !state?.configured
                ? h(SetupForm, {
                    t,
                    form,
                    setForm,
                    state,
                    busy,
                    onSubmit: onSetup,
                    showPassword,
                    setShowPassword,
                    detection,
                    detectionLoading,
                    onDetect: () => void runPreflight(),
                    formRef,
                    serverInputRef,
                  })
                : null,
            ),
            h(PhonePreview, {
              t,
              form,
              setForm,
              state,
              busy,
              dirtyRemote,
              deviceId,
              onDevice: setDeviceId,
              onProbe,
              onRequestSetup: () => formRef.current?.requestSubmit(),
              onFocusServer: () => {
                const input = serverInputRef.current
                if (!input) return
                input.scrollIntoView({ behavior: 'smooth', block: 'center' })
                window.setTimeout(() => input.focus(), 120)
              },
            }),
          ),
        ),
      )
    }

    function apply(ctx) {
      // 连接态手机框会加载本机真实 DSH；镜像 iframe 内不再注册本插件面板，避免嵌套递归。
      if (typeof window !== 'undefined' && window.top && window.self && window.top !== window.self) return
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-remote-access: panel locale')
      const t = ctx.locale.bind(NS)

      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: KEY, locale: NS }, RemoteAccessApp),
      )
      ctx.effect(
        () =>
          ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register(
              { name: 'sidebar.panellist', id: KEY, order: 6, locale: NS, label: () => t('entry') },
              PanelIcon,
            ),
          ),
        'dsh-remote-access: sidebar entry',
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply,
      __test: { ZH, EN, DEVICES, STYLE },
    }
  },
})
