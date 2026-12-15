(() => {
    'use strict';
    const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });

    function build(story, w, h, container, appendBlock) {
        const measure = document.createElement('article');
        measure.className = 'page measure';
        Object.assign(measure.style, { width: w + 'px', height: h + 'px', background: 'none' });
        container.append(measure);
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
        return result;
    }

    globalThis.NovelPagination = { build };
})();
