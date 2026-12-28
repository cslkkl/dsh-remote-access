/**
 * Mobile-only branded boot screen injected into the DSH index.
 * Self-contained inline WebP/CSS/JS: zero network requests, works before any app bundle arrives.
 */

import { BOOT_MASCOT_DATA_URI } from './boot-mascot.js'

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
#dsh-station-boot .dshsb-mascot{position:relative;display:block;width:min(66vw,226px);height:auto;aspect-ratio:1;object-fit:cover;border-radius:36%;box-shadow:0 20px 40px rgba(49,91,215,.2),0 0 0 1px rgba(255,255,255,.75),0 0 0 6px rgba(255,255,255,.34);animation:dshsb-float 3.6s ease-in-out infinite}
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
@media (prefers-reduced-motion:reduce){#dsh-station-boot .dshsb-mascot,#dsh-station-boot .dshsb-bubbles i,#dsh-station-boot .dshsb-waves path{animation:none!important}#dsh-station-boot .dshsb-track i{animation-duration:2.4s;animation-timing-function:linear}}
`

export const BOOT_LOADER_HTML = `<div id="${BOOT_LOADER_ID}" role="status" aria-live="polite" aria-label="DSH 正在启动，正在叫醒小肥鱼" hidden>
<div class="dshsb-bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="dshsb-waves" aria-hidden="true"><svg viewBox="0 0 800 240" preserveAspectRatio="none"><path d="M0 96 C130 20 220 174 390 91 C530 22 650 178 800 77 L800 240 L0 240 Z"/><path d="M0 153 C160 77 292 216 490 129 C617 73 710 170 800 132 L800 240 L0 240 Z"/></svg></div>
<div class="dshsb-halo" aria-hidden="true"></div>
<div class="dshsb-inner">
<img class="dshsb-mascot" src="${BOOT_MASCOT_DATA_URI}" alt="小肥鱼捧着白米饭的原创插画" width="226" height="226">
<div class="dshsb-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="7" fill="#4d6bfe"/><path d="M6 9.3C6 9.3 9 6.8 12 8.6C14.4 10 17.7 9.8 18 12.2C17.8 15 13.6 16.2 9.7 15.3C6.3 14.5 3.8 10.4 4.6 7.8C5 9.3 5.4 10.2 6 9.3Z" fill="white"/><circle cx="8.2" cy="11.2" r=".9" fill="#4d6bfe"/></svg><span>DeepSeek Harness · Remote Station</span></div>
<h1 class="dshsb-title">正在游向你</h1>
<p class="dshsb-copy">小肥鱼正在整理你的工作台，马上就能继续对话</p>
<p class="dshsb-slow">首次打开需要加载较多组件，网络较慢时请多等一会儿，别关掉页面</p>
<div class="dshsb-track" aria-hidden="true"><i></i></div>
<div class="dshsb-foot"><span class="dshsb-tail-em" aria-hidden="true"></span><b>DSH</b><span>mobile</span><span>·</span><span>connecting</span></div>
</div>
</div>
<script>(function(){var el=document.getElementById('${BOOT_LOADER_ID}');if(!el)return;var w=window,d=document;if(w.top!==w.self||!w.matchMedia||!w.matchMedia('(max-width:860px)').matches){el.remove();return}el.hidden=false;d.documentElement.classList.add('dshsb-lock');var done=false,poll,slow,obs,readySince=0;function cleanup(){clearInterval(poll);clearTimeout(slow);if(obs)obs.disconnect()}function appReady(){var root=d.getElementById('root');if(!root||root.childElementCount===0)return false;var text=(root.innerText||root.textContent||'').trim();if(text.length<24)return false;return !!root.querySelector('button,input,textarea,[contenteditable="true"],[role="dialog"]')}function finish(){if(done)return;if(!appReady()){readySince=0;return}if(!readySince){readySince=Date.now();return}if(Date.now()-readySince<360)return;done=true;cleanup();el.classList.add('is-leaving');w.setTimeout(function(){el.remove();d.documentElement.classList.remove('dshsb-lock')},460)}poll=w.setInterval(finish,120);slow=w.setTimeout(function(){el.classList.add('is-slow')},15000);obs=new MutationObserver(finish);obs.observe(d.documentElement,{childList:true,subtree:true});w.addEventListener('pagehide',cleanup,{once:true});finish()})();</script>`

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
