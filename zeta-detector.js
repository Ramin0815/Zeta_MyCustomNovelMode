(() => {
    'use strict';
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

    // The scene and reader retain their original visibility checks.
    function detectPiecePurchase(isVisible) {
        return [...document.querySelectorAll('[data-sentry-source-file="PiecePurchaseBottomSheet.tsx"] [data-sentry-component="PieceChargeBalance"]')].some(e => isVisible(e) && getComputedStyle(e).opacity !== '0' && !e.closest('[inert]'));
    }

    function detectReaderPiecePurchase() {
        return detectPiecePurchase(e => e.getClientRects().length > 0 && !e.closest('[hidden],[aria-hidden="true"]') && getComputedStyle(e).visibility === 'visible');
    }

    globalThis.ZetaDetector = { detectAd, detectDailyLimit, detectPiecePurchase, detectReaderPiecePurchase };
})();
