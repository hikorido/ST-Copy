// Stable Tavern Helper entry point. Install only the version selected in Settings.
const bundled = { version: 2, commit: 'eb89d850a76dc8a0946f6c98745e6af53c92d4d6' };
const releaseURL = 'https://raw.githubusercontent.com/hikorido/ST-Copy/main/release.json';
const installedKey = 'st_copy_installed_release_v1';
const storage = () => window.top.localStorage;
let current, runtime, panel, candidate;
let busy = false;
let alive = true;
let message = '尚未检查';
let retries = 0;
window.addEventListener('pagehide', () => { alive = false; }, { once: true });

function valid(release) {
    return Number.isSafeInteger(release?.version) && release.version > 0 &&
        typeof release.commit === 'string' && /^[0-9a-f]{40}$/.test(release.commit);
}

function versionLabel(release) {
    return typeof release.displayVersion === 'string' && /^\d+(?:\.\d+){1,2}$/.test(release.displayVersion)
        ? 'V' + release.displayVersion
        : 'v' + release.version;
}

async function download(release) {
    if (!valid(release)) throw Error('无效的版本信息');
    const url = `https://cdn.jsdelivr.net/gh/hikorido/ST-Copy@${release.commit}/runtime.js`;
    const mod = await import(retries ? url + '?retry=' + retries : url);
    if (mod.version !== release.version || typeof mod.mount !== 'function') throw Error('版本不符');
    return mod;
}

const updater = {
    state: () => ({ message, busy, label: candidate ? '更新到 ' + versionLabel(candidate) : '检查更新' }),
    async act() {
        if (busy || !alive) return;
        busy = true;
        const target = candidate;
        message = target ? '正在更新…' : '正在检查…';
        panel.renderUpdate();
        try {
            if (!target) {
                const response = await fetch(releaseURL, {
                    cache: 'no-store', credentials: 'omit', redirect: 'error',
                    signal: AbortSignal.timeout(15000),
                });
                if (!response.ok) throw Error('检查失败');
                const release = await response.json();
                if (!valid(release)) throw Error('版本信息无效');
                if (release.version < current.version ||
                    (release.version === current.version && release.commit !== current.commit)) {
                    throw Error('版本信息不一致');
                }
                candidate = release.version > current.version ? release : null;
                message = candidate ? '有更新 ' + versionLabel(release) : '已是最新版本';
            } else {
                const next = await download(target);
                if (!alive) return;
                // Keep the current module available for rollback until mounting and persistence succeed.
                try {
                    panel = next.mount(updater);
                    storage().setItem(installedKey, JSON.stringify(target));
                } catch (error) {
                    panel = runtime.mount(updater);
                    panel.openSettings();
                    throw error;
                }
                runtime = next;
                current = target;
                candidate = null;
                message = '已更新';
                panel.openSettings();
            }
        } catch {
            if (target) retries++;
            message = target ? '更新失败，当前版本仍可使用，可重试' : '检查失败，请检查网络后重试';
        } finally {
            busy = false;
            if (alive) panel.renderUpdate();
        }
    },
};

let saved;
try { saved = JSON.parse(storage().getItem(installedKey)); } catch {}
current = valid(saved) && saved.version >= bundled.version ? saved : bundled;
try {
    runtime = await download(current);
} catch (error) {
    if (current === bundled) throw error;
    current = bundled;
    runtime = await download(bundled);
    message = '已保存的版本加载失败，正在使用内置版本';
}
if (alive) panel = runtime.mount(updater);
