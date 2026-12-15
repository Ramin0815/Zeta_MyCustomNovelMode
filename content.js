(() => {
    'use strict';
    // Only run inside a Zeta scene embedded by the intended parent origin.
    if (window === window.top || globalThis.__zetaNovelBoot093)
        return;
    globalThis.__zetaNovelBoot093 = true;
    const sceneRun = () => new URLSearchParams(location.hash.slice(1)).get('run');
    const eligible = () => location.ancestorOrigins?.[0] === 'https://zeta-ai.io' && new URLSearchParams(location.hash.slice(1)).get('host') === 'https://zeta-ai.io' && !!sceneRun() && !!document.body;
    // A cold load can populate the fragment after document_idle.
    if (!eligible()) {
        const timer = setInterval(() => {
            if (eligible()) {
                clearInterval(timer);
                start();
            }
        }, 300);
        window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
    }
    else
        start();

    function start() {
        // Runtime state only; no diagnostic overlay or transcript logging.
        let currentStatus = [], statusIndex = -1;
        const cache = new Map();
        let collecting = false, historyComplete = false, scope = location.href;
        let replyWatch = null;
        const box = () => document.querySelector('textarea[name="message"]');
        const send = () => document.querySelector('[data-testid="chat-send-button"]');
        const log = () => document.querySelector(NovelParser.logSelector);

        function scan() {
            if (scope !== location.href) {
                cache.clear();
                historyComplete = false;
                scope = location.href;
                currentStatus = [];
                statusIndex = -1;
                snapshotJob = null;
                snapshotDispatched = -1;
                replyWatch = null;
                answerTarget = null;
                answerForm = null;
                answerJob = null;
            }
            const data = NovelParser.snapshot();
            // A provisional row is not durable history. Remove vanished provisional rows
            // only at the live edge, not while virtualized history is being collected.
            if (!collecting && log() && Math.abs(log().scrollTop) < 3) {
                const first = data[0]?.index ?? Infinity;
                for (const [id, m] of cache)
                    if (m.index >= first && /^pending-user/.test(id) && !data.some(x => x.id === id && x.index === m.index))
                        cache.delete(id);
                const j = replyWatch;
                if (j)
                    for (const [id, m] of cache)
                        if (m.index > j.base && m.index >= first && (storyText(m) === j.text || (j.choiceRevision !== null && m.isUser)) && !data.some(x => x.id === id && x.index === m.index))
                            cache.delete(id);
            }
            const lastRow = (!collecting && log() && Math.abs(log().scrollTop) < 3) ? [...log().querySelectorAll(NovelParser.rowSelector)].reduce((a, b) => !a || Number(b.dataset.index) > Number(a.dataset.index) ? b : a, null) : null;
            const latestEditable = lastRow?.querySelector('button[aria-label="Edit message"],button[aria-label="Regenerate answers"],button[aria-label="Next answer"]') ? lastRow.dataset.key : null;
            for (const m of data) {
                const temporary = /^(pending-user|local-reply)/.test(m.id);
                for (const [id, old] of cache) {
                    if (old.index === m.index && id !== m.id && (/^(pending-user|local-reply)/.test(id) || temporary))
                        cache.delete(id);
                }
                // A replacement of the last answer can receive a new durable key.
                if (((answerJob && m.index === answerJob.index) || m.id === latestEditable) && m.type === 'text' && !m.isUser) {
                    for (const [id, old] of cache)
                        if (old.index === m.index && id !== m.id)
                            cache.delete(id);
                }
                if (m.type !== 'unknown')
                    cache.set(m.id, m);
            }
            return data;
        }
        const sleep = ms => new Promise(r => setTimeout(r, ms));

        async function collectAll() {
            if (collecting)
                return;
            const el = log();
            if (!el)
                return;
            collecting = true;
            const original = el.scrollTop;
            const originalScope = location.href;
            try {
                el.scrollTop = 0;
                await sleep(400);
                scan();
                let stable = 0;
                for (let i = 0; i < 120; i++) {
                    if (!el.isConnected || location.href !== originalScope)
                        break;
                    const before = el.scrollTop, height = el.scrollHeight, size = cache.size;
                    el.scrollTop = before - Math.max(100, Math.floor(el.clientHeight * .65));
                    await sleep(350);
                    scan();
                    if (Math.abs(el.scrollTop - before) < 2 && height === el.scrollHeight && size === cache.size)
                        stable++;
                    else
                        stable = 0;
                    if (stable >= 3) {
                        historyComplete = true;
                        break;
                    }
                }
            }
            finally {
                if (el.isConnected && location.href === originalScope) {
                    el.scrollTop = original;
                    await sleep(350);
                    scan();
                }
                collecting = false;
            }
        }
        let passiveTimer = null;
        const passive = new MutationObserver(() => {
            if (collecting || passiveTimer !== null)
                return;
            passiveTimer = setTimeout(() => {
                passiveTimer = null;
                const data = scan();
                updateReplyWatch(data);
            }, 300);
        });
        passive.observe(document.body, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['data-index', 'data-key', 'src', 'srcset', 'disabled', 'aria-disabled', 'aria-label']
        });
        // The parent reader requests snapshots through the extension service worker.
        const register = () => chrome.runtime.sendMessage({ channel: 'novel-v08', action: 'register', run: sceneRun() });
        let sending = false;
        // A local-reply can remain in the DOM after generation. Native composer
        // availability, not the presence of a provisional row, gates new turns.
        function composerReady() {
            const el = box(), button = send();
            return !!el && el.isConnected && !el.disabled && !el.readOnly &&
                !!button && button.isConnected;
        }
        // Only native controls inside the composer dock; never send guessed text.
        const dock = () => document.querySelector('[data-testid="chat-bottom-dock"]');
        const visible = e => !!e && e.isConnected && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]');
        const enabled = e => visible(e) && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
        const controlText = e => (e.innerText || e.textContent || '').trim();
        const directPattern = /^(직접\s*(입력|작성)(하기)?|직접\s*답변(하기)?|type (a |your )?(reply|message)|write (a |your )?(reply|message)|custom (reply|input))$/i;

        function choiceControls() {
            const area = dock();
            if (!area)
                return { direct: null, options: [], recognized: false };
            const buttons = [...area.querySelectorAll('button,[role="button"]')].filter(visible);
            const direct = buttons.find(e => directPattern.test(controlText(e)) || directPattern.test(e.getAttribute('aria-label') || '')) || null;
            const candidates = buttons.filter(e => e !== direct && controlText(e) && !e.matches('[data-testid="chat-send-button"], [aria-label="Suggested replies"], [aria-label="Insert asterisk"]') && !/^(무료|닫기|취소|다시 생성|재생성|더 보기|새로고침|전송|추천|close|cancel|retry|send|regenerate)$/i.test(controlText(e)));
            // Explicit option metadata or siblings in the direct-input choice group.
            const marked = candidates.filter(e => e.closest('[data-testid*="choice" i],[data-testid*="option" i],[data-testid*="suggested-repl" i],[role="listbox"], [role="radiogroup"]'));
            let siblings = [];
            if (direct && !composerReady()) {
                let group = direct.parentElement;
                while (group && group !== area) {
                    siblings = candidates.filter(e => group.contains(e));
                    if (siblings.length)
                        break;
                    group = group.parentElement;
                }
            }
            const options = (marked.length ? marked : siblings).filter(e => controlText(e).length <= 5000);
            return { direct, options, recognized: !!direct || marked.length > 0 };
        }
        let optionState = null, optionRevision = 0, previousOptions = [], dispatchedRevision = -1;

        function choicesSnapshot() {
            const c = choiceControls(), nodes = c.options;
            const labels = nodes.map(controlText);
            if (!optionState || nodes.length !== previousOptions.length || nodes.some((e, i) => e !== previousOptions[i]) || JSON.stringify(labels) !== JSON.stringify(optionState.labels) || c.direct !== optionState.direct) {
                optionRevision++;
            }
            previousOptions = nodes;
            optionState = { labels, direct: c.direct };
            return {
                revision: optionRevision,
                recognized: c.recognized,
                direct: enabled(c.direct) && dispatchedRevision !== optionRevision,
                options: nodes.map((e, i) => ({ index: i, text: labels[i], enabled: enabled(e) && dispatchedRevision !== optionRevision }))
            };
        }

        function clickChoice(action, choice) {
            if (sending || collecting)
                return { ok: false, error: '다른 작업이 진행 중입니다.' };
            const state = choicesSnapshot(), c = choiceControls();
            if (!choice || choice.revision !== state.revision)
                return { ok: false, error: '선택지가 변경되었습니다. 다시 확인하세요.' };
            if (dispatchedRevision === state.revision)
                return { ok: false, error: '이미 실행된 선택지입니다. 제타의 갱신을 기다려 주세요.' };
            const target = action === 'direct' ? c.direct : c.options[choice.index];
            if (!enabled(target) || (action === 'choose' && controlText(target) !== choice.text))
                return { ok: false, error: '현재 선택지를 사용할 수 없습니다.' };
            if (action === 'choose')
                beginReplyWatch(choice.text, state.revision);
            dispatchedRevision = state.revision;
            try {
                target.click();
            }
            catch (e) {
                if (action === 'choose')
                    replyWatch = null;
                throw e;
            }
            return { ok: true, dispatched: true, responseState: responseState() };
        }
        // Only an explicitly labelled native generation action, on the latest response or composer.
        // Unknown/ambiguous controls are never clicked. No paid-dialog confirmation is automated.
        function snapshotFailure(row) {
            return row ? [...row.querySelectorAll('button[disabled]')].find(b => visible(b) && controlText(b).replace(/\s/g, '') === '생성실패' && [...b.querySelectorAll('span')].some(e => e.childElementCount === 0 && e.textContent.replace(/\s/g, '') === '생성실패')) || null : null;
        }

        function snapshotControl() {
            const rows = [...(log()?.querySelectorAll(NovelParser.rowSelector) || [])].sort((a, b) => Number(b.dataset.index) - Number(a.dataset.index));
            const row = rows[0];
            if (!row || Math.abs(log().scrollTop) > 3)
                return { node: null, index: null };
            const failed = !!snapshotFailure(row);
            // Verified native snapshot button: separate label and price spans.
            const nativeSnapshot = e => [...e.querySelectorAll('span')].some(x => x.childElementCount === 0 && x.textContent.trim() === '스냅샷') && [...e.querySelectorAll('span')].some(x => x.childElementCount === 0 && /^\d[\d,]*\s*피스$/.test(x.textContent.trim()));
            const nodes = [...new Set([row, dock()].filter(Boolean).flatMap(e => [...e.querySelectorAll('button')]))].filter(e => visible(e) && nativeSnapshot(e));
            const node = nodes.length === 1 ? nodes[0] : null;
            const cost = node ? [...node.querySelectorAll('span')].map(x => x.textContent.trim()).find(x => /^\d[\d,]*\s*피스$/.test(x)) || null : null;
            return {
                node,
                index: Number(row.dataset.index),
                id: row.dataset.key,
                cost,
                failed
            };
        }
        let snapshotTarget = null, snapshotRevision = 0, snapshotDispatched = -1, snapshotJob = null;
        const snapshotNotices = () => [...document.querySelectorAll('[role="alert"],[role="status"],[role="dialog"],[role="alertdialog"],[data-sonner-toast],[data-testid*="toast" i]')].filter(visible).map(e => controlText(e).slice(0, 240)).filter(Boolean);
        const mediaKeys = m => (m?.images || (m?.type === 'image' ? [m] : [])).map(x => x.src);

        function snapshotProgress() {
            const c = snapshotControl();
            const j = snapshotJob;
            if (c.failed) {
                if (j && j.id === c.id && j.index === c.index) {
                    j.phase = 'failed';
                    j.message = '스냅샷 생성 실패 · 이 응답에서는 다시 생성할 수 없습니다.';
                }
                return { phase: 'failed', message: '스냅샷 생성 실패 · 이 응답에서는 다시 생성할 수 없습니다.', index: c.index, id: c.id };
            }
            if (!j)
                return null;
            if (c.id && (c.id !== j.id || c.index !== j.index)) {
                snapshotJob = null;
                return null;
            }
            if (j.phase === 'generating' || j.phase === 'unconfirmed') {
                const row = [...(log()?.querySelectorAll(NovelParser.rowSelector) || [])].find(r => r.dataset.key === j.id && Number(r.dataset.index) === j.index);
                if (snapshotFailure(row)) {
                    j.phase = 'failed';
                    j.message = '스냅샷 생성 실패 · 이 응답에서는 다시 생성할 수 없습니다.';
                    return { phase: j.phase, message: j.message, index: j.index, id: j.id };
                }
                const m = cache.get(j.id);
                if (mediaKeys(m).some(x => !j.before.includes(x))) {
                    j.phase = 'complete';
                    j.message = '스냅샷 생성 완료';
                }
                else {
                    const notice = snapshotNotices().find(t => !j.notices.includes(t) && /정책|가이드라인|안전 기준|policy|guideline|생성.{0,15}(실패|불가|제한|못|오류)|failed to generate|generation failed|피스.{0,10}부족/i.test(t));
                    if (notice) {
                        j.phase = 'failed';
                        j.message = notice;
                    }
                    else if (Date.now() - j.started > 120000) {
                        j.phase = 'unconfirmed';
                        j.message = '스냅샷 생성 결과 미확인 · 제타 채팅에서 확인하세요.';
                    }
                }
            }
            return { phase: j.phase, message: j.message, index: j.index, started: j.started };
        }

        function snapshotActionState() {
            const c = snapshotControl();
            if (c.node !== snapshotTarget?.node || c.index !== snapshotTarget?.index || c.id !== snapshotTarget?.id || c.failed !== snapshotTarget?.failed || c.cost !== snapshotTarget?.cost) {
                snapshotRevision++;
                snapshotTarget = c;
            }
            const job = snapshotProgress();
            return {
                index: c.index,
                id: c.id,
                failed: !!c.failed,
                revision: snapshotRevision,
                cost: c.cost,
                enabled: !c.failed && enabled(c.node) && !sending && !collecting && snapshotDispatched !== snapshotRevision && job?.phase !== 'generating' && !(job?.phase === 'unconfirmed' && job.index === c.index)
            };
        }

        async function createSnapshot(choice) {
            const state = snapshotActionState(), c = snapshotControl();
            if (!choice || choice.revision !== state.revision || choice.index !== state.index || choice.cost !== state.cost || !state.enabled || !enabled(c.node))
                return { ok: false, error: '현재 스냅샷 생성 버튼을 확인할 수 없습니다.' };
            const row = [...(log()?.querySelectorAll(NovelParser.rowSelector) || [])].find(r => Number(r.dataset.index) === c.index);
            if (!row)
                return { ok: false, error: '스냅샷 대상 메시지를 확인할 수 없습니다.' };
            snapshotDispatched = state.revision;
            snapshotJob = {
                id: row.dataset.key,
                index: c.index,
                before: NovelParser.media(row).map(x => x.src),
                notices: snapshotNotices(),
                started: Date.now(),
                phase: 'generating',
                message: '스냅샷 생성 중…'
            };
            const trackedJob = snapshotJob;
            const observer = new MutationObserver(() => {
                if (snapshotJob === trackedJob && snapshotJob.phase === 'generating') {
                    const notice = snapshotNotices().find(t => !snapshotJob.notices.includes(t) && /정책|가이드라인|안전 기준|policy|guideline|생성.{0,15}(실패|불가|제한|못|오류)|failed to generate|generation failed|피스.{0,10}부족/i.test(t));
                    if (notice) {
                        snapshotJob.phase = 'failed';
                        snapshotJob.message = notice;
                        observer.disconnect();
                    }
                }
            });
            observer.observe(document.body, {
                childList: true,
                subtree: true,
                characterData: true,
                attributes: true,
                attributeFilter: ['role', 'hidden', 'aria-hidden', 'data-state', 'disabled']
            });
            setTimeout(() => observer.disconnect(), 120000);
            c.node.click();
            await sleep(350);
            return {
                ok: true,
                dispatched: true,
                dialog: [...document.querySelectorAll('[role="dialog"],dialog[open],[role="alertdialog"]')].some(visible) && snapshotJob?.phase !== 'failed',
                snapshotJob: snapshotProgress()
            };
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
        // The native cooldown replaces the textarea with a timer. Do not mirror seconds.
        function detectCooldown() {
            return [...(dock()?.querySelectorAll('[role="timer"]') || [])].some(e => visible(e) && controlText(e).replace(/\s+/g, ' ').includes('뒤에 다시 대화할 수 있어요'));
        }
        const normalized = t => (t || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        const storyText = m => normalized((m.blocks || []).map(b => b.text).join(' '));

        function userSpeaker() {
            return [...cache.values()].filter(m => m.isUser).sort((a, b) => b.index - a.index).map(m => m.blocks?.find(b => b.speaker)?.speaker).find(Boolean) || '';
        }

        function beginReplyWatch(text, choiceRevision = null) {
            const data = scan();
            replyWatch = {
                scope: location.href,
                base: Math.max(-1, ...data.map(m => m.index), ...[...cache.values()].map(m => m.index)),
                text: normalized(text),
                rawText: text,
                choiceRevision,
                speaker: userSpeaker(),
                started: Date.now(),
                userIndex: null,
                readySince: 0,
                phase: 'waiting'
            };
        }

        function updateReplyWatch(data) {
            const j = replyWatch;
            if (!j || j.scope !== location.href || collecting)
                return;
            if (!log()) {
                if (j.phase === 'waiting' && Date.now() - j.started >= 60000)
                    j.phase = 'unconfirmed';
                return;
            }
            const fresh = data.filter(m => m.index > j.base);
            const user = fresh.find(m => /^pending-user/.test(m.id) || (m.type === 'text' && (storyText(m) === j.text || (j.choiceRevision !== null && m.isUser))));
            if (user)
                j.userIndex = user.index;
            const rows = [...log().querySelectorAll(NovelParser.rowSelector)];
            // A new nonempty local reply, or a new response after the submitted user row.
            // Do not treat the old local-reply (which can persist) as a new answer.
            const response = fresh.some(m => m.type === 'text' && m.blocks?.length && !/^pending-user/.test(m.id) && m.index !== j.userIndex && (/^local-reply/.test(m.id) ||
                (j.userIndex !== null && m.index > j.userIndex && storyText(m) !== j.text) ||
                rows.some(r => Number(r.dataset.index) === m.index && r.dataset.key === m.id && r.querySelector('[aria-label="Regenerate answers"],[aria-label="Next answer"],[aria-label="Regenerate with a request"]'))));
            if (response) {
                replyWatch = null;
                return;
            }
            if (j.phase === 'failed' || j.phase === 'unconfirmed')
                return;
            // Native reply can still recover.
            if (detectCooldown() || detectDailyLimit() || detectAd()) {
                j.readySince = 0;
                return;
            }
            const ready = composerReady() || (j.choiceRevision !== null && (() => {
                const c = choicesSnapshot();
                return c.revision !== j.choiceRevision && (c.options.some(o => o.enabled) || c.direct);
            })());
            if (sending) {
                j.readySince = 0;
                return;
            }
            // The original textarea can retain rejected text; that is not generation.
            // Composer can reopen before the answer appears. Allow a settling window;
            // continue blocking duplicate sends while the result is pending.
            if (ready) {
                if (!j.readySince)
                    j.readySince = Date.now();
                if (Date.now() - j.readySince >= 8000 && Date.now() - j.started >= 10000) {
                    j.phase = 'failed';
                }
            }
            else {
                j.readySince = 0;
                // Missing composer may be a slow answer or an unknown native dialog.
                // Never label timeout a definite failure or retry automatically.
                if (Date.now() - j.started >= 60000)
                    j.phase = 'unconfirmed';
            }
        }

        function readableMessages() {
            const j = replyWatch;
            const waiting = j?.phase === 'waiting';
            const provisional = m => j && m.index > j.base && (m.index === j.userIndex || (/^pending-user/.test(m.id) && storyText(m) === j.text) || storyText(m) === j.text);
            const result = [...cache.values()].filter(m => {
                if (provisional(m))
                    return waiting;
                return !/^pending-user/.test(m.id);
            });
            // Show a local preview until Zeta renders the submitted row. Never store it
            // in the native history cache. Replace it with the native row when available.
            if (waiting && !result.some(provisional)) {
                const blocks = j.rawText.split(/(\*[^*]+\*)/g).filter(t => t.trim()).map(t => ({
                    type: t.startsWith('*') && t.endsWith('*') ? 'narration' : 'dialogue',
                    text: t.startsWith('*') && t.endsWith('*') ? t.slice(1, -1) : t
                }));
                if (blocks.length)
                    result.push({
                        id: 'preview-user-' + j.started,
                        index: j.userIndex ?? j.base + 1,
                        type: 'text',
                        speaker: j.speaker,
                        blocks,
                        images: [],
                        isUser: true
                    });
            }
            return result.sort((a, b) => a.index - b.index);
        }

        function responseState() {
            return replyWatch?.scope === location.href ? replyWatch.phase : null;
        }
        // Keep watching even when the reader is closed, so successful native replies can recover it.
        setInterval(() => {
            if (replyWatch) {
                try {
                    updateReplyWatch(scan());
                }
                catch { }
            }
        }, 350);

        function conversationBlock() {
            if (detectCooldown())
                return { ok: false, cooldown: true, error: '대화가 일시적으로 제한되었습니다. 원본 채팅에서 확인하세요.' };
            const phase = responseState();
            if (phase)
                return {
                    ok: false,
                    responseState: phase,
                    error: phase === 'failed' ? 'AI 답변이 생성되지 않았습니다. 원본 채팅에서 확인하세요.' : phase === 'unconfirmed' ? 'AI 응답 상태를 확인할 수 없습니다. 원본 채팅에서 확인하세요.' : 'AI 답변을 확인 중입니다.'
                };
            return null;
        }
        // Native answer actions: only the latest response, never historical rows.
        const answerLabels = {
            report: 'Report message',
            edit: 'Edit message',
            ai: 'Regenerate with a request',
            previous: 'Previous answer',
            next: 'Regenerate answers'
        };
        let answerTarget = null, answerRevision = 0, answerForm = null, answerJob = null;
        const answerSignature = m => JSON.stringify(m && [m.id, m.blocks, m.images, m.statusFields]);

        function latestAnswer() {
            const area = log();
            if (!area || Math.abs(area.scrollTop) >= 3 || collecting)
                return null;
            const row = [...area.querySelectorAll(NovelParser.rowSelector)].sort((a, b) => Number(b.dataset.index) - Number(a.dataset.index))[0];
            if (!row || row.querySelector('.bg-bubble-user') || /^pending-user/.test(row.dataset.key))
                return null;
            const index = Number(row.dataset.index);
            if ([...cache.values()].some(m => m.index > index))
                return null;
            const nodes = {};
            for (const [k, label] of Object.entries(answerLabels)) {
                const selector = k === 'next' ? 'button[aria-label="Next answer"],button[aria-label="Regenerate answers"]' : `button[aria-label="${label}"]`;
                const found = [...row.querySelectorAll(selector)].filter(e => visible(e) && (!e.closest('.swiper-slide') || e.closest('.swiper-slide').classList.contains('swiper-slide-active')));
                if (found.length === 1)
                    nodes[k] = found[0];
            }
            if (!Object.keys(nodes).length)
                return null;
            const next = nodes.next;
            // A visible Previous answer control identifies candidate navigation even
            // when disabled at the oldest answer. Availability is tracked separately.
            const arrow = next?.getAttribute('aria-label') === 'Next answer' || !!nodes.previous || !!next?.querySelector('path[d^="M6.59896 12.6668L11.2656"]');
            return {
                row,
                index,
                id: row.dataset.key,
                nodes,
                arrow
            };
        }

        function answerState() {
            const c = latestAnswer();
            const old = answerTarget;
            if (c?.row !== old?.row || c?.id !== old?.id || c?.arrow !== old?.arrow || Object.keys(answerLabels).some(k => c?.nodes[k] !== old?.nodes[k] || enabled(c?.nodes[k]) !== old?.enabled?.[k]) || answerSignature(cache.get(c?.id)) !== old?.signature) {
                answerRevision++;
            }
            const available = Object.fromEntries(Object.keys(answerLabels).map(k => [k, enabled(c?.nodes[k])]));
            answerTarget = c ? { ...c, enabled: available, signature: answerSignature(cache.get(c.id)) } : null;
            return c ? {
                id: c.id,
                index: c.index,
                revision: answerRevision,
                arrow: c.arrow,
                available
            } : null;
        }
        // Verified AI edit popup: title, request input and actual cost button.
        const aiPopupPanels = () => [...document.querySelectorAll('h5')].filter(h => visible(h) && controlText(h) === '어떻게 고쳐드릴까요?').map(h => h.parentElement).filter(p => p && p.querySelector('label input[autocomplete="off"]') && [...p.querySelectorAll('button')].some(b => controlText(b) === '취소'));
        const nativeDialogs = () => [...new Set([...document.querySelectorAll('[role="dialog"],[role="alertdialog"],dialog[open],[aria-modal="true"]'), ...aiPopupPanels()])].filter(visible);
        const nativeInputs = () => [...document.querySelectorAll('textarea[name="message"],label input[autocomplete="off"]')].filter(visible);
        const inputText = e => e.value;
        const inputMax = e => e.maxLength > 0 ? e.maxLength : 5000;

        function findAnswerForm(kind, before) {
            // Direct edit reuses the composer dock; the auxiliary asterisk input is not an editor.
            if (kind === 'edit') {
                const scope = dock();
                if (!scope)
                    return null;
                const inputs = [...scope.querySelectorAll('textarea[name="message"]')].filter(visible);
                const submit = [...scope.querySelectorAll('button[aria-label="Save edit"]')].filter(visible);
                const cancel = [...scope.querySelectorAll('button[aria-label="Cancel editing"]')].filter(visible);
                if (inputs.length !== 1 || !inputText(inputs[0])?.trim() || submit.length !== 1 || cancel.length !== 1)
                    return null;
                return { kind, input: inputs[0], submit: submit[0], cancel: cancel[0], scope, dialog: null };
            }
            // AI edit has a distinct popup with a variable price, not a generic confirmation dialog.
            const matches = [];
            for (const dialog of aiPopupPanels().filter(visible)) {
                const inputs = [...dialog.querySelectorAll('label input[autocomplete="off"]')].filter(visible);
                const buttons = [...dialog.querySelectorAll('button')].filter(visible);
                const submit = buttons.filter(e => /^수정\s*·\s*[\d,]+\s*피스$/.test(controlText(e)));
                const cancel = buttons.filter(e => controlText(e) === '취소');
                if (inputs.length !== 1 || submit.length !== 1 || cancel.length !== 1)
                    continue;
                const input = inputs[0];
                if (before.has(input) && inputText(input) === before.get(input))
                    continue;
                matches.push({ kind, input, submit: submit[0], cancel: cancel[0], scope: dialog, dialog });
            }
            return matches.length === 1 ? matches[0] : null;
        }

        function formLive(f) {
            return f && visible(f.input) && visible(f.submit) && visible(f.cancel);
        }
        const activeSlide = c => c?.row.querySelector('.swiper-slide-active') || null;

        function answerProgress(data) {
            if (answerForm && !formLive(answerForm))
                answerForm = null;
            const j = answerJob;
            if (!j)
                return null;
            if (data.some(m => m.index > j.index && m.isUser)) {
                answerJob = null;
                return null;
            }
            const c = latestAnswer(), m = data.find(m => m.index === j.index && m.type === 'text');
            // At the newest candidate, Next can be disabled while Previous is usable.
            // Either native direction being ready is enough; do not keep the entire
            // answer toolbar locked merely because one direction has reached its end.
            const navigationReady = enabled(c?.nodes.next) || enabled(c?.nodes.previous);
            if (!navigationReady)
                j.sawBusy = true;
            if (nativeDialogs().length)
                return { phase: 'native', message: '원본 채팅에서 답변 변경 관련 팝업을 확인하세요.' };
            if (c && c.index === j.index && m && m.blocks?.length && navigationReady && !nativeDialogs().length &&
                (answerSignature(m) !== j.before || j.sawBusy || activeSlide(c) !== j.slide)) {
                answerJob = null;
                return null;
            }
            if (Date.now() - j.started > 60000)
                j.phase = 'unconfirmed';
            return { phase: j.phase, message: j.phase === 'unconfirmed' ? '답변 변경 결과를 확인할 수 없습니다. 원본 채팅에서 확인하세요.' : '제타 답변 변경 중…' };
        }

        function startAnswerJob(origin) {
            answerJob = {
                index: origin.index,
                before: answerSignature(cache.get(origin.id)),
                slide: activeSlide(origin),
                started: Date.now(),
                phase: 'waiting',
                sawBusy: false
            };
        }

        function answerBlocked() {
            return !!answerForm || !!answerJob;
        }

        function answerGuard() {
            if (sending || collecting || answerBlocked() || snapshotJob?.phase === 'generating')
                return { ok: false, error: '다른 작업이 진행 중입니다.' };
            if (detectDailyLimit())
                return { ok: false, dailyLimit: true, error: '웹 일일 대화 한도에 도달했습니다.' };
            if (detectAd())
                return { ok: false, adRequired: true, error: '광고 시청이 필요합니다.' };
            return conversationBlock();
        }

        async function runAnswer(choice) {
            const blocked = answerGuard();
            if (blocked)
                return blocked;
            const state = answerState(), c = answerTarget, k = choice?.kind;
            if (!state || !Object.hasOwn(answerLabels, k) || choice.revision !== state.revision || choice.id !== state.id || !enabled(c.nodes[k]))
                return { ok: false, error: '마지막 답변의 버튼이 변경되었거나 사용할 수 없습니다.' };
            if (nativeDialogs().length)
                return { ok: false, error: '원본 채팅의 팝업을 먼저 확인하세요.', native: true };
            if (k === 'report') {
                c.nodes[k].click();
                return { ok: true, native: true };
            }
            if (k === 'next' || k === 'previous') {
                startAnswerJob(c);
                try {
                    c.nodes[k].click();
                }
                catch (e) {
                    answerJob = null;
                    throw e;
                }
                await sleep(350);
                if (nativeDialogs().length) {
                    answerJob = null;
                    return { ok: true, native: true };
                }
                return { ok: true };
            }
            const before = new Map(nativeInputs().map(e => [e, inputText(e)]));
            c.nodes[k].click();
            let f = null;
            for (let i = 0; i < 20 && !f; i++) {
                await sleep(100);
                f = findAnswerForm(k, before);
            }
            if (!f)
                return { ok: true, native: true };
            // Unknown native layout: no guessed submission.
            const label = controlText(f.submit) || f.submit.getAttribute('aria-label');
            answerForm = { ...f, origin: c, token: ++answerRevision, label };
            // Mirror only the title, description and actual button label, not animated examples.
            const title = k === 'ai' && f.dialog ? controlText(f.dialog.querySelector('h5,h4,h3,h2') || f.submit) : '';
            const description = k === 'ai' && f.dialog ? f.dialog.querySelector('p') : null;
            return {
                ok: true,
                form: {
                    kind: k,
                    token: answerForm.token,
                    text: inputText(f.input) || '',
                    maxLength: inputMax(f.input),
                    label,
                    title: title === label ? '' : title,
                    notice: description ? controlText(description) : ''
                }
            };
        }

        async function finishAnswer(action, choice, text) {
            const f = answerForm;
            if (!f || choice?.token !== f.token || !formLive(f))
                return { ok: false, native: true, error: '원본 수정 화면을 확인하세요.' };
            if (action === 'answerCancel') {
                if (!enabled(f.cancel))
                    return { ok: false, native: true, error: '원본 채팅에서 취소하세요.' };
                f.cancel.click();
                answerForm = null;
                return { ok: true };
            }
            if (detectDailyLimit() || detectAd() || detectCooldown())
                return { ok: false, native: true, error: '원본 채팅에서 이용 제한을 확인하세요.' };
            if (typeof text !== 'string' || !text.trim() || text.length > inputMax(f.input))
                return { ok: false, error: '입력 내용을 확인하세요.' };
            const proto = f.input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            Object.getOwnPropertyDescriptor(proto, 'value').set.call(f.input, text);
            f.input.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(150);
            if (!formLive(f) || inputText(f.input) !== text || !enabled(f.submit))
                return { ok: false, native: !formLive(f), error: '원본 수정 버튼이 준비되지 않았습니다.' };
            if (detectDailyLimit() || detectAd() || detectCooldown())
                return { ok: false, native: true, error: '원본 채팅에서 이용 제한을 확인하세요.' };
            if (f.kind === 'ai' && (controlText(f.submit) || f.submit.getAttribute('aria-label')) !== f.label)
                return { ok: false, native: true, error: '수정 비용 또는 버튼 상태가 변경되었습니다. 원본 채팅에서 확인하세요.' };
            startAnswerJob(f.origin);
            try {
                f.submit.click();
            }
            catch (e) {
                answerJob = null;
                throw e;
            }
            answerForm = null;
            await sleep(350);
            if (nativeDialogs().length || formLive(f)) {
                answerJob = null;
                return { ok: true, native: true };
            }
            return { ok: true };
        }

        function bridgeSnapshot() {
            if (!log())
                return {
                    ok: false,
                    error: '채팅 목록 준비 중',
                    cooldown: detectCooldown(),
                    responseState: responseState(),
                    dailyLimit: detectDailyLimit(),
                    adRequired: detectAd()
                };
            const data = scan();
            updateReplyWatch(data);
            const answerProgressState = answerProgress(data);
            const el = box();
            const maxCached = Math.max(-1, ...[...cache.values()].map(m => m.index));
            const choices = choicesSnapshot();
            // At the live edge, use only the newest response, not historical status rows.
            // While generating, retain the previous state until the response settles.
            const newest = data.at(-1);
            if (newest && newest.index >= maxCached && Math.abs(log().scrollTop) < 3 && !collecting) {
                if (newest.statusFields?.length) {
                    currentStatus = newest.statusFields;
                    statusIndex = newest.index;
                }
                else if (newest.index === statusIndex || ((composerReady() || choices.options.some(o => o.enabled) || choices.direct) && !/^pending-user/.test(newest.id))) {
                    currentStatus = [];
                    statusIndex = -1;
                }
            }
            return {
                ok: true,
                cooldown: detectCooldown(),
                responseState: responseState(),
                dailyLimit: detectDailyLimit(),
                adRequired: detectAd(),
                messages: readableMessages(),
                userSpeaker: userSpeaker(),
                ready: composerReady() && !collecting && !sending,
                answerControl: answerState(),
                answerJob: answerProgressState,
                answerForm: answerForm ? { token: answerForm.token, kind: answerForm.kind } : null,
                draft: el?.value || '',
                maxLength: el?.maxLength > 0 ? el.maxLength : 5000,
                snapshotControl: snapshotActionState(),
                snapshotJob: snapshotProgress(),
                historyComplete,
                collecting,
                width: innerWidth,
                height: innerHeight,
                choices,
                statusFields: currentStatus,
                pending: !composerReady() && !!log()?.querySelector('[data-key^="local-reply"], [data-key^="pending-user"]')
            };
        }

        async function submitNative(text) {
            if (sending || collecting || !composerReady())
                return { ok: false, error: '다른 작업 또는 응답 생성이 진행 중입니다.' };
            const el = box(), button = send();
            if (!el || !button || el.disabled || el.readOnly)
                return { ok: false, error: '현재 제타 입력창을 사용할 수 없습니다.' };
            if (typeof text !== 'string' || !text.trim() || text.length > (el.maxLength > 0 ? el.maxLength : 5000))
                return { ok: false, error: '입력 길이를 확인하세요.' };
            if (el.value && el.value !== text)
                return { ok: false, error: '기존 제타 입력창에 다른 초안이 있습니다. 채팅에서 확인하세요.' };
            sending = true;
            try {
                Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, text);
                el.dispatchEvent(new Event('input', { bubbles: true }));
                await sleep(150);
                const current = box(), target = send();
                if (!current || current.value !== text || current.disabled || current.readOnly || !target || target.disabled || target.getAttribute('aria-disabled') === 'true')
                    return { ok: false, error: '제타가 입력을 반영하지 않았거나 전송 버튼이 비활성화되었습니다. 초안은 채팅창에서 확인하세요.' };
                if (detectDailyLimit())
                    return { ok: false, dailyLimit: true, error: '웹 일일 대화 한도에 도달했습니다.' };
                if (detectAd())
                    return { ok: false, adRequired: true, error: '광고 시청이 필요합니다.' };
                const blocked = conversationBlock();
                if (blocked)
                    return blocked;
                beginReplyWatch(text);
                try {
                    target.click();
                }
                catch (e) {
                    replyWatch = null;
                    throw e;
                }
                // Explicit send only; no retry.
                await sleep(300);
                const cleared = box()?.value === '' || !box();
                return { ok: true, dispatched: true, cleared, responseState: responseState() };
            }
            finally {
                sending = false;
            }
        }
        chrome.runtime.onMessage.addListener((msg, sender, reply) => {
            if (sender.id !== chrome.runtime.id || msg?.channel !== 'novel-scene-v08')
                return;
            if (!eligible() || msg.run !== sceneRun()) {
                reply({ ok: false, error: '현재 프레임 Run 불일치 또는 초기화 중' });
                return;
            }
            if (msg.action === 'identify') {
                reply({ ok: true });
                return;
            }
            if (msg.action === 'snapshot') {
                try {
                    reply(bridgeSnapshot());
                }
                catch (e) {
                    reply({ ok: false, error: '채팅 DOM 준비 중: ' + e.message });
                }
                return;
            }
            if (['choose', 'direct', 'createSnapshot', 'send'].includes(msg.action) && detectDailyLimit()) {
                reply({ ok: false, dailyLimit: true, error: '웹 일일 대화 한도에 도달했습니다. 매일 오전 9시에 초기화됩니다.' });
                return;
            }
            if (['collect', 'choose', 'direct', 'createSnapshot', 'send'].includes(msg.action) && detectAd()) {
                reply({ ok: false, adRequired: true, error: '광고 시청이 필요합니다. 원본 채팅에서 확인하세요.' });
                return;
            }
            if (['choose', 'direct', 'createSnapshot', 'send'].includes(msg.action)) {
                const blocked = conversationBlock();
                if (blocked) {
                    reply(blocked);
                    return;
                }
            }
            if (['collect', 'choose', 'direct', 'createSnapshot', 'send'].includes(msg.action) && answerBlocked()) {
                reply({ ok: false, error: '답변 수정 또는 변경이 진행 중입니다.' });
                return;
            }
            if (msg.action === 'answerAction') {
                runAnswer(msg.choice).then(reply, e => reply({ ok: false, error: e.message }));
                return true;
            }
            if (msg.action === 'answerSubmit' || msg.action === 'answerCancel') {
                finishAnswer(msg.action, msg.choice, msg.text).then(reply, e => reply({ ok: false, error: e.message }));
                return true;
            }
            if (msg.action === 'collect') {
                collectAll().then(() => reply(bridgeSnapshot()), e => reply({ ok: false, error: e.message }));
                return true;
            }
            if (msg.action === 'choose' || msg.action === 'direct') {
                reply(clickChoice(msg.action, msg.choice));
                return;
            }
            if (msg.action === 'createSnapshot') {
                createSnapshot(msg.choice).then(reply, e => reply({ ok: false, error: e.message }));
                return true;
            }
            if (msg.action === 'send') {
                submitNative(msg.text).then(reply, e => reply({ ok: false, error: e.message }));
                return true;
            }
        });
        register().catch(() => { });
        window.addEventListener('hashchange', () => {
            if (eligible())
                register().catch(() => { });
        });
        try {
            scan();
        }
        catch { }
        // The next snapshot request checks readiness again.
    }
})();
