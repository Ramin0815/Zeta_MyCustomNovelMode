// Resolve each scene by the actual document and its live run ID.
const scenes = new Map();
const origin = (u, o) => {
    try {
        return new URL(u).origin === o;
    }
    catch {
        return false;
    }
};
const isRoom = u => {
    try {
        const x = new URL(u);
        return x.origin === 'https://zeta-ai.io' && /^\/(?:[a-z]{2}\/)?rooms\//.test(x.pathname);
    }
    catch {
        return false;
    }
};
const validRun = r => typeof r === 'string' && /^[\w-]{1,160}$/.test(r);
const key = (tab, run) => `${tab}:${run}`;
const actions = ['snapshot', 'collect', 'send', 'choose', 'direct', 'createSnapshot', 'answerAction', 'answerSubmit', 'answerCancel'];
const sceneURL = u => {
    try {
        const x = new URL(u);
        return x.origin === 'https://frame.pingpong.ai' && x.pathname === '/v2/index.html';
    }
    catch {
        return false;
    }
};

function deadline(p, ms, label) {
    let timer;
    return Promise.race([p, new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error(label + ' 시간 초과')), ms);
        })]).finally(() => clearTimeout(timer));
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg || msg.channel !== 'novel-v08')
        return;
    const fail = (error, stage) => reply({ ok: false, error, stage });
    if (sender.id !== chrome.runtime.id || !sender.tab) {
        fail('확장 프로그램 발신자 확인 실패', 'sender');
        return;
    }
    const tab = sender.tab.id;
    if (msg.action === 'register') {
        if (sender.frameId === 0 || !sceneURL(sender.url) || !validRun(msg.run)) {
            fail('채팅 프레임 등록 조건 불일치', 'register');
            return;
        }
        if (sender.tab.url && !origin(sender.tab.url, 'https://zeta-ai.io')) {
            fail('부모 사이트 확인 실패', 'register');
            return;
        }
        scenes.set(key(tab, msg.run), { frameId: sender.frameId, documentId: sender.documentId });
        reply({ ok: true, stage: 'registered' });
        return;
    }
    if (sender.frameId !== 0 || !(origin(sender.url, 'https://zeta-ai.io') || sender.origin === 'https://zeta-ai.io') || !actions.includes(msg.action)) {
        fail('부모 페이지 발신자 확인 실패', 'sender');
        return;
    }
    if (!validRun(msg.run)) {
        fail('채팅 프레임 주소 준비 중', 'run');
        return;
    }
    const k = key(tab, msg.run);
    const deliver = (scene, action) => chrome.tabs.sendMessage(tab, {
        channel: 'novel-scene-v08',
        action,
        run: msg.run,
        text: msg.text,
        choice: msg.choice
    }, scene.documentId ? { documentId: scene.documentId } : { frameId: scene.frameId });
    const identify = async (scene) => {
        try {
            return (await deadline(deliver(scene, 'identify'), 1800, '프레임 식별'))?.ok === true;
        }
        catch {
            return false;
        }
    };

    async function discover() {
        const frames = await deadline(chrome.webNavigation.getAllFrames({ tabId: tab }), 2000, '프레임 목록 조회');
        const candidates = (frames || []).filter(f => f.parentFrameId === 0 && sceneURL(f.url));
        if (!candidates.length)
            throw Error('채팅 iframe 탐색: 대상 없음');
        // Navigation metadata may contain the original URL or omit its fragment.
        // The live isolated-world listener verifies the requested run instead.
        const matching = candidates.filter(f => {
            const p = new URLSearchParams(new URL(f.url).hash.slice(1));
            return p.get('run') === msg.run && p.get('host') === 'https://zeta-ai.io';
        });
        const ordered = [...matching, ...candidates.filter(f => !matching.includes(f))];
        for (const f of ordered) {
            const scene = { frameId: f.frameId, documentId: f.documentId };
            if (await identify(scene)) {
                scenes.set(k, scene);
                return scene;
            }
        }
        // Reinject only a uniquely identified URL; never inject into an ambiguous candidate.
        if (matching.length === 1) {
            const f = matching[0], scene = { frameId: f.frameId, documentId: f.documentId };
            const target = f.documentId ? { tabId: tab, documentIds: [f.documentId] } : { tabId: tab, frameIds: [f.frameId] };
            await deadline(chrome.scripting.executeScript({ target, files: ['parser.js', 'content.js'] }), 2000, '채팅 스크립트 주입');
            if (await identify(scene)) {
                scenes.set(k, scene);
                return scene;
            }
        }
        throw Error('채팅 iframe ' + candidates.length + '개 발견 · 현재 Run 식별 응답 없음');
    }
    (async () => {
        // SPA content script sender.url can refer to the initial document address.
        // Validate the current top-frame URL instead of relying on that address.
        const top = await deadline(chrome.webNavigation.getFrame({ tabId: tab, frameId: 0 }), 2000, '부모 URL 조회');
        if (!isRoom(top?.url) && !isRoom(sender.tab.url))
            throw Error('현재 부모 페이지가 채팅방이 아님');
        let scene = scenes.get(k);
        if (!scene || !(await identify(scene)))
            scene = await discover();
        try {
            const r = await (msg.action === 'snapshot' ? deadline(deliver(scene, msg.action), 2500, '채팅 데이터 조회') : deliver(scene, msg.action));
            if (!r)
                throw Error('채팅 프레임 응답 없음');
            return { ...r, stage: r.ok ? 'connected' : 'scene' };
        }
        catch (e) {
            if (scenes.get(k) === scene)
                scenes.delete(k);
            throw e;
        }
    })().then(reply, e => fail(e.message || '채팅 프레임 연결 실패', 'bridge'));
    return true;
});
chrome.tabs.onRemoved.addListener(id => {
    for (const k of scenes.keys())
        if (k.startsWith(id + ':'))
            scenes.delete(k);
});
