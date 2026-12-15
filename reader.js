(() => {
    'use strict';
    if (window !== top || document.getElementById('novel-desktop-v08'))
        return;
    const room = () => /^\/(?:[a-z]{2}\/)?rooms\//.test(location.pathname);
    const host = document.createElement('div');
    host.id = 'novel-desktop-v08';
    Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '2147483647', pointerEvents: 'none' });
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
:host{font:14px/1.5 system-ui,sans-serif;color:#eee} *{box-sizing:border-box} [hidden]{display:none!important} button,textarea{font:inherit} button{background:#37343d;color:#fff;border:1px solid #625e69;border-radius:6px;padding:8px 13px;cursor:pointer} button:disabled{opacity:.4;cursor:default} .launch{position:absolute;right:24px;top:90px;pointer-events:auto;box-shadow:0 4px 16px #0007} .reader{position:absolute;inset:0;background:#252321;pointer-events:auto;display:flex;flex-direction:column;align-items:center;padding:clamp(12px,2vw,28px);gap:12px;overflow:hidden} .bar,.foot,.composer,.spread{width:min(1360px,100%)} .bar,.foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none} .spread{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);flex:1;min-height:0;box-shadow:0 12px 30px #0008} .page{background:#f4ecdb;color:#382e25;padding:clamp(16px,3vw,56px);overflow:auto;min-width:0;font:clamp(15px,1.25vw,21px)/1.85 Georgia,'Batang',serif;overflow-wrap:anywhere} .page:first-child{background:linear-gradient(90deg,#f4ecdb 94%,#d9cbb2);border-right:1px solid #b9a98e} .page p{margin:0 0 .8em;white-space:pre-wrap} .page .narration{color:#625b50;text-indent:1em;font-weight:400;line-height:1.9;margin-bottom:1em} .page .dialogue{color:#211c18;font-weight:700;line-height:1.75;margin:0 0 1em;padding-left:.85em;border-left:2px solid #b6a48a} .page small{color:#783b32;display:block;font-family:system-ui,sans-serif;font-size:.82em;font-weight:750;letter-spacing:.035em;margin:1.1em 0 .55em} .page small:first-child{margin-top:0} .page img{width:100%;height:100%;object-fit:contain} .composer{display:flex;flex-direction:column;gap:6px;flex:none} .entry{display:flex;gap:8px;align-items:stretch} textarea{resize:vertical;min-height:60px;max-height:22vh;flex:1;min-width:0;background:#34312f;border:1px solid #72695e;border-radius:8px;color:#fff;padding:10px} .hint{font-size:12px;color:#c7beb2;overflow-wrap:anywhere} .foot{justify-content:center;flex-wrap:wrap} .spacer{flex:1} .status{min-height:18px} @media(max-width:650px){.reader{padding:8px;gap:6px}.bar{flex-wrap:wrap}.page{padding:10px}.launch{right:8px;top:65px}}
.reading-area{display:flex;gap:16px;width:min(1660px,100%);flex:1;min-height:0}.reading-area .spread{width:auto;flex:1;min-width:0}.state-panel{width:clamp(210px,21vw,300px);flex:none;background:#34312f;border:1px solid #655a4b;border-radius:8px;padding:18px;overflow:auto;overflow-wrap:anywhere}.state-panel h2{font-size:16px;margin:0 0 14px;color:#f4ecdb}.state-panel dl{margin:0}.state-panel dt{color:#d6b994;font-weight:650;margin-top:12px}.state-panel dd{margin:3px 0 0;white-space:pre-wrap;color:#eee}.state-panel h3{font-size:13px;color:#e7b9ac;border-bottom:1px solid #655a4b;padding-bottom:5px;margin:16px 0 5px}.choices{display:flex;gap:6px;flex-wrap:wrap;max-height:25vh;overflow:auto}.choices button{text-align:left;flex:1 1 220px;white-space:pre-wrap}.choices button.direct{flex:0 1 auto;background:#5b4a38}.choice-label{font-size:13px;color:#e7c9a1} @media(max-width:850px){.reading-area{gap:6px}.state-panel{width:clamp(130px,25vw,200px);padding:10px}.page{padding:12px}}
.page{line-height:1.55;padding:clamp(16px,2.5vw,44px);min-height:0;overflow:hidden}.page p{margin:0 0 .34em}.page .narration{line-height:1.58;margin:0 0 .36em}.page .dialogue{line-height:1.52;margin:0 0 .36em}.page small{margin:.55em 0 .22em}.page img{display:block;max-height:100%;height:100%;width:100%;object-fit:contain}.measure{position:fixed!important;left:-100000px!important;top:0!important;visibility:hidden!important;pointer-events:none!important;box-shadow:none!important;border-right:none!important}.page.tiny{overflow:auto}
.page{font-family:"Pretendard","SUIT","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;letter-spacing:-.025em}.page .dialogue{font-weight:650}.page small{font-family:inherit;letter-spacing:0}.bar button,.foot button{border-radius:10px}.snapshot-note{color:#e7c9a1;font-size:13px;max-width:1360px;width:100%;min-height:20px}.snapshot-note[data-phase="failed"]{color:#ffb4a8}.snapshot-note[data-phase="complete"]{color:#bce3b6}.spread{position:relative;perspective:1500px}.turn-cover,.turn-leaf{position:absolute;pointer-events:none}.turn-cover{z-index:1}.turn-leaf{z-index:2;transform-style:preserve-3d}.turn-face{position:absolute;inset:0;backface-visibility:hidden}.turn-face.back{transform:rotateY(180deg)}@media(prefers-reduced-motion:reduce){.page{animation:none!important}}
.ad-notice{width:min(1360px,100%);flex:none;background:#40382e;border:1px solid #a28a65;border-radius:9px;padding:10px 14px;display:flex;align-items:center;gap:12px;color:#f4e6cf}.ad-notice span{flex:1}
.answer-tools{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap}.answer-tools .hint{margin-right:auto}.answer-tools button{padding:4px 10px}.answer-request{position:absolute;inset:0;display:grid;place-items:center;background:#0009;z-index:5}.answer-request>div{width:min(360px,92%);padding:20px;background:#34312f;border:1px solid #72695e;border-radius:12px;display:flex;flex-direction:column;gap:12px}.answer-request input{font:inherit;min-width:0;width:100%;background:#34312f;border:1px solid #72695e;border-radius:8px;color:#fff;padding:10px}.answer-request b,.answer-request .hint{text-align:center}.answer-request .actions button{flex:1}.answer-request .actions{display:flex;justify-content:flex-end;gap:8px}.answer-request .hint{white-space:pre-wrap;max-height:160px;overflow:auto}
</style><button class="launch" id="launch" hidden>📖 책으로 읽기</button><section class="reader" id="reader" hidden aria-label="소설 읽기 모드"><div class="bar"><b>Zeta Novel Lab · Desktop v1.0.18</b><span class="spacer"></span><button id="snapshotCreate" disabled title="최신 응답의 제타 스냅샷 기능">스냅샷 생성</button><button id="close">채팅으로 돌아가기</button></div><div class="ad-notice" id="adNotice" role="alert" hidden><span>광고 시청이 필요합니다. 원본 채팅에서 광고를 시청한 뒤 책 모드로 돌아와 주세요.</span><button id="adExit">채팅으로 돌아가기</button></div><div class="ad-notice" id="limitNotice" role="alert" hidden><span>웹 일일 대화 한도에 도달했습니다. 매일 오전 9시에 초기화됩니다. 기존 이야기는 계속 읽을 수 있습니다.</span><button id="limitExit">채팅으로 돌아가기</button></div><div class="ad-notice" id="conversationNotice" role="alert" hidden><span id="conversationMessage"></span><button id="conversationExit">채팅으로 돌아가기</button></div><div class="reading-area"><div class="spread"><article class="page" id="left"></article><article class="page" id="right"></article></div><aside class="state-panel" id="statePanel" hidden><h2>현재 이야기 상태</h2><dl id="stateFields"></dl></aside></div><div class="foot"><button id="history" disabled>이전 기록 불러오기</button><button id="prev">‹ 이전</button><span id="num">연결 중</span><button id="next">다음 ›</button><button id="latest">최신</button></div><div class="composer"><div class="answer-tools" id="answerTools" hidden><span id="answerHint" class="hint"></span><button id="answerReport">신고</button><button id="answerEdit">수정</button><button id="answerAI">AI 수정</button><button id="answerPrevious" title="이전 답변 후보" hidden>‹</button><button id="answerNext">↻ 재생성</button></div><div id="choiceArea" hidden><div class="choice-label">다음 행동 선택</div><div class="choices" id="choices"></div></div><div class="entry" id="entry"><textarea id="draft" maxlength="5000" placeholder="다음 이야기 입력 (*지문*, 일반 대사)"></textarea><button id="asterisk" title="선택 영역을 지문으로 표시">*</button><button id="answerCancel" hidden>취소</button><button id="send" disabled>전송</button></div><div class="hint" id="info"></div><div class="hint status" id="status" role="status"></div><div class="snapshot-note" id="snapshotNote" role="status" hidden></div></div><div class="answer-request" id="answerRequest" role="dialog" aria-modal="true" aria-label="AI 수정" hidden><div><b id="answerRequestTitle">어떻게 고쳐드릴까요?</b><span class="hint" id="answerRequestNotice"></span><input type="text" id="answerRequestText" placeholder="원하는 수정 방향을 입력하세요."><div class="actions"><button id="answerRequestCancel">취소</button><button id="answerRequestConfirm">수정 요청</button></div></div></div></section>`;
    const $ = id => root.getElementById(id);
    let pages = [], page = 0, follow = false, latest = null, busy = false, polling = false, epoch = 0, route = location.pathname;
    let draftScope = route;
    let initialCollection = false;
    let snapshotUI = null;

    function sceneRun() {
        const frames = [...document.querySelectorAll('iframe[title="scene"]')];
        const runs = frames.filter(f => f.getClientRects().length && !f.hidden).map(f => {
            try {
                const u = new URL(f.src);
                const p = new URLSearchParams(u.hash.slice(1));
                return u.origin === 'https://frame.pingpong.ai' && u.pathname === '/v2/index.html' && p.get('host') === 'https://zeta-ai.io' ? p.get('run') : null;
            }
            catch {
                return null;
            }
        }).filter(Boolean);
        return runs.length === 1 ? runs[0] : null;
    }
    const request = (action, text, choice) => {
        const run = sceneRun();
        if (!run) {
            return Promise.resolve({ ok: false, error: '제타 채팅 프레임 주소 준비 중' });
        }
        const task = chrome.runtime.sendMessage({
            channel: 'novel-v08',
            action,
            text,
            choice,
            run
        });
        if (action !== 'snapshot')
            return task;
        let timer;
        return Promise.race([task, new Promise(resolve => {
                timer = setTimeout(() => resolve({ ok: false, error: '채팅 프레임 응답 대기 중 · 자동 재연결' }), 18000);
            })]).finally(() => clearTimeout(timer));
    };
    const status = t => {
        $('status').textContent = t;
    };
    // Layout data is independent of the source message list. Each fragment retains a source anchor.
    let story = [], storySignature = '', layoutSignature = '', layoutPending = false;
    const rendered = new Map();
    let pageTurn = null;

    function cancelPageTurn() {
        if (!pageTurn)
            return;
        const turn = pageTurn;
        pageTurn = null;
        turn.animation.cancel();
        turn.leaf.remove();
        turn.cover.remove();
    }
    const maxPage = () => Math.max(0, Math.floor((pages.length - 1) / 2) * 2);

    function makeBlock(b) {
        const p = document.createElement('p');
        p.className = b.type;
        p.textContent = b.text;
        return p;
    }

    function appendBlock(dst, b) {
        if (b.speaker) {
            const label = document.createElement('small');
            label.textContent = b.speaker;
            dst.append(label);
        }
        dst.append(makeBlock(b));
    }

    function appendImage(dst, media) {
        try {
            const u = new URL(media.src);
            if (u.protocol === 'https:' && u.hostname === 'image.zeta-ai.io') {
                const img = document.createElement('img');
                img.src = u.href;
                img.alt = '이야기 삽화';
                dst.append(img);
            }
        }
        catch { }
    }

    function render(reset = false) {
        if (pageTurn && (reset || [['left', page], ['right', page + 1]].some(([id, i]) => rendered.get(id) !== JSON.stringify(pages[i]))))
            cancelPageTurn();
        for (const [id, i] of [['left', page], ['right', page + 1]]) {
            const dst = $(id), m = pages[i], signature = JSON.stringify(m);
            if (!reset && rendered.get(id) === signature)
                continue;
            rendered.set(id, signature);
            dst.replaceChildren();
            dst.scrollTop = 0;
            dst.classList.toggle('tiny', !!m?.tiny);
            if (m?.image)
                appendImage(dst, m.image);
            else
                for (const b of m?.blocks || [])
                    appendBlock(dst, b);
        }
        $('num').textContent = pages.length ? `${page + 1}–${Math.min(page + 2, pages.length)} / ${pages.length}` : '본문 없음';
        $('prev').disabled = page === 0;
        $('next').disabled = page + 2 >= pages.length;
        renderAnswerControls();
    }
    const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });

    function paginate() {
        const left = $('left'), right = $('right'), w = Math.min(left.clientWidth, right.clientWidth), h = Math.min(left.clientHeight, right.clientHeight);
        if (w < 1 || h < 1)
            return;
        const cs = getComputedStyle(left), sig = [w, h, cs.font, cs.padding, storySignature].join('|');
        if (sig === layoutSignature)
            return;
        layoutSignature = sig;
        const anchor = pages[page]?.blocks?.[0] || pages[page]?.anchor;
        const measure = document.createElement('article');
        measure.className = 'page measure';
        Object.assign(measure.style, { width: w + 'px', height: h + 'px', background: 'none' });
        $('reader').append(measure);
        const result = [];
        let blocks = [];
        const fits = () => measure.scrollHeight <= measure.clientHeight;
        const flush = () => {
            if (blocks.length) {
                result.push({ blocks, anchor: blocks[0] });
                blocks = [];
            }
            measure.replaceChildren();
        };

        function put(b) {
            appendBlock(measure, b);
            if (fits()) {
                blocks.push(b);
                return true;
            }
            measure.lastChild.remove();
            if (b.speaker)
                measure.lastChild.remove();
            return false;
        }
        try {
            for (const m of story) {
                if (m.type === 'text')
                    for (const [bi, raw] of (m.blocks || []).entries()) {
                        const text = raw.type === 'dialogue' ? '“' + raw.text + '”' : raw.text;
                        if (!text)
                            continue;
                        const chars = Array.from(graphemes.segment(text), x => x.segment);
                        let offset = 0;
                        while (offset < chars.length) {
                            const base = {
                                type: raw.type,
                                speaker: offset === 0 ? (raw.speaker || (bi === 0 ? m.speaker : '')) : undefined,
                                id: m.id,
                                index: m.index,
                                bi,
                                offset
                            };
                            const full = { ...base, text: chars.slice(offset).join('') };
                            if (put(full))
                                break;
                            // Prefer keeping a whole paragraph together if it fits on an empty page.
                            if (blocks.length) {
                                const saved = blocks;
                                measure.replaceChildren();
                                appendBlock(measure, full);
                                const whole = fits();
                                measure.replaceChildren();
                                for (const x of saved)
                                    appendBlock(measure, x);
                                if (whole) {
                                    flush();
                                    continue;
                                }
                            }
                            let lo = 0, hi = chars.length - offset;
                            while (lo < hi) {
                                const mid = Math.ceil((lo + hi) / 2);
                                const fragment = { ...base, text: chars.slice(offset, offset + mid).join('') };
                                appendBlock(measure, fragment);
                                const ok = fits();
                                measure.lastChild.remove();
                                if (fragment.speaker)
                                    measure.lastChild.remove();
                                if (ok)
                                    lo = mid;
                                else
                                    hi = mid - 1;
                            }
                            if (!lo) {
                                if (blocks.length) {
                                    flush();
                                    continue;
                                }
                                // Very small viewport: preserve content with scroll fallback.
                                result.push({ blocks: [full], anchor: base, tiny: true });
                                break;
                            }
                            // Prefer a whitespace boundary without wasting much of the fitted line range.
                            let cut = lo;
                            for (let k = lo; k > Math.max(0, lo - 16); k--) {
                                if (/\s/.test(chars[offset + k - 1])) {
                                    cut = k;
                                    break;
                                }
                            }
                            put({ ...base, text: chars.slice(offset, offset + cut).join('') });
                            offset += cut;
                            flush();
                        }
                    }
                const images = m.type === 'image' ? (m.images?.length ? m.images : [m]) : (m.images || []);
                for (const [mi, image] of images.entries()) {
                    flush();
                    result.push({ image, anchor: { id: m.id, index: m.index, bi: -1, offset: mi } });
                }
            }
            flush();
        }
        finally {
            measure.remove();
        }
        pages = result;
        if (follow)
            page = maxPage();
        else if (anchor) {
            let i = -1;
            for (let n = 0; n < pages.length; n++) {
                const a = pages[n];
                if (a.image) {
                    if (anchor.bi === -1 && (a.anchor.id === anchor.id || a.anchor.index === anchor.index) && a.anchor.offset === anchor.offset) {
                        i = n;
                        break;
                    }
                }
                else
                    for (const x of a.blocks) {
                        if ((x.id === anchor.id || x.index === anchor.index) && x.bi === anchor.bi && x.offset <= anchor.offset)
                            i = n;
                    }
            }
            page = i >= 0 ? Math.floor(i / 2) * 2 : Math.min(page, maxPage());
        }
        else
            page = Math.min(page, maxPage());
        render();
    }

    function scheduleLayout() {
        cancelPageTurn();
        if (layoutPending || $('reader').hidden)
            return;
        layoutPending = true;
        requestAnimationFrame(() => {
            layoutPending = false;
            if (!$('reader').hidden)
                paginate();
        });
    }
    const resizeObserver = new ResizeObserver(scheduleLayout);
    resizeObserver.observe($('left'));
    resizeObserver.observe($('right'));
    document.fonts?.ready.then(() => {
        layoutSignature = '';
        scheduleLayout();
    });
    let optionSignature = '', stateSignature = '', explicitStatus = null;

    function readStatusSetting() {
        const candidates = document.querySelectorAll('[role="switch"],input[type="checkbox"],button[aria-checked],button[aria-pressed]');
        for (const el of candidates) {
            const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
            const label = [el.getAttribute('aria-label'), ...ids.map(id => document.getElementById(id)?.textContent), ...(el.labels ? [...el.labels].map(l => l.textContent) : []), el.textContent, el.parentElement?.textContent].filter(Boolean).map(x => x.trim());
            if (!label.some(x => /^(현재\s*상태(?:창)?|상태창)(?:\s*(표시|설정|사용))?$/.test(x)))
                continue;
            const value = el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed') ?? (el.matches('input[type="checkbox"]') ? String(el.checked) : null);
            if (value === 'true' || value === 'false') {
                explicitStatus = value === 'true';
                break;
            }
        }
    }
    const settingObserver = new MutationObserver(() => {
        readStatusSetting();
        if (!$('reader').hidden)
            renderState();
    });
    settingObserver.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'aria-pressed', 'checked'] });
    document.addEventListener('change', () => {
        readStatusSetting();
        if (!$('reader').hidden)
            renderState();
    }, true);

    function renderState() {
        const fields = explicitStatus === false ? [] : (latest?.statusFields || []), signature = JSON.stringify(fields);
        if (signature === stateSignature)
            return;
        stateSignature = signature;
        $('statePanel').hidden = !fields.length;
        $('stateFields').replaceChildren();
        let group = '';
        for (const field of fields) {
            if (field.group && field.group !== group) {
                const h = document.createElement('h3');
                h.textContent = field.group;
                $('stateFields').append(h);
                group = field.group;
            }
            const dt = document.createElement('dt'), dd = document.createElement('dd');
            dt.textContent = field.label;
            dd.textContent = field.value;
            $('stateFields').append(dt, dd);
        }
    }

    function detectDailyLimit() {
        const normalize = t => (t || '').replace(/\s+/g, ' ').trim();
        const visible = e => e.getClientRects().length > 0 && !e.closest('[hidden],[aria-hidden="true"]') && getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity !== '0';
        return [...document.querySelectorAll('h2')].some(h => normalize(h.textContent) === '아쉽지만 오늘은 여기까지!' && visible(h) && [...h.parentElement.querySelectorAll('p')].some(p => visible(p) && normalize(p.textContent).includes('웹 일일 한도는 매일 오전 9시에 초기화돼요.')));
    }

    function detectAd() {
        // The actual Zeta pre-ad upsell sheet; ordinary top banners do not block play.
        for (const pane of document.querySelectorAll('[data-sentry-component="PassAdNudgeBottomSheetFixedPane"]')) {
            const button = [...pane.querySelectorAll('button')].find(b => b.textContent.trim() === '그냥 계속 광고 볼게요');
            if (button && button.getClientRects().length && !button.closest('[hidden],[aria-hidden="true"]') && getComputedStyle(button).visibility !== 'hidden' && getComputedStyle(pane).opacity !== '0')
                return true;
        }
        const selector = '[role="dialog"],[role="alertdialog"],dialog[open],[aria-modal="true"],[data-testid*="rewarded-ad" i],[data-testid*="advertisement" i],[data-testid*="ad-modal" i],[data-testid*="ad-overlay" i],[data-testid*="ad-dialog" i],[role="alert"],[data-sonner-toast]';
        for (const e of document.querySelectorAll(selector)) {
            if (!e.getClientRects().length || e.closest('[hidden],[aria-hidden="true"]') || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).opacity === '0')
                continue;
            const text = (e.innerText || e.textContent || '').trim().slice(0, 1200), label = e.getAttribute('aria-label') || '', test = e.getAttribute('data-testid') || '';
            if (/rewarded-ad|advertisement|ad-modal|ad-overlay|ad-dialog/i.test(test) || /광고\s*(시청|보기|보고|재생|가\s*끝|를\s*시청|를\s*보)|(?:watch|view|play)\s+(?:an?\s+|the\s+)?(?:rewarded\s+)?ad\b|advertisement|rewarded ad/i.test(text + ' ' + label))
                return true;
        }
        for (const e of document.querySelectorAll('iframe[title],iframe[aria-label]')) {
            if (e.closest('[data-sentry-component="GoogleAdBanner"]'))
                continue;
            const label = (e.title || '') + ' ' + (e.getAttribute('aria-label') || '');
            const r = e.getBoundingClientRect();
            if (r.width >= 200 && r.height >= 150 && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]') && /광고|advertisement|rewarded ad/i.test(label))
                return true;
        }
        return false;
    }
    let frameAd = false, frameLimit = false, frameCooldown = false, frameResponse = null;
    let submittedDraft = null, restoredDraft = null;
    // Reader preview survives incomplete snapshots until the native user row is confirmed.
    let sendPreview = null, previewRun = null, sendRevision = 0;

    function setStory(next) {
        story = next;
        storySignature = JSON.stringify(next);
        paginate();
    }

    function clearSendPreview() {
        if (sendPreview) {
            const id = sendPreview.id;
            sendPreview = null;
            previewRun = null;
            setStory(story.filter(m => m.id !== id));
        }
    }
    // Compare the displayed text, not markup or temporary DOM keys. Index bounds
    // prevent an identical earlier message from acknowledging this submission.
    const previewText = m => (m.blocks || []).map(b => b.text).join('').replace(/[\s*]/g, '');

    function reconcilePreview(messages, state) {
        if (!sendPreview)
            return messages;
        const run = sceneRun();
        if ((previewRun && run && previewRun !== run) || state === 'failed' || state === 'unconfirmed') {
            sendPreview = null;
            previewRun = null;
            return messages;
        }
        const expected = previewText(sendPreview);
        const candidates = messages.filter(m => m.type === 'text' && m.index >= sendPreview.index && !/^local-reply/.test(m.id) && (previewText(m) === expected || (sendPreview.fromChoice && m.isUser)));
        const native = candidates.find(m => /^message-/.test(m.id));
        const provisional = candidates.find(m => /^(pending-user|preview-user)/.test(m.id));
        if (native) {
            // While the turn is unresolved, retain a fallback even if the native row
            // temporarily disappears on the next virtualized DOM snapshot.
            if (state === null) {
                sendPreview = null;
                previewRun = null;
            }
            return messages.filter(m => m !== provisional || m.index !== native.index);
        }
        if (provisional)
            return messages;
        // A successful fetch alone does not acknowledge a submitted message.
        return [...messages, sendPreview].sort((a, b) => a.index - b.index);
    }
    const conversationBlocked = () => frameCooldown || (frameResponse === 'failed' || frameResponse === 'unconfirmed');

    function updateConversation(s) {
        if (typeof s?.cooldown === 'boolean')
            frameCooldown = s.cooldown;
        if (s && Object.hasOwn(s, 'responseState')) {
            frameResponse = s.responseState;
            // Only remove a draft that we restored ourselves and that has not been edited.
            if (frameResponse === 'failed' && submittedDraft !== null) {
                if (!$('draft').value) {
                    $('draft').value = submittedDraft;
                    restoredDraft = submittedDraft;
                }
                submittedDraft = null;
            }
            else if (frameResponse === null) {
                if (restoredDraft !== null && $('draft').value === restoredDraft)
                    $('draft').value = '';
                restoredDraft = null;
                submittedDraft = null;
            }
            else if (frameResponse === 'unconfirmed')
                submittedDraft = null;
        }
    }
    const limitBlocked = () => detectDailyLimit() || frameLimit;
    const playBlocked = () => adBlocked() || limitBlocked() || conversationBlocked() || frameResponse === 'waiting';
    const adBlocked = () => detectAd() || frameAd;

    function renderChoices() {
        const c = latest?.choices, active = !!c?.recognized && !latest?.ready;
        $('choiceArea').hidden = !active;
        $('entry').hidden = active;
        const locked = busy || initialCollection || !!latest?.collecting || playBlocked() || answerLocked();
        const signature = JSON.stringify([c, active, locked]);
        if (signature === optionSignature)
            return;
        optionSignature = signature;
        $('choices').replaceChildren();
        if (!active)
            return;
        for (const item of c.options) {
            const b = document.createElement('button');
            b.textContent = item.text;
            b.disabled = locked || !item.enabled;
            b.onclick = () => runChoice('choose', { revision: c.revision, index: item.index, text: item.text });
            $('choices').append(b);
        }
        if (c.direct) {
            const b = document.createElement('button');
            b.className = 'direct';
            b.textContent = '직접 입력';
            b.disabled = locked;
            b.onclick = () => runChoice('direct', { revision: c.revision });
            $('choices').append(b);
        }
        if (!c.options.length) {
            const t = document.createElement('span');
            t.textContent = '선택지 확인 중 · 필요하면 직접 입력을 선택하세요.';
            $('choices').append(t);
        }
    }

    async function runChoice(action, choice) {
        if (busy || initialCollection || playBlocked() || answerLocked())
            return;
        const token = epoch;
        busy = true;
        if (action === 'choose') {
            sendRevision++;
            follow = true;
            showSendPreview(choice.text, true);
        }
        controls();
        status(action === 'choose' ? '제타 선택지 실행 중' : '직접 입력 전환 중');
        try {
            const r = await request(action, undefined, choice);
            if (token !== epoch)
                return;
            updateConversation(r);
            if (r?.dailyLimit)
                frameLimit = true;
            if (r?.adRequired)
                frameAd = true;
            if (r?.ok) {
                status(action === 'choose' ? '선택지 버튼 실행됨 · 제타 응답 반영 대기' : '직접 입력 전환 요청됨');
            }
            else {
                if (action === 'choose')
                    clearSendPreview();
                status(r?.error || '선택지 실행 실패');
            }
        }
        catch (e) {
            if (token === epoch) {
                if (action === 'choose')
                    clearSendPreview();
                status('실행 결과 확인 불가: ' + e.message + ' (자동 재시도 없음)');
            }
        }
        finally {
            busy = false;
            latest = null;
            controls();
            poll();
        }
    }
    let answerEdit = null;
    const answerLocked = () => !!answerEdit || !!latest?.answerJob || !!latest?.answerForm;

    function leaveAnswerEdit() {
        if (!answerEdit)
            return;
        if (answerEdit.kind === 'edit')
            $('draft').value = answerEdit.savedDraft;
        answerEdit = null;
        $('answerRequest').hidden = true;
        $('answerRequestText').value = '';
        $('draft').placeholder = '다음 이야기 입력 (*지문*, 일반 대사)';
        $('send').textContent = '전송';
    }

    function renderAnswerControls() {
        const c = latest?.answerControl, j = latest?.answerJob;
        const locked = busy || initialCollection || playBlocked() || answerLocked() || snapshotUI?.phase === 'generating' || !!latest?.pending || page !== maxPage();
        $('answerTools').hidden = !c && !j && !answerEdit;
        $('answerHint').textContent = j?.message || (!answerEdit && latest?.answerForm ? '원본 채팅에서 열려 있는 수정 화면을 확인하세요.' : null) || (page !== maxPage() ? '최신 페이지에서 마지막 답변을 수정할 수 있습니다.' : '마지막 AI 답변');
        const buttons = {
            report: 'answerReport',
            edit: 'answerEdit',
            ai: 'answerAI',
            previous: 'answerPrevious',
            next: 'answerNext'
        };
        for (const [kind, id] of Object.entries(buttons))
            $(id).disabled = locked || !c?.available?.[kind];
        $('answerPrevious').hidden = !c?.arrow;
        $('answerNext').textContent = c?.arrow ? '›' : '↻ 재생성';
        $('answerNext').title = c?.arrow ? '다음 답변 후보 또는 재생성' : '답변 재생성';
        $('answerCancel').hidden = answerEdit?.kind !== 'edit';
        $('asterisk').disabled = answerLocked() && answerEdit?.kind !== 'edit';
        if (answerEdit?.kind === 'edit') {
            $('choiceArea').hidden = true;
            $('entry').hidden = false;
            $('draft').maxLength = answerEdit.maxLength;
            $('draft').placeholder = '마지막 AI 답변 수정';
            $('send').textContent = '수정 완료';
            $('send').disabled = busy || playBlocked() || !$('draft').value.trim() || $('draft').value.length > answerEdit.maxLength;
            $('answerCancel').disabled = busy;
        }
        else if (answerLocked())
            $('send').disabled = true;
        if (answerEdit?.kind === 'ai') {
            $('answerRequestConfirm').disabled = busy || playBlocked() || !$('answerRequestText').value.trim() || $('answerRequestText').value.length > answerEdit.maxLength;
            $('answerRequestCancel').disabled = busy;
        }
        if (answerLocked()) {
            $('snapshotCreate').disabled = true;
            $('history').disabled = true;
        }
    }

    async function runAnswerAction(kind) {
        const c = latest?.answerControl;
        if (!c?.available?.[kind] || busy || initialCollection || playBlocked() || answerLocked() || page !== maxPage())
            return;
        const token = epoch;
        sendRevision++;
        busy = true;
        follow = true;
        controls();
        status('제타 답변 기능 실행 중');
        try {
            const r = await request('answerAction', undefined, { kind, revision: c.revision, id: c.id });
            if (token !== epoch)
                return;
            updateConversation(r);
            if (r?.dailyLimit)
                frameLimit = true;
            if (r?.adRequired)
                frameAd = true;
            if (r?.native) {
                close();
                return;
            }
            if (!r?.ok) {
                status(r?.error || '답변 기능 실행 실패');
                return;
            }
            if (r.form) {
                answerEdit = { ...r.form, savedDraft: $('draft').value };
                if (r.form.kind === 'edit') {
                    $('draft').value = r.form.text;
                    $('draft').focus();
                }
                else {
                    $('answerRequestText').value = r.form.text;
                    $('answerRequestText').maxLength = r.form.maxLength;
                    $('answerRequestTitle').textContent = r.form.title || '어떻게 고쳐드릴까요?';
                    $('answerRequestNotice').textContent = r.form.notice || '어떤 점이 달라지면 좋을지 알려주세요';
                    $('answerRequestConfirm').textContent = r.form.label || '수정 요청';
                    $('answerRequest').hidden = false;
                    $('answerRequestText').focus();
                }
                status('제타 답변 수정 중');
            }
            else
                status('제타 답변 변경 요청 전달 완료');
        }
        catch (e) {
            if (token === epoch)
                status('답변 기능 실행 결과 확인 불가 · 원본 채팅에서 확인하세요 (자동 재시도 없음)');
        }
        finally {
            busy = false;
            latest = null;
            controls();
            poll();
        }
    }

    async function submitAnswerEdit(cancel = false) {
        const f = answerEdit;
        if (!f || busy || (!cancel && playBlocked()))
            return;
        const text = f.kind === 'edit' ? $('draft').value : $('answerRequestText').value;
        if (!cancel && (!text.trim() || text.length > f.maxLength))
            return;
        const token = epoch;
        sendRevision++;
        busy = true;
        controls();
        try {
            const r = await request(cancel ? 'answerCancel' : 'answerSubmit', text, { token: f.token });
            if (token !== epoch)
                return;
            if (r?.native) {
                close();
                return;
            }
            if (!r?.ok) {
                status(r?.error || '수정 요청 실패');
                return;
            }
            leaveAnswerEdit();
            status(cancel ? '답변 수정 취소' : '제타 답변 수정 요청 전달 완료');
        }
        catch (e) {
            if (token === epoch)
                status('수정 결과 확인 불가 · 원본 채팅에서 확인하세요 (자동 재시도 없음)');
        }
        finally {
            busy = false;
            latest = null;
            controls();
            poll();
        }
    }
    for (const [kind, id] of Object.entries({
        report: 'answerReport',
        edit: 'answerEdit',
        ai: 'answerAI',
        previous: 'answerPrevious',
        next: 'answerNext'
    }))
        $(id).onclick = () => runAnswerAction(kind);
    $('answerCancel').onclick = () => submitAnswerEdit(true);
    $('answerRequestCancel').onclick = () => submitAnswerEdit(true);
    $('answerRequestConfirm').onclick = () => submitAnswerEdit();
    $('answerRequestText').oninput = controls;

    function controls() {
        const limited = limitBlocked(), blocked = playBlocked();
        $('limitNotice').hidden = !limited;
        $('adNotice').hidden = limited || !adBlocked();
        $('conversationNotice').hidden = limited || adBlocked() || !conversationBlocked();
        $('conversationMessage').textContent = frameCooldown ? '대화가 일시적으로 제한되었습니다. 원본 채팅에서 확인해 주세요.' : frameResponse === 'unconfirmed' ? 'AI 응답 상태를 확인할 수 없습니다. 원본 채팅에서 확인해 주세요.' : 'AI 답변이 생성되지 않았습니다. 원본 채팅에서 대화 상태를 확인해 주세요.';
        renderState();
        renderChoices();
        const job = snapshotUI;
        const note = $('snapshotNote');
        note.hidden = !job;
        note.dataset.phase = job?.phase || '';
        note.textContent = job?.message || '';
        $('history').disabled = adBlocked() || busy || !latest?.ok || !!latest?.historyComplete || job?.phase === 'generating';
        $('history').textContent = latest?.historyComplete ? '전체 기록 수집됨' : '이전 기록 불러오기';
        $('snapshotCreate').textContent = latest?.snapshotControl?.failed ? '스냅샷 생성 실패' : latest?.snapshotControl?.cost ? '스냅샷 생성 (' + latest.snapshotControl.cost + ')' : '스냅샷 생성';
        $('snapshotCreate').disabled = !!latest?.snapshotControl?.failed || blocked || busy || initialCollection || !latest?.snapshotControl?.enabled || job?.phase === 'generating' || (job?.phase === 'unconfirmed' && (job.index == null || job.index === latest?.snapshotControl?.index));
        $('snapshotCreate').title = latest?.snapshotControl?.enabled ? '최신 AI 응답의 스냅샷 생성' : '제타의 스냅샷 생성 버튼을 찾지 못했거나 현재 사용할 수 없습니다.';
        const text = $('draft').value;
        const conflict = !!latest?.draft && latest.draft !== text;
        $('send').disabled = blocked || busy || initialCollection || !latest?.ready || latest.pending || conflict || !text.trim() || text.length > (latest?.maxLength || 5000);
        $('draft').maxLength = latest?.maxLength || 5000;
        $('info').textContent = `${innerWidth}×${innerHeight} · iframe ${latest?.width ?? '–'}×${latest?.height ?? '–'} · 본문 ${pages.length}개 · ${limited ? '일일 대화 한도 도달' : frameCooldown ? '일시적 대화 제한' : frameResponse === 'unconfirmed' ? 'AI 응답 확인 불가 · 채팅 확인 필요' : frameResponse === 'failed' ? 'AI 답변 미생성 · 채팅 확인 필요' : frameResponse === 'waiting' ? 'AI 답변 확인 중' : busy ? '작업 중' : latest?.choices?.recognized && !latest?.ready ? '선택지 모드' : latest?.pending ? 'AI 응답 진행 중' : conflict ? '기존 채팅 초안과 다름 (채팅에서 확인)' : latest?.ready ? '직접 입력 가능' : '제타 입력창 대기 중'}`;
        renderAnswerControls();
    }

    function accept(s) {
        updateConversation(s);
        if (typeof s?.dailyLimit === 'boolean')
            frameLimit = s.dailyLimit;
        if (typeof s?.adRequired === 'boolean')
            frameAd = s.adRequired;
        if (!s?.ok) {
            latest = null;
            controls();
            status(s?.error || '채팅 프레임 연결 중');
            return;
        }
        if (!latest && initialCollection)
            status('채팅 프레임 연결됨');
        latest = s;
        snapshotUI = s.snapshotJob || null;
        const next = reconcilePreview(s.messages.filter(m => m.type === 'text' || m.type === 'image'), frameResponse);
        const signature = JSON.stringify(next);
        if (signature !== storySignature) {
            story = next;
            storySignature = signature;
        }
        controls();
        paginate();
        controls();
    }

    async function poll() {
        if (polling || busy || $('reader').hidden)
            return;
        polling = true;
        const token = epoch, revision = sendRevision;
        try {
            const s = await request('snapshot');
            if (token === epoch && revision === sendRevision && !busy && !$('reader').hidden) {
                accept(s);
                if (s?.ok && initialCollection) {
                    initialCollection = false;
                    controls();
                    status(s.historyComplete ? '전체 기록 준비 완료' : '최근 기록 준비 완료 · 이전 기록은 필요할 때 불러올 수 있습니다.');
                }
            }
        }
        catch (e) {
            if (token === epoch && revision === sendRevision && !busy) {
                latest = null;
                status('연결 실패: ' + e.message);
                controls();
            }
        }
        finally {
            polling = false;
        }
    }

    function close() {
        leaveAnswerEdit();
        cancelPageTurn();
        epoch++;
        $('reader').hidden = true;
        latest = null;
        controls();
        $('launch').focus();
    }
    $('launch').onclick = () => {
        epoch++;
        sendPreview = null;
        previewRun = null;
        submittedDraft = null;
        restoredDraft = null;
        readStatusSetting();
        initialCollection = true;
        frameAd = false;
        frameLimit = false;
        frameCooldown = false;
        frameResponse = null;
        snapshotUI = null;
        pages = [];
        story = [];
        storySignature = "";
        layoutSignature = "";
        page = 0;
        follow = true;
        latest = null;
        render(true, true);
        status('채팅 프레임 연결 중');
        $('reader').hidden = false;
        status('채팅 프레임 연결 요청 중');
        poll();
        controls();
    };
    $('close').onclick = close;
    $('adExit').onclick = close;
    $('limitExit').onclick = close;
    $('conversationExit').onclick = close;
    // One physical leaf: old turning page on the front, new opposite page on the back.
    function clonePage(src) {
        const copy = src.cloneNode(true), style = getComputedStyle(src);
        copy.removeAttribute('id');
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        copy.style.background = style.background;
        copy.style.borderRight = style.borderRight;
        return copy;
    }

    function pageRect(el) {
        return { left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' };
    }

    function turn(direction) {
        const next = Math.max(0, Math.min(maxPage(), page + direction * 2));
        if (next === page)
            return;
        cancelPageTurn();
        const source = $(direction > 0 ? 'right' : 'left'), opposite = $(direction > 0 ? 'left' : 'right'), spread = source.parentElement;
        const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches && typeof source.animate === 'function' && source.offsetWidth > 0 && source.offsetHeight > 0;
        let front, cover, rect, frontScroll, coverScroll;
        if (animate) {
            front = clonePage(source);
            cover = clonePage(opposite);
            rect = pageRect(source);
            frontScroll = source.scrollTop;
            coverScroll = opposite.scrollTop;
            cover.classList.add('turn-cover');
            Object.assign(cover.style, pageRect(opposite));
        }
        follow = direction > 0 && next === maxPage();
        page = next;
        render(true);
        if (!animate)
            return;
        const back = clonePage(opposite), leaf = document.createElement('div');
        leaf.className = 'turn-leaf';
        leaf.setAttribute('aria-hidden', 'true');
        leaf.inert = true;
        Object.assign(leaf.style, rect, { transformOrigin: direction > 0 ? 'left center' : 'right center' });
        front.classList.add('turn-face');
        back.classList.add('turn-face', 'back');
        leaf.append(front, back);
        spread.append(cover, leaf);
        front.scrollTop = frontScroll;
        cover.scrollTop = coverScroll;
        const animation = leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-direction * 180}deg)` }], { duration: 420, easing: 'cubic-bezier(.35,.05,.35,1)', fill: 'forwards' });
        const current = { leaf, cover, animation };
        pageTurn = current;
        animation.onfinish = () => {
            if (pageTurn === current)
                cancelPageTurn();
        };
    }
    $('prev').onclick = () => turn(-1);
    $('next').onclick = () => turn(1);
    $('history').onclick = () => {
        if (!$('history').disabled) {
            follow = false;
            collectInitial(epoch);
        }
    };
    $('latest').onclick = () => {
        follow = true;
        page = Math.max(0, Math.floor((pages.length - 1) / 2) * 2);
        render(true, true);
        poll();
    };
    $('snapshotCreate').onclick = async () => {
        if ($('snapshotCreate').disabled || playBlocked() || answerLocked())
            return;
        const target = latest.snapshotControl;
        if (!window.confirm(target.cost ? '스냅샷을 생성할까요? 제타 표시 비용: ' + target.cost : '제타의 스냅샷 생성 기능을 실행할까요? 피스가 차감될 수 있습니다.'))
            return;
        const token = epoch;
        busy = true;
        controls();
        snapshotUI = { phase: 'generating', message: '스냅샷 생성 중…' };
        controls();
        status('제타 스냅샷 생성 요청 중');
        try {
            const r = await request('createSnapshot', undefined, target);
            if (token !== epoch)
                return;
            updateConversation(r);
            if (r?.dailyLimit) {
                frameLimit = true;
                controls();
            }
            if (r?.adRequired) {
                frameAd = true;
                controls();
            }
            if (r?.ok) {
                follow = true;
                snapshotUI = r.snapshotJob || snapshotUI;
                status('제타 스냅샷 요청 전달 완료');
                if (r.dialog)
                    close();
            }
            else {
                snapshotUI = { phase: 'failed', message: r?.error || '스냅샷 생성 요청 실패' };
                status(snapshotUI.message);
            }
        }
        catch (e) {
            if (token === epoch) {
                snapshotUI = { phase: 'unconfirmed', message: '스냅샷 실행 결과 확인 불가 · 채팅에서 확인하세요 (자동 재시도 없음)' };
                status(snapshotUI.message);
            }
        }
        finally {
            busy = false;
            latest = null;
            controls();
            poll();
        }
    };
    let composing = false;
    $('draft').addEventListener('compositionstart', () => {
        composing = true;
    });
    $('draft').addEventListener('compositionend', () => {
        composing = false;
    });
    $('draft').addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || composing || e.keyCode === 229)
            return;
        e.preventDefault();
        if (!e.repeat && !$('send').disabled && !playBlocked())
            $('send').click();
    });
    $('draft').oninput = () => {
        restoredDraft = null;
        controls();
    };
    $('asterisk').onclick = () => {
        const el = $('draft'), a = el.selectionStart, b = el.selectionEnd;
        if (el.value.length + 2 > el.maxLength)
            return;
        restoredDraft = null;
        el.setRangeText('*' + el.value.slice(a, b) + '*', a, b, 'end');
        el.focus();
        if (a === b)
            el.setSelectionRange(a + 1, a + 1);
        controls();
    };

    function showSendPreview(text, fromChoice = false) {
        const blocks = text.split(/(\*[^*]+\*)/g).filter(t => t.trim()).map(t => ({
            type: t.startsWith('*') && t.endsWith('*') ? 'narration' : 'dialogue',
            text: t.startsWith('*') && t.endsWith('*') ? t.slice(1, -1) : t
        }));
        previewRun = sceneRun();
        sendPreview = {
            id: 'reader-preview-' + sendRevision,
            index: Math.max(-1, ...story.map(m => m.index)) + 1,
            type: 'text',
            speaker: latest?.userSpeaker || '',
            blocks,
            images: [],
            isUser: true,
            fromChoice
        };
        setStory([...story, sendPreview]);
    }
    $('send').onclick = async () => {
        if ($('send').disabled || playBlocked())
            return;
        if (answerEdit?.kind === 'edit') {
            await submitAnswerEdit();
            return;
        }
        if (answerLocked())
            return;
        const text = $('draft').value, token = epoch;
        sendRevision++;
        busy = true;
        follow = true;
        showSendPreview(text);
        latest = null;
        controls();
        status('제타 입력창에 전달 중');
        try {
            const r = await request('send', text);
            if (token !== epoch)
                return;
            updateConversation(r);
            if (r?.dailyLimit)
                frameLimit = true;
            if (r?.adRequired)
                frameAd = true;
            if (r?.ok && r.dispatched) {
                if ($('draft').value === text)
                    $('draft').value = '';
                submittedDraft = r.responseState === 'waiting' ? text : null;
                status(r.cleared ? '전송 버튼 실행됨 · 응답 반영 대기' : '전송 버튼 실행됨 · 채팅에서 전송 여부 확인 (자동 재전송 없음)');
            }
            else {
                clearSendPreview();
                status(r?.error || '전송 실패');
            }
        }
        catch (e) {
            if (token === epoch) {
                clearSendPreview();
                status('전송 결과 확인 불가: ' + e.message + ' (자동 재전송 없음)');
            }
        }
        finally {
            busy = false;
            controls();
            poll();
        }
    };

    async function collectInitial(token) {
        if (busy)
            return;
        busy = true;
        controls();
        status('책을 준비하는 중 · 과거 기록 자동 수집');
        try {
            const s = await request('collect');
            if (token === epoch) {
                accept(s);
                status(s?.ok ? (s.historyComplete ? '전체 기록 수집 완료' : '기록 일부 수집 완료 · 필요하면 다시 불러오세요') : (s?.error || '수집 실패') + ' · 책을 다시 열어 재시도');
            }
        }
        catch (e) {
            if (token === epoch)
                status(e.message);
        }
        finally {
            busy = false;
            controls();
            poll();
        }
    }
    root.addEventListener('keydown', e => {
        if ($('reader').hidden)
            return;
        if (e.key === 'Escape') {
            e.preventDefault();
            if (answerEdit && !busy) {
                submitAnswerEdit(true);
                return;
            }
            close();
        }
        if (e.target === $('answerRequestText') || e.target === $('draft') || e.target?.tagName === 'BUTTON')
            return;
        if (e.key === 'ArrowLeft')
            $('prev').click();
        if (e.key === 'ArrowRight')
            $('next').click();
    });
    setInterval(() => {
        if (route !== location.pathname) {
            route = location.pathname;
            explicitStatus = null;
            close();
            pages = [];
            if (draftScope !== route) {
                $('draft').value = '';
                draftScope = route;
            }
        }
        $('launch').hidden = !room() || !$('reader').hidden;
        if (room()) {
            if (!$('reader').hidden) {
                const shown = !$('adNotice').hidden;
                if (shown !== (adBlocked() && !limitBlocked()) || (!$('limitNotice').hidden) !== limitBlocked())
                    controls();
            }
            poll();
        }
    }, 650);
    $('launch').hidden = !room();
})();
