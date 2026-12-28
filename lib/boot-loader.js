/**
 * Mobile-only branded boot screen injected into the DSH index.
 * Self-contained inline SVG/CSS/JS: zero network requests, works before any app bundle arrives.
 */

export const BOOT_LOADER_ID = 'dsh-station-boot'

/** CSS is desktop-silent: the element is removed on wide screens before it can show. */
export const BOOT_LOADER_STYLE = `
#dsh-station-boot[hidden]{display:none!important}
html.dshsb-lock{background:#f3f7ff;overflow:hidden}
#dsh-station-boot{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;overflow:hidden;padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));box-sizing:border-box;background:radial-gradient(ellipse 86% 58% at 50% 8%,#dce9ff 0%,rgba(220,233,255,0) 70%),linear-gradient(170deg,#f8fbff 0%,#eef5ff 52%,#e3eeff 100%);color:#152654;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;opacity:1;transition:opacity .42s ease}
#dsh-station-boot:not([hidden]){display:flex}
#dsh-station-boot.is-leaving{opacity:0;pointer-events:none}
#dsh-station-boot .dshsb-inner{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;width:min(100%,340px);text-align:center}
#dsh-station-boot .dshsb-halo{position:absolute;left:50%;top:34%;width:290px;height:290px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,rgba(77,107,254,.17) 0%,rgba(77,107,254,.05) 46%,rgba(77,107,254,0) 72%);pointer-events:none}
#dsh-station-boot .dshsb-bubbles{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
#dsh-station-boot .dshsb-bubbles i{position:absolute;display:block;border-radius:50%;border:1.5px solid rgba(77,107,254,.19);background:radial-gradient(circle at 30% 28%,rgba(255,255,255,.9),rgba(160,201,255,.12));animation:dshsb-rise 6s ease-in-out infinite}
#dsh-station-boot .dshsb-bubbles i:nth-child(1){left:11%;top:64%;width:13px;height:13px;animation-delay:-.4s}
#dsh-station-boot .dshsb-bubbles i:nth-child(2){left:20%;top:77%;width:7px;height:7px;animation-delay:-2.1s}
#dsh-station-boot .dshsb-bubbles i:nth-child(3){right:10%;top:59%;width:17px;height:17px;animation-delay:-1.2s}
#dsh-station-boot .dshsb-bubbles i:nth-child(4){right:20%;top:75%;width:8px;height:8px;animation-delay:-3.4s}
#dsh-station-boot .dshsb-bubbles i:nth-child(5){right:27%;top:25%;width:6px;height:6px;animation-delay:-.8s}
#dsh-station-boot .dshsb-bubbles i:nth-child(6){left:18%;top:31%;width:9px;height:9px;animation-delay:-4.5s}
#dsh-station-boot .dshsb-waves{position:absolute;left:0;right:0;bottom:0;height:34%;z-index:1;pointer-events:none;overflow:hidden}
#dsh-station-boot .dshsb-waves svg{position:absolute;bottom:0;left:50%;width:160%;height:100%;transform:translateX(-50%);opacity:.55}
#dsh-station-boot .dshsb-waves path:nth-child(1){fill:#d4e3ff;animation:dshsb-wave 7s ease-in-out infinite alternate}
#dsh-station-boot .dshsb-waves path:nth-child(2){fill:#bfd5ff;animation:dshsb-wave 9s ease-in-out -3s infinite alternate-reverse}
#dsh-station-boot .dshsb-mascot{position:relative;width:min(66vw,226px);height:auto;overflow:visible;filter:drop-shadow(0 18px 24px rgba(49,91,215,.16));animation:dshsb-float 3.6s ease-in-out infinite}
#dsh-station-boot .dshsb-brand{display:inline-flex;align-items:center;gap:7px;margin-top:6px;padding:5px 11px 5px 7px;border-radius:999px;border:1px solid rgba(77,107,254,.15);background:rgba(255,255,255,.72);box-shadow:0 4px 14px rgba(56,91,189,.06);font-size:11px;font-weight:500;letter-spacing:.04em;color:#3552a9}
#dsh-station-boot .dshsb-brand svg{width:19px;height:19px;flex:none}
#dsh-station-boot .dshsb-title{margin:17px 0 0;font-size:23px;line-height:1.3;font-weight:500;letter-spacing:.01em;color:#172858}
#dsh-station-boot .dshsb-copy{max-width:260px;margin:8px 0 0;font-size:12.5px;line-height:1.7;color:#5d6e94}
#dsh-station-boot .dshsb-slow{display:none;max-width:274px;margin:7px 0 0;font-size:11.5px;line-height:1.65;color:#6d7da0}
#dsh-station-boot.is-slow .dshsb-slow{display:block}
#dsh-station-boot .dshsb-track{position:relative;width:168px;height:4px;margin-top:21px;border-radius:99px;background:#d7e3fa;overflow:hidden}
#dsh-station-boot .dshsb-track i{position:absolute;top:0;bottom:0;width:48%;border-radius:99px;background:linear-gradient(90deg,#4d6bfe,#59a8ff 70%,#73e0ff);animation:dshsb-swim 1.35s cubic-bezier(.45,.05,.35,1) infinite}
#dsh-station-boot .dshsb-foot{display:flex;align-items:center;gap:6px;margin-top:15px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#7d8cab}
#dsh-station-boot .dshsb-foot b{font-weight:500;color:#4d6bfe}
#dsh-station-boot .dshsb-tail-em{display:inline-block;width:5px;height:5px;border-radius:50%;background:#69baff;box-shadow:8px 0 0 #4d6bfe,16px 0 0 #8c7dff;margin-right:12px}
@keyframes dshsb-float{0%,100%{transform:translateY(0) rotate(-1.4deg)}50%{transform:translateY(-8px) rotate(1.2deg)}}
@keyframes dshsb-swim{0%{left:-50%}100%{left:105%}}
@keyframes dshsb-rise{0%,100%{transform:translateY(8px) scale(.86);opacity:.35}50%{transform:translateY(-15px) scale(1.06);opacity:.9}}
@keyframes dshsb-wave{0%{transform:translateX(-4%) skewX(-4deg)}100%{transform:translateX(4%) skewX(4deg)}}
@media (prefers-color-scheme:dark){
html.dshsb-lock{background:#081226}
#dsh-station-boot{background:radial-gradient(ellipse 86% 58% at 50% 8%,#17306c 0%,rgba(23,48,108,0) 70%),linear-gradient(170deg,#0b1730 0%,#0b1730 45%,#0c1c3a 100%);color:#eef3ff}
#dsh-station-boot .dshsb-title{color:#f3f6ff}
#dsh-station-boot .dshsb-copy{color:#a8b9df}
#dsh-station-boot .dshsb-slow{color:#91a5cf}
#dsh-station-boot .dshsb-brand{background:rgba(21,37,77,.78);border-color:rgba(123,159,255,.22);color:#b9c9ff;box-shadow:0 4px 14px rgba(0,0,0,.15)}
#dsh-station-boot .dshsb-track{background:#1e3263}
#dsh-station-boot .dshsb-foot{color:#8296bd}
#dsh-station-boot .dshsb-foot b{color:#9dafff}
#dsh-station-boot .dshsb-waves path:nth-child(1){fill:#112758}
#dsh-station-boot .dshsb-waves path:nth-child(2){fill:#17336b}
#dsh-station-boot .dshsb-bubbles i{border-color:rgba(134,175,255,.2);background:radial-gradient(circle at 30% 28%,rgba(209,230,255,.25),rgba(77,107,254,.05))}
}
@media (prefers-reduced-motion:reduce){#dsh-station-boot .dshsb-mascot,#dsh-station-boot .dshsb-bubbles i,#dsh-station-boot .dshsb-waves path,#dsh-station-boot .dshsb-track i{animation:none!important}#dsh-station-boot .dshsb-track i{left:26%}}
`

/** Original chibi whale-girl mascot; inline vector, no external asset request. */
const MASCOT = `<svg class="dshsb-mascot" viewBox="0 0 240 208" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="dshsb-blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7898ff"/><stop offset=".55" stop-color="#4d6bfe"/><stop offset="1" stop-color="#3355e8"/></linearGradient>
<linearGradient id="dshsb-hair" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#7f9dff"/><stop offset=".55" stop-color="#5374f8"/><stop offset="1" stop-color="#3e5be0"/></linearGradient>
<linearGradient id="dshsb-tail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#75a8ff"/><stop offset="1" stop-color="#4669f4"/></linearGradient>
<radialGradient id="dshsb-skin" cx=".46" cy=".38" r=".72"><stop offset="0" stop-color="#fffaf5"/><stop offset="1" stop-color="#ffe8dc"/></radialGradient>
<linearGradient id="dshsb-badge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e8ff"/></linearGradient>
</defs>
<ellipse cx="122" cy="197" rx="58" ry="6.5" fill="#4d6bfe" opacity=".12"/>
<!-- whale tail behind -->
<path d="M154 168 C178 163 186 144 180 127 C176 113 188 103 201 108 C197 114 200 120 208 119 C214 131 210 156 194 171 C182 183 167 184 152 181 Z" fill="url(#dshsb-tail)"/>
<path d="M201 108 C197 114 200 120 208 119 C205 125 200 128 195 128 C191 121 194 112 201 108 Z" fill="#a8c5ff" opacity=".75"/>
<!-- flowing blue hair -->
<path d="M60 112 C48 62 78 28 121 27 C164 27 195 63 182 110 C188 139 180 166 163 178 C158 164 155 160 150 165 L92 165 C84 158 79 148 77 137 C69 132 63 124 60 112 Z" fill="url(#dshsb-hair)"/>
<path d="M67 128 C78 137 79 156 89 174 C78 168 68 146 67 128 Z" fill="#c4d5ff" opacity=".62"/>
<path d="M174 126 C168 139 168 158 157 173 C172 164 178 145 174 126 Z" fill="#c4d5ff" opacity=".42"/>
<!-- whale hood on top -->
<path d="M66 91 C64 54 90 29 122 29 C155 29 182 54 180 92 C171 78 147 68 122 68 C97 68 75 77 66 91 Z" fill="url(#dshsb-blue)"/>
<path d="M96 38 C84 38 76 45 71 56 C84 51 99 48 116 48 C103 44 100 40 96 38 Z" fill="#a9c4ff" opacity=".66"/>
<path d="M82 38 C76 24 86 18 95 25 C99 29 100 34 102 39 Z" fill="#5f7fff"/>
<path d="M162 36 C170 22 160 15 151 23 C147 27 144 33 142 38 Z" fill="#4d6bfe"/>
<!-- side hair locks -->
<path d="M66 98 C59 116 66 136 80 144 C78 128 79 112 86 101 Z" fill="#4868ee"/>
<path d="M177 98 C183 116 176 137 161 145 C164 129 163 113 156 102 Z" fill="#4868ee"/>
<!-- face -->
<ellipse cx="121.5" cy="119" rx="49" ry="44" fill="url(#dshsb-skin)"/>
<!-- fringe -->
<path d="M74 109 C83 96 92 91 103 91 C107 99 110 103 115 106 C118 98 122 92 127 86 C133 96 139 103 146 107 C148 99 151 94 156 90 C164 96 170 102 172 111 C177 83 154 66 122 66 C94 66 72 81 74 109 Z" fill="#5e7df8"/>
<path d="M124 76 C115 86 111 95 113 104 C119 96 128 87 131 80 Z" fill="#99b5ff" opacity=".56"/>
<!-- eyes, blush and smile -->
<ellipse cx="100" cy="122" rx="6.3" ry="7.4" fill="#182957"/><ellipse cx="143" cy="122" rx="6.3" ry="7.4" fill="#182957"/>
<circle cx="102" cy="119" r="2.1" fill="#fff"/><circle cx="145" cy="119" r="2.1" fill="#fff"/>
<ellipse cx="88" cy="137" rx="8" ry="3.8" fill="#ffb6bd" opacity=".62"/><ellipse cx="155" cy="137" rx="8" ry="3.8" fill="#ffb6bd" opacity=".62"/>
<path d="M116 138 Q121.5 143.5 127 138" fill="none" stroke="#8e4f67" stroke-width="2.4" stroke-linecap="round"/>
<!-- dress and fin sleeves -->
<path d="M91 160 C94 154 105 151 122 151 C139 151 150 154 152 160 L159 181 C142 190 101 190 84 181 Z" fill="url(#dshsb-blue)"/>
<path d="M105 154 Q122 168 139 154" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/>
<ellipse cx="83" cy="168" rx="11" ry="7.5" transform="rotate(22 83 168)" fill="#5f7fff"/>
<ellipse cx="160" cy="168" rx="11" ry="7.5" transform="rotate(-22 160 168)" fill="#4d6bfe"/>
<!-- tiny DSH terminal held by whale girl -->
<rect x="99" y="163" width="46" height="32" rx="9" fill="url(#dshsb-badge)" stroke="#b9d0ff" stroke-width="1.5"/>
<rect x="107" y="171" width="16" height="4" rx="2" fill="#4d6bfe"/><rect x="107" y="179" width="27" height="3.2" rx="1.6" fill="#7c9dff" opacity=".75"/><circle cx="135" cy="181" r="2.3" fill="#57c7ff"/>
<path d="M185 58 C190 53 191 48 189 43 C196 46 199 52 196 58 C193 64 185 63 185 58 Z" fill="#8ed8ff" opacity=".8"/><circle cx="193" cy="38" r="2" fill="#78cfff" opacity=".7"/>
</svg>`

export const BOOT_LOADER_HTML = `<div id="${BOOT_LOADER_ID}" role="status" aria-live="polite" aria-label="DSH 正在启动，正在叫醒鲸鱼娘" hidden>
<div class="dshsb-bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="dshsb-waves" aria-hidden="true"><svg viewBox="0 0 800 240" preserveAspectRatio="none"><path d="M0 96 C130 20 220 174 390 91 C530 22 650 178 800 77 L800 240 L0 240 Z"/><path d="M0 153 C160 77 292 216 490 129 C617 73 710 170 800 132 L800 240 L0 240 Z"/></svg></div>
<div class="dshsb-halo" aria-hidden="true"></div>
<div class="dshsb-inner">
${MASCOT}
<div class="dshsb-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="7" fill="#4d6bfe"/><path d="M6 9.3C6 9.3 9 6.8 12 8.6C14.4 10 17.7 9.8 18 12.2C17.8 15 13.6 16.2 9.7 15.3C6.3 14.5 3.8 10.4 4.6 7.8C5 9.3 5.4 10.2 6 9.3Z" fill="white"/><circle cx="8.2" cy="11.2" r=".9" fill="#4d6bfe"/></svg><span>DeepSeek Harness · Remote Station</span></div>
<h1 class="dshsb-title">正在游向你</h1>
<p class="dshsb-copy">鲸鱼娘正在整理你的工作台，马上就能继续对话</p>
<p class="dshsb-slow">首次打开需要加载较多组件，网络较慢时请多等一会儿，别关掉页面</p>
<div class="dshsb-track" aria-hidden="true"><i></i></div>
<div class="dshsb-foot"><span class="dshsb-tail-em" aria-hidden="true"></span><b>DSH</b><span>mobile</span><span>·</span><span>connecting</span></div>
</div>
</div>
<script>(function(){var el=document.getElementById('${BOOT_LOADER_ID}');if(!el)return;var w=window,d=document;if(w.top!==w.self||!w.matchMedia||!w.matchMedia('(max-width:860px)').matches){el.remove();return}el.hidden=false;d.documentElement.classList.add('dshsb-lock');var done=false,poll,slow,obs;function cleanup(){clearInterval(poll);clearTimeout(slow);if(obs)obs.disconnect()}function finish(){if(done)return;var root=d.getElementById('root');if(!root||root.childElementCount===0)return;done=true;cleanup();el.classList.add('is-leaving');w.setTimeout(function(){el.remove();d.documentElement.classList.remove('dshsb-lock')},460)}poll=w.setInterval(finish,120);slow=w.setTimeout(function(){el.classList.add('is-slow')},15000);obs=new MutationObserver(finish);obs.observe(d.documentElement,{childList:true,subtree:true});w.addEventListener('pagehide',cleanup,{once:true});finish()})();</script>`

/**
 * Structured webserver index rows contributed by this plugin.
 * @returns {import('object').Array<Record<string, any>>}
 */
export function bootLoaderInjections() {
  return [
    { kind: 'style', text: BOOT_LOADER_STYLE },
    { kind: 'html', placement: 'body', html: BOOT_LOADER_HTML },
  ]
}
