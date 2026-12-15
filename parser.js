/* DOM adapter; no network or account access. */
globalThis.NovelParser ??= (() => {
    const logSelector = '[role="log"]';
    const rowSelector = '[data-index][data-key^="message-"], [data-index][data-key^="pending-user"], [data-index][data-key^="local-reply"]';
    const clean = s => (s || '').trim();
    // Only accept story media, never profile images or decorative icons.
    // Swiper keeps other answer candidates mounted. Only the selected one is story content.
    const selected = el => {
        const slide = el.closest('.swiper-slide');
        return !slide || slide.classList.contains('swiper-slide-active');
    };

    function media(row) {
        return [...row.querySelectorAll('img')].flatMap(img => {
            if (!selected(img))
                return [];
            const src = img.currentSrc || img.getAttribute('src') || '';
            let u;
            try {
                u = new URL(src, document.baseURI);
            }
            catch {
                return [];
            }
            if (u.protocol !== 'https:' || u.hostname !== 'image.zeta-ai.io')
                return [];
            if (/profile|avatar|emoji|icon|badge/i.test(u.pathname))
                return [];
            const explicit = img.closest('button[aria-label="View image"], [data-testid*="snapshot" i], [data-testid*="illustration" i], [aria-label*="snapshot" i], [aria-label*="스냅샷"]');
            const marked = /snapshot|plot-intro-image|generated-image|scene-image/i.test(u.pathname);
            const w = img.naturalWidth || Number(img.getAttribute('width')) || img.width;
            const h = img.naturalHeight || Number(img.getAttribute('height')) || img.height;
            // Unknown large images are diagnostics only, unless within an explicitly marked story-media element.
            if (!explicit && !marked)
                return [];
            return [{ type: 'image', src: u.href, width: w, height: h }];
        });
    }
    // Read the name from the character bubble's own header, not a shared
    // response ancestor. The avatar is a fallback only within that same row.
    function speakerFor(chat, row) {
        for (let branch = chat; branch.parentElement && branch.parentElement !== row; branch = branch.parentElement) {
            const parent = branch.parentElement;
            // Verified markup: a caption header immediately before the bubble.
            const header = branch.previousElementSibling;
            // User bubbles have a direct caption before the right-aligned bubble.
            if (header?.matches('span.caption1') && branch.querySelector('.bg-bubble-user') && parent.classList.contains('items-end')) {
                const name = clean(header.textContent);
                if (name)
                    return name;
            }
            if (header && header.classList.contains('flex-row')) {
                const label = header.querySelector(':scope > span.caption1');
                if (label && !header.querySelector('.chat, button, img')) {
                    const name = clean(label.textContent);
                    if (name)
                        return name;
                }
            }
            // Older layouts: avatar button is a direct sibling of the text column.
            const avatars = [...parent.querySelectorAll(':scope > button > img[alt]:not([alt=""])')].filter(img => {
                try {
                    const u = new URL(img.currentSrc || img.getAttribute('src') || '', document.baseURI);
                    return u.protocol === 'https:' && u.hostname === 'image.zeta-ai.io' && /^\/(?:profile-image|user-plot-chat-profile-image)\//i.test(u.pathname);
                }
                catch {
                    return false;
                }
            });
            if (avatars.length === 1 && parent.querySelectorAll('.chat').length === 1)
                return clean(avatars[0].alt);
        }
        return '';
    }

    function parse(row) {
        const base = { id: row.dataset.key, index: Number(row.dataset.index) };
        const images = media(row);
        const chats = [...row.querySelectorAll('.chat')].filter(x => selected(x) && !x.parentElement?.closest('.chat'));
        const statusChats = chats.filter(x => x.tagName === 'SPAN' && !x.querySelector('p') && x.querySelector('span.font-bold'));
        const bodyChats = chats.filter(x => !statusChats.includes(x));
        const statusFields = statusChats.map(x => {
            const label = x.querySelector('span.font-bold');
            const value = clean(x.textContent.slice(x.textContent.indexOf(label.textContent) + label.textContent.length));
            const group = x.closest('button')?.parentElement || x.parentElement;
            const heading = group?.querySelector(':scope > span.caption1.font-semibold');
            return { label: clean(label.textContent), value, group: clean(heading?.textContent) };
        });
        if (!bodyChats.length && images.length)
            return { ...base, ...images[0], images, statusFields };
        if (!bodyChats.length && chats.length)
            return { ...base, type: 'status', statusFields, text: chats.map(x => clean(x.textContent)).join('\n') };
        if (!bodyChats.length)
            return { ...base, type: 'unknown' };
        const speaker = '';
        const isUser = bodyChats.some(chat => !!chat.closest('.bg-bubble-user'));
        const blocks = [];
        for (const chat of bodyChats) {
            const start = blocks.length;
            const name = speakerFor(chat, row);
            if (chat.tagName === 'SPAN' && !name && !chat.querySelector('em,p')) {
                for (const text of chat.textContent.split(/\n\s*\n/))
                    if (clean(text))
                        blocks.push({ type: 'narration', text: clean(text) });
            }
            else {
                // Preserve mixed inline narration/dialogue in source order.
                function walk(node, kind) {
                    if (node.nodeType === 3) {
                        if (node.textContent)
                            blocks.push({ type: kind, text: node.textContent });
                        return;
                    }
                    if (node.nodeType !== 1)
                        return;
                    if (node.tagName === 'BR') {
                        blocks.push({ type: kind, text: '\n' });
                        return;
                    }
                    const next = node.tagName === 'EM' ? 'narration' : kind;
                    for (const child of node.childNodes)
                        walk(child, next);
                    if (node.tagName === 'P')
                        blocks.push({ type: 'break', text: '' });
                }
                walk(chat, 'dialogue');
                const merged = [];
                for (const b of blocks.slice(start)) {
                    const last = merged.at(-1);
                    if (b.type !== 'break' && last?.type === b.type)
                        last.text += b.text;
                    else
                        merged.push({ ...b });
                }
                blocks.splice(start, blocks.length - start, ...merged.filter(b => b.type !== 'break' && clean(b.text)).map(b => ({ ...b, text: clean(b.text) })));
            }
            if (name && blocks.length > start)
                blocks[start].speaker = name;
        }
        return blocks.length ? {
            ...base,
            type: 'text',
            speaker,
            blocks,
            statusFields,
            images,
            isUser
        } : { ...base, type: 'unknown' };
    }

    function snapshot(doc = document) {
        return [...(doc.querySelector(logSelector)?.querySelectorAll(rowSelector) || [])].map(parse).sort((a, b) => a.index - b.index);
    }
    return { snapshot, logSelector, rowSelector, media };
})();
