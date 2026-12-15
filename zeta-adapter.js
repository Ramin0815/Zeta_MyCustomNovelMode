(() => {
    'use strict';
    const box = () => document.querySelector('textarea[name="message"]');

    const send = () => document.querySelector('[data-testid="chat-send-button"]');

    const log = () => document.querySelector(NovelParser.logSelector);

    const dock = () => document.querySelector('[data-testid="chat-bottom-dock"]');

    const visible = e => !!e && e.isConnected && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]');

    const enabled = e => visible(e) && !e.disabled && e.getAttribute('aria-disabled') !== 'true';

    const controlText = e => (e.innerText || e.textContent || '').trim();

    const directPattern = /^(직접\s*(입력|작성)(하기)?|직접\s*답변(하기)?|type (a |your )?(reply|message)|write (a |your )?(reply|message)|custom (reply|input))$/i;

    // Native composer availability, not provisional rows, gates new turns.
    function composerReady() {
        const el = box(), button = send();
        return !!el && el.isConnected && !el.disabled && !el.readOnly &&
            !!button && button.isConnected;
    }

    // Only native controls inside the composer dock.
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

    const snapshotNotices = () => [...document.querySelectorAll('[role="alert"],[role="status"],[role="dialog"],[role="alertdialog"],[data-sonner-toast],[data-testid*="toast" i]')].filter(visible).map(e => controlText(e).slice(0, 240)).filter(Boolean);

    const answerLabels = {
        report: 'Report message',
        edit: 'Edit message',
        ai: 'Regenerate with a request',
        previous: 'Previous answer',
        next: 'Regenerate answers'
    };

    function latestAnswer(isCollecting, hasLaterMessage) {
        const area = log();
        if (!area || Math.abs(area.scrollTop) >= 3 || isCollecting)
            return null;
        const row = [...area.querySelectorAll(NovelParser.rowSelector)].sort((a, b) => Number(b.dataset.index) - Number(a.dataset.index))[0];
        if (!row || row.querySelector('.bg-bubble-user') || /^pending-user/.test(row.dataset.key))
            return null;
        const index = Number(row.dataset.index);
        if (hasLaterMessage(index))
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
            return { kind, input: inputs[0], submit: submit[0], cancel: cancel[0], dialog: null };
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
            matches.push({ kind, input, submit: submit[0], cancel: cancel[0], dialog });
        }
        return matches.length === 1 ? matches[0] : null;
    }

    function formLive(f) {
        return f && visible(f.input) && visible(f.submit) && visible(f.cancel);
    }

    // The native cooldown replaces the textarea with a timer. Do not mirror seconds.
    function detectCooldown() {
        return [...(dock()?.querySelectorAll('[role="timer"]') || [])].some(e => visible(e) && controlText(e).replace(/\s+/g, ' ').includes('뒤에 다시 대화할 수 있어요'));
    }

    const activeSlide = c => c?.row.querySelector('.swiper-slide-active') || null;

    globalThis.ZetaAdapter = {
        box, send, log, visible, enabled, controlText, composerReady,
        choiceControls, snapshotFailure, snapshotControl, snapshotNotices, answerLabels, latestAnswer, nativeDialogs,
        nativeInputs, inputText, inputMax, findAnswerForm, formLive, detectCooldown, activeSlide
    };
})();
