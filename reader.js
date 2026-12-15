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
    root.innerHTML = NovelReaderTemplate;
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
            choice: action === 'snapshot' ? { piecePurchase: detectPiecePurchase() } : choice,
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

    function paginate() {
        const left = $('left'), right = $('right'), w = Math.min(left.clientWidth, right.clientWidth), h = Math.min(left.clientHeight, right.clientHeight);
        if (w < 1 || h < 1)
            return;
        const cs = getComputedStyle(left), sig = [w, h, cs.font, cs.padding, storySignature].join('|');
        if (sig === layoutSignature)
            return;
        layoutSignature = sig;
        const anchor = pages[page]?.blocks?.[0] || pages[page]?.anchor;
        const result = NovelPagination.build(story, w, h, $('reader'), appendBlock);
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

    const { detectAd, detectDailyLimit, detectReaderPiecePurchase: detectPiecePurchase } = ZetaDetector;
    const restrictions = { ad: false, limit: false, cooldown: false, response: null, piece: false };

    function resetRestrictions() {
        restrictions.ad = false;
        restrictions.piece = false;
        restrictions.limit = false;
        restrictions.cooldown = false;
        restrictions.response = null;
    }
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
    const conversationBlocked = () => restrictions.cooldown || (restrictions.response === 'failed' || restrictions.response === 'unconfirmed');

    function updateConversation(s) {
        if (typeof s?.cooldown === 'boolean')
            restrictions.cooldown = s.cooldown;
        if (s && Object.hasOwn(s, 'responseState')) {
            restrictions.response = s.responseState;
            // Only remove a draft that we restored ourselves and that has not been edited.
            if (restrictions.response === 'failed' && submittedDraft !== null) {
                if (!$('draft').value) {
                    $('draft').value = submittedDraft;
                    restoredDraft = submittedDraft;
                }
                submittedDraft = null;
            }
            else if (restrictions.response === null) {
                if (restoredDraft !== null && $('draft').value === restoredDraft)
                    $('draft').value = '';
                restoredDraft = null;
                submittedDraft = null;
            }
            else if (restrictions.response === 'unconfirmed')
                submittedDraft = null;
        }
    }
    const limitBlocked = () => detectDailyLimit() || restrictions.limit;
    const pieceBlocked = () => detectPiecePurchase() || restrictions.piece;
    const playBlocked = () => pieceBlocked() || adBlocked() || limitBlocked() || conversationBlocked() || restrictions.response === 'waiting';
    const adBlocked = () => detectAd() || restrictions.ad;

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

    // A user operation owns the busy flag until its original request settles.
    // Never retry a native action automatically; old-session results are ignored.
    async function executeRequest(token, operation, onResult, onError, clearLatest = false) {
        try {
            const result = await operation();
            if (token === epoch)
                onResult(result);
        }
        catch (error) {
            if (token === epoch)
                onError(error);
        }
        finally {
            busy = false;
            if (clearLatest)
                latest = null;
            controls();
            poll();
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
        await executeRequest(token, () => request(action, undefined, choice), r => {
            updateConversation(r);
            if (r?.dailyLimit)
                restrictions.limit = true;
            if (r?.adRequired)
                restrictions.ad = true;
            if (r?.ok) {
                status(action === 'choose' ? '선택지 버튼 실행됨 · 제타 응답 반영 대기' : '직접 입력 전환 요청됨');
            }
            else {
                if (action === 'choose')
                    clearSendPreview();
                status(r?.error || '선택지 실행 실패');
            }
        }, e => {
            if (action === 'choose')
                clearSendPreview();
            status('실행 결과 확인 불가: ' + e.message + ' (자동 재시도 없음)');
        }, true);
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
        await executeRequest(token, () => request('answerAction', undefined, { kind, revision: c.revision, id: c.id }), r => {
            updateConversation(r);
            if (r?.dailyLimit)
                restrictions.limit = true;
            if (r?.adRequired)
                restrictions.ad = true;
            if (applyPieceFailure(r))
                return;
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
        }, () => {
            status('답변 기능 실행 결과 확인 불가 · 원본 채팅에서 확인하세요 (자동 재시도 없음)');
        }, true);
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
        await executeRequest(token, () => request(cancel ? 'answerCancel' : 'answerSubmit', text, { token: f.token }), r => {
            if (applyPieceFailure(r))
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
        }, () => {
            status('수정 결과 확인 불가 · 원본 채팅에서 확인하세요 (자동 재시도 없음)');
        }, true);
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

    function applyPieceFailure(s) {
        if (typeof s?.pieceRequired === 'boolean')
            restrictions.piece = s.pieceRequired;
        if (!pieceBlocked())
            return false;
        if (snapshotUI && ['generating', 'unconfirmed'].includes(snapshotUI.phase))
            snapshotUI = { phase: 'failed', message: '피스 충전 창이 열려 스냅샷 요청을 완료하지 못했습니다.' };
        leaveAnswerEdit();
        status('피스 충전 창이 열렸습니다. 원본 채팅에서 확인해 주세요.');
        return true;
    }

    function controls() {
        const limited = limitBlocked(), blocked = playBlocked(), piece = pieceBlocked();
        $('pieceNotice').hidden = !piece;
        $('limitNotice').hidden = piece || !limited;
        $('adNotice').hidden = piece || limited || !adBlocked();
        $('conversationNotice').hidden = piece || limited || adBlocked() || !conversationBlocked();
        $('conversationMessage').textContent = restrictions.cooldown ? '대화가 일시적으로 제한되었습니다. 원본 채팅에서 확인해 주세요.' : restrictions.response === 'unconfirmed' ? 'AI 응답 상태를 확인할 수 없습니다. 원본 채팅에서 확인해 주세요.' : 'AI 답변이 생성되지 않았습니다. 원본 채팅에서 대화 상태를 확인해 주세요.';
        renderState();
        renderChoices();
        const job = snapshotUI;
        const note = $('snapshotNote');
        note.hidden = !job;
        note.dataset.phase = job?.phase || '';
        note.textContent = job?.message || '';
        $('history').disabled = piece || adBlocked() || busy || !latest?.ok || !!latest?.historyComplete || job?.phase === 'generating';
        $('history').textContent = latest?.historyComplete ? '전체 기록 수집됨' : '이전 기록 불러오기';
        $('snapshotCreate').textContent = latest?.snapshotControl?.failed ? '스냅샷 생성 실패' : latest?.snapshotControl?.cost ? '스냅샷 생성 (' + latest.snapshotControl.cost + ')' : '스냅샷 생성';
        $('snapshotCreate').disabled = !!latest?.snapshotControl?.failed || blocked || busy || initialCollection || !latest?.snapshotControl?.enabled || job?.phase === 'generating' || (job?.phase === 'unconfirmed' && (job.index == null || job.index === latest?.snapshotControl?.index));
        $('snapshotCreate').title = latest?.snapshotControl?.enabled ? '최신 AI 응답의 스냅샷 생성' : '제타의 스냅샷 생성 버튼을 찾지 못했거나 현재 사용할 수 없습니다.';
        const text = $('draft').value;
        const conflict = !!latest?.draft && latest.draft !== text;
        $('send').disabled = blocked || busy || initialCollection || !latest?.ready || latest.pending || conflict || !text.trim() || text.length > (latest?.maxLength || 5000);
        $('draft').maxLength = latest?.maxLength || 5000;
        $('info').textContent = `${limited ? '일일 대화 한도 도달' : restrictions.cooldown ? '일시적 대화 제한' : restrictions.response === 'unconfirmed' ? 'AI 응답 확인 불가 · 채팅 확인 필요' : restrictions.response === 'failed' ? 'AI 답변 미생성 · 채팅 확인 필요' : restrictions.response === 'waiting' ? 'AI 답변 확인 중' : busy ? '작업 중' : latest?.choices?.recognized && !latest?.ready ? '선택지 모드' : latest?.pending ? 'AI 응답 진행 중' : conflict ? '기존 채팅 초안과 다름 (채팅에서 확인)' : latest?.ready ? '직접 입력 가능' : '제타 입력창 대기 중'}`;
        renderAnswerControls();
    }

    function accept(s) {
        updateConversation(s);
        if (typeof s?.dailyLimit === 'boolean')
            restrictions.limit = s.dailyLimit;
        if (typeof s?.adRequired === 'boolean')
            restrictions.ad = s.adRequired;
        if (!s?.ok) {
            applyPieceFailure(s);
            latest = null;
            controls();
            status(s?.error || '채팅 프레임 연결 중');
            return;
        }
        if (!latest && initialCollection)
            status('채팅 프레임 연결됨');
        latest = s;
        snapshotUI = s.snapshotJob || null;
        applyPieceFailure(s);
        const next = reconcilePreview(s.messages.filter(m => m.type === 'text' || m.type === 'image'), restrictions.response);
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
        // Synchronize a parent-only purchase sheet even if the user exits before the next poll.
        if (!$('reader').hidden && detectPiecePurchase())
            request('snapshot').catch(() => {});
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
        resetRestrictions();
        snapshotUI = null;
        pages = [];
        story = [];
        storySignature = "";
        layoutSignature = "";
        page = 0;
        follow = true;
        latest = null;
        render(true);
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
    $('pieceExit').onclick = close;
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
        render(true);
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
        await executeRequest(token, () => request('createSnapshot', undefined, target), r => {
            updateConversation(r);
            if (r?.dailyLimit) {
                restrictions.limit = true;
                controls();
            }
            if (r?.adRequired) {
                restrictions.ad = true;
                controls();
            }
            if (applyPieceFailure(r))
                return;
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
        }, () => {
            snapshotUI = { phase: 'unconfirmed', message: '스냅샷 실행 결과 확인 불가 · 채팅에서 확인하세요 (자동 재시도 없음)' };
            status(snapshotUI.message);
        }, true);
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
        await executeRequest(token, () => request('send', text), r => {
            updateConversation(r);
            if (r?.dailyLimit)
                restrictions.limit = true;
            if (r?.adRequired)
                restrictions.ad = true;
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
        }, e => {
            clearSendPreview();
            status('전송 결과 확인 불가: ' + e.message + ' (자동 재전송 없음)');
        });
    };

    async function collectInitial(token) {
        if (busy)
            return;
        busy = true;
        controls();
        status('책을 준비하는 중 · 과거 기록 자동 수집');
        await executeRequest(token, () => request('collect'), s => {
            accept(s);
            status(s?.ok ? (s.historyComplete ? '전체 기록 수집 완료' : '기록 일부 수집 완료 · 필요하면 다시 불러오세요') : (s?.error || '수집 실패') + ' · 책을 다시 열어 재시도');
        }, e => {
            status(e.message);
        });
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
                const piece = pieceBlocked();
                if ((!$('pieceNotice').hidden) !== piece || shown !== (!piece && adBlocked() && !limitBlocked()) || (!$('limitNotice').hidden) !== (!piece && limitBlocked())) {
                    if (piece)
                        applyPieceFailure();
                    controls();
                }
            }
            poll();
        }
    }, 650);
    $('launch').hidden = !room();
})();
