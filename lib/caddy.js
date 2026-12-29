/**
 * Caddy 配置生成与部署。
 *
 * 为什么用 Caddy 而不是 nginx：
 * - 单二进制，`apt install` 一条命令，不需要手写 certbot 的续期钩子
 * - 站点声明本身就是 HTTPS 策略：给了域名就自动申请证书
 * - `/ca.crt` 这类静态路由和反代可以写在同一个站点块里
 *
 * 部署方式（0.2.0 起）：插件只拥有 `/etc/caddy/dsh-remote-access.caddy`
 * 这一个站点片段，主 Caddyfile 里只追加一行 import。这样服务器上已有的
 * 其它站点不会被覆盖，插件升级也只改自己的片段。
 */

/** 站点片段在主 Caddyfile 里的固定路径。 */
export const SNIPPET_PATH = '/etc/caddy/dsh-remote-access.caddy'
/** 主 Caddyfile 里用来判断是否已接入的导入行。 */
export const SNIPPET_IMPORT = `import ${SNIPPET_PATH}`
/** 登录设备审计读取的 Caddy JSON 访问日志；Caddy 默认会隐藏 Cookie/Authorization。 */
export const AUDIT_LOG_PATH = '/var/log/caddy/dsh-remote-access-access.log'

function auditLogBlock() {
  return `\tlog {
\t\toutput file ${AUDIT_LOG_PATH} {
\t\t\troll_size 2mb
\t\t\troll_keep 3
\t\t\troll_keep_for 168h
\t\t}
\t\tformat json
\t}
`
}

/**
 * 站点块（不含全局选项）。options 见 renderCaddyfile。
 *
 * @param {object} options
 * @returns {string}
 */
function siteBlock(options) {
  const {
    scheme,
    hostHeader,
    publicPort,
    remotePort,
    gateSecret,
    dshCookie,
    exposeCa = true,
    passwordHash = '',
    passwordUser = 'dsh',
  } = options

  const isDefaultPort = (scheme === 'http' && publicPort === 80) || (scheme === 'https' && publicPort === 443)
  const siteAddress = isDefaultPort ? hostHeader : `${hostHeader}:${publicPort}`
  // 站点块里的 scheme 前缀决定 Caddy 是否在这个站点上做 TLS。
  const site = scheme === 'https' ? `https://${siteAddress}` : `http://${siteAddress}`

  // https + 域名时交给 Caddy 自动申请/续期公开证书（ACME）；不再强制自签 internal CA
  const tlsLine = ''
  const caBlock = exposeCa
    ? `
\thandle /ca.crt {
\t\troot * /srv
\t\tfile_server
\t}
`
    : ''

  // 登录密码模式：没带门禁 cookie 时由 Caddy 弹浏览器原生账号密码框；
  // 认证通过后在响应里种下 dshgate cookie，后续请求（含 WebSocket 升级，
  // 它不会带 Authorization 头）凭这个 cookie 直通 —— 绕开 Basic Auth
  // 对 WS 升级不友好的老问题。
  if (passwordHash !== '') {
    return `${site} {
${tlsLine}\tencode zstd gzip
${auditLogBlock()}

\troute {
\t\t@no_cookie not header Cookie *dshgate=${gateSecret}*
\t\tbasic_auth @no_cookie {
\t\t\t${passwordUser} ${passwordHash}
\t\t}

\t\t@authed expression {http.auth.user.id} != ""
\t\theader @authed Set-Cookie "dshgate=${gateSecret}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax${scheme === 'https' ? '; Secure' : ''}"
${caBlock}
\t\treverse_proxy 127.0.0.1:${remotePort} {
\t\t\theader_up Cookie "${dshCookie}"
\t\t\tflush_interval -1
\t\t}
\t}
}
`
  }

  // 旧的一次性密钥模式（?k= 换 cookie），保留给没有配置密码的存量用户。
  return `${site} {
${tlsLine}\tencode zstd gzip
${auditLogBlock()}

\t@unlock query k=${gateSecret}
\theader @unlock Set-Cookie "dshgate=${gateSecret}; Path=/; Max-Age=315360000; SameSite=Lax${scheme === 'https' ? '; Secure' : ''}"
\tredir @unlock / 302

\t@locked not header Cookie *dshgate=${gateSecret}*
\trespond @locked 403
${caBlock}
\treverse_proxy 127.0.0.1:${remotePort} {
\t\theader_up Cookie "${dshCookie}"
\t\tflush_interval -1
\t}
}
`
}

/**
 * 全局选项块。
 *
 * - `default_sni`：浏览器访问裸 IP 时不发 SNI，没有这个 Caddy 会回
 *   TLS internal_error（实测踩过）。
 * - `servers.protocols h1 h2`：关掉 QUIC，避免移动网络下 UDP/443 不稳。
 *
 * @param {string} hostHeader
 * @returns {string}
 */
function globalBlock(hostHeader) {
  return `{
\tdefault_sni ${hostHeader}
\tservers {
\t\tprotocols h1 h2
\t}
}`
}

/**
 * 生成插件独占的站点片段文件内容。
 *
 * @param {object} options
 * @returns {string}
 */
export function renderSiteBlock(options) {
  return `# Managed by dsh-remote-access — generated, changes are overwritten on next setup\n${siteBlock(options)}`
}

/**
 * 生成一份自包含的完整 Caddyfile（全局块 + 站点块）。
 * 留给只需要单文件配置的场景与旧调用方。
 *
 * @param {object} options
 * @returns {string}
 */
export function renderCaddyfile(options) {
  return `${globalBlock(options.hostHeader)}

${siteBlock(options)}`
}

/**
 * 生成「主 Caddyfile」：全局选项 + 导入插件片段。
 * 只在服务器上还没有 Caddyfile（或旧版本插件生成的那份）时使用。
 *
 * @param {object} options
 * @returns {string}
 */
export function renderMainCaddyfile(options) {
  return `${globalBlock(options.hostHeader)}

# Managed by dsh-remote-access
${SNIPPET_IMPORT}
`
}

const CADDY_INSTALL = `if ! command -v caddy >/dev/null 2>&1; then
  echo "[1/6] 安装 Caddy"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https curl gnupg >/dev/null
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \\
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg --yes
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \\
    | tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  apt-get update -qq
  apt-get install -y -qq caddy >/dev/null
else
  echo "[1/6] Caddy 已安装：$(caddy version | head -1)"
fi`

/**
 * 仅确保服务器上装了 Caddy（给密码哈希步骤用；哈希由 caddy hash-password 生成，
 * 插件自身不实现 bcrypt）。
 *
 * @returns {string}
 */
export function renderEnsureCaddyScript() {
  return `set -euo pipefail
${CADDY_INSTALL}
caddy version | head -1
`
}

/**
 * 生成部署脚本：安装 Caddy（若缺）、备份、写站点片段、接入主 Caddyfile、
 * 校验失败回滚、重载服务。
 *
 * 全程通过 SSH stdin 送进远端 `bash -s`，不依赖远端有 git 或 npm。
 *
 * @param {object} options
 * @param {string} options.mainfile 主 Caddyfile（首次/插件独占时写入）
 * @param {string} options.snippet 插件独占的站点片段
 * @param {boolean} options.exposeCa 是否需要放根证书
 * @returns {string}
 */
export function renderProvisionScript(options) {
  const { mainfile, snippet, exposeCa } = options
  // 用 base64 传文件内容，避免任何引号/换行/反斜杠在 shell 层被解释。
  const mainB64 = Buffer.from(mainfile, 'utf8').toString('base64')
  const snippetB64 = Buffer.from(snippet, 'utf8').toString('base64')

  return `set -euo pipefail
${CADDY_INSTALL}

echo "[2/6] 备份并写入站点片段"
mkdir -p /etc/caddy /etc/caddy/.dsh-remote-access-backup
chmod 700 /etc/caddy/.dsh-remote-access-backup
mkdir -p /var/log/caddy
LOG=/var/log/caddy/dsh-remote-access-access.log
touch "$LOG"
chown caddy:caddy /var/log/caddy "$LOG" 2>/dev/null || true
chmod 750 /var/log/caddy
chmod 600 "$LOG"
STAMP=$(date +%Y%m%d-%H%M%S)
MAIN=/etc/caddy/Caddyfile
SNIPPET=${SNIPPET_PATH}
BACKUP_MAIN=/etc/caddy/.dsh-remote-access-backup/Caddyfile.$STAMP
BACKUP_SNIPPET=/etc/caddy/.dsh-remote-access-backup/dsh-remote-access.$STAMP.caddy
HAD_MAIN=0
HAD_SNIPPET=0
if [ -f "$MAIN" ]; then cp -a "$MAIN" "$BACKUP_MAIN"; HAD_MAIN=1; fi
if [ -f "$SNIPPET" ]; then cp -a "$SNIPPET" "$BACKUP_SNIPPET"; HAD_SNIPPET=1; fi
# 片段与备份含门禁凭据/预签 cookie：收紧权限，只保留最近 10 份备份。
chmod 600 "$BACKUP_MAIN" "$BACKUP_SNIPPET" 2>/dev/null || true
ls -1t /etc/caddy/.dsh-remote-access-backup 2>/dev/null | tail -n +11 | while read -r OLD; do rm -f "/etc/caddy/.dsh-remote-access-backup/$OLD"; done
rollback_config() {
  if [ "$HAD_MAIN" = "1" ]; then cp -a "$BACKUP_MAIN" "$MAIN"; else rm -f "$MAIN"; fi
  if [ "$HAD_SNIPPET" = "1" ]; then cp -a "$BACKUP_SNIPPET" "$SNIPPET"; else rm -f "$SNIPPET"; fi
}
printf '%s' '${snippetB64}' | base64 -d > "$SNIPPET"
# caddy 服务以 caddy 用户运行需可读；600+属主排除其它本机用户。
chown caddy:caddy "$SNIPPET" 2>/dev/null || true
chmod 600 "$SNIPPET"

echo "[2/6] 接入主 Caddyfile（不覆盖已有站点）"
if [ ! -s "$MAIN" ]; then
  printf '%s' '${mainB64}' | base64 -d > "$MAIN"
elif grep -qF '${SNIPPET_IMPORT}' "$MAIN"; then
  echo "已存在 import，仅更新站点片段"
elif grep -qF '# Managed by dsh-remote-access' "$MAIN"; then
  printf '%s' '${mainB64}' | base64 -d > "$MAIN"
elif [ "$(grep -c 'reverse_proxy' "$MAIN" || true)" = "1" ] && grep -q 'dshgate=' "$MAIN" && grep -q 'header_up Cookie "dsh-auth-' "$MAIN"; then
  echo "检测到旧版本插件生成的 Caddyfile，升级为片段模式"
  printf '%s' '${mainB64}' | base64 -d > "$MAIN"
else
  echo "检测到已有 Caddy 配置，追加 import 行（已备份原文件）"
  printf '\\n# dsh-remote-access (managed import)\\n${SNIPPET_IMPORT}\\n' >> "$MAIN"
fi

echo "[3/6] 校验配置"
VLOG=$(mktemp)
if ! caddy validate --config "$MAIN" --adapter caddyfile > "$VLOG" 2>&1; then
  tail -20 "$VLOG" >&2 || true
  echo "配置校验失败，回滚 Caddyfile" >&2
  rollback_config
  rm -f "$VLOG"
  exit 1
fi
tail -1 "$VLOG" || true
rm -f "$VLOG"
# validate 以 root 运行，可能新建或改写日志文件属主；重载前再纠正一次。
chown caddy:caddy "$LOG" 2>/dev/null || true
chmod 600 "$LOG"

echo "[4/6] 重载 Caddy"
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reset-failed caddy >/dev/null 2>&1 || true
if ! systemctl reload caddy 2>/dev/null; then systemctl restart caddy >/dev/null 2>&1 || true; fi
ACTIVE=0
for _ in $(seq 1 20); do
  sleep 1
  STATE=$(systemctl is-active caddy 2>/dev/null || true)
  if [ "$STATE" = "active" ]; then
    sleep 1
    if [ "$(systemctl is-active caddy 2>/dev/null || true)" = "active" ]; then
      ACTIVE=1
      break
    fi
  fi
  if [ "$STATE" = "failed" ]; then break; fi
done
if [ "$ACTIVE" != "1" ]; then
  echo "Caddy 重载后未稳定运行，回滚配置并恢复旧服务" >&2
  rollback_config
  systemctl restart caddy >/dev/null 2>&1 || true
  exit 1
fi
echo "Caddy 已稳定运行"

${
  exposeCa
    ? `echo "[5/6] 准备根证书下载点"
mkdir -p /srv
if [ -f /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt ]; then
  cp /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt /srv/ca.crt
  chmod 644 /srv/ca.crt
  chown caddy:caddy /srv/ca.crt || true
fi`
    : `echo "[5/6] 跳过根证书"`
}
echo "[6/6] 服务状态"
for _ in $(seq 1 20); do
  STATE=$(systemctl is-active caddy 2>/dev/null || true)
  if [ "$STATE" = "active" ]; then
    echo active
    exit 0
  fi
  if [ "$STATE" = "failed" ]; then
    echo "caddy failed" >&2
    exit 1
  fi
  sleep 1
done
echo "caddy state: \${STATE:-unknown}" >&2
exit 1
`
}

/**
 * 生成"探活"脚本：确认远端端口确实有监听。
 *
 * @param {number} remotePort
 * @returns {string}
 */
export function renderProbeScript(remotePort) {
  return `set -uo pipefail
if command -v ss >/dev/null 2>&1; then
  ss -tlnp 2>/dev/null | grep -q ':${remotePort} ' && echo LISTENING || echo ABSENT
else
  (echo >/dev/tcp/127.0.0.1/${remotePort}) >/dev/null 2>&1 && echo LISTENING || echo ABSENT
fi
`
}

/**
 * 只读读取当前审计日志。只输出日志文件内容，不读认证头、不写远端。
 * @returns {string}
 */
export function renderAuditLogReaderScript() {
  return `if [ ! -f ${AUDIT_LOG_PATH} ]; then
  echo DRA_LOG_MISSING
else
  echo DRA_LOG_PRESENT
  tail -n 4000 ${AUDIT_LOG_PATH}
fi
`
}
