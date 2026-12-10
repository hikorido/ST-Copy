// 快捷去标签复制：在每层非系统消息左下角添加快捷复制栏（支持自定义剔除标签、右键/长按复制原文、跨主题自适应）。
export const version = 3;
export const displayVersion = '2.1';

export function mount(updater) {
    const hostWindow = (() => {
        let current = window;
        try {
            while (current.parent && current.parent !== current) current = current.parent;
        } catch {}
        return current;
    })();
    const doc = hostWindow.document;
    const GLOBAL_KEY = '__TH_CLEAN_FLOOR_COPY__';
    const STYLE_ID = 'th-clean-floor-copy-style';
    const MODAL_ID = 'th-clean-floor-copy-modal';
    const STORAGE_KEY = 'th_clean_floor_copy_v1';
    const BAR_CLASS = 'th-floor-copy-bar';
    const SHOW_RAW_ATTR = 'data-th-copy-show-raw';
    const MES_SELECTOR = '#chat > .mes:not(.smallSysMes, [ch_name="SillyTavern System"], [is_system="true"])';

    hostWindow[GLOBAL_KEY]?.destroy?.();

    const DEFAULT_CONFIG = {
        stripTags: ['thinking', 'think', 'choice'],
        stripDraftComments: true,
        collapseBlankLines: true,
        showRawButton: false,
    };

    const normalizeTags = raw => {
        const items = Array.isArray(raw) ? raw : String(raw ?? '').split(/[,，\n]/);
        const seen = new Set();
        const result = [];
        for (const item of items) {
            const cleaned = String(item).trim().replace(/[<>/\s]/g, '');
            const key = cleaned.toLowerCase();
            if (cleaned && !seen.has(key)) {
                seen.add(key);
                result.push(cleaned);
            }
        }
        return result;
    };

    const loadConfig = () => {
        try {
            const raw = hostWindow.localStorage.getItem(STORAGE_KEY);
            if (!raw) return { ...DEFAULT_CONFIG, stripTags: [...DEFAULT_CONFIG.stripTags] };
            const parsed = JSON.parse(raw);
            return {
                stripTags: Array.isArray(parsed.stripTags) ? normalizeTags(parsed.stripTags) : [...DEFAULT_CONFIG.stripTags],
                stripDraftComments: typeof parsed.stripDraftComments === 'boolean' ? parsed.stripDraftComments : DEFAULT_CONFIG.stripDraftComments,
                collapseBlankLines: typeof parsed.collapseBlankLines === 'boolean' ? parsed.collapseBlankLines : DEFAULT_CONFIG.collapseBlankLines,
                showRawButton: typeof parsed.showRawButton === 'boolean' ? parsed.showRawButton : DEFAULT_CONFIG.showRawButton,
            };
        } catch {
            return { ...DEFAULT_CONFIG, stripTags: [...DEFAULT_CONFIG.stripTags] };
        }
    };

    let config = loadConfig();

    const saveConfig = next => {
        config = {
            stripTags: normalizeTags(next.stripTags),
            stripDraftComments: Boolean(next.stripDraftComments),
            collapseBlankLines: Boolean(next.collapseBlankLines),
            showRawButton: Boolean(next.showRawButton),
        };
        try {
            hostWindow.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
        } catch {}
        syncRootFlags();
    };

    const syncRootFlags = () => {
        doc.documentElement.setAttribute(SHOW_RAW_ATTR, config.showRawButton ? 'true' : 'false');
    };

    const stripConfiguredTags = (text, stripTags = config.stripTags, collapseBlankLines = config.collapseBlankLines) => {
        let result = String(text ?? '');
        if (config.stripDraftComments) {
            result = result.replace(/<!--[\s\S]*?-->/g, comment =>
                /^<!--\s*draft\s*:/i.test(comment) ? '' : comment
            );
        }
        for (const tag of normalizeTags(stripTags)) {
            const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const pairedRe = new RegExp(`<${escaped}(?:\\s[^>]*)?>[\\s\\S]*?<\\/${escaped}>`, 'gi');
            const selfClosingRe = new RegExp(`<${escaped}(?:\\s[^>]*)?\\/>`, 'gi');
            result = result.replace(pairedRe, '').replace(selfClosingRe, '');
        }
        if (collapseBlankLines) {
            // Keep one paragraph break, using the original line-ending style.
            result = result.replace(/(\r?\n)(?:[^\S\r\n]*\r?\n){2,}/g, '$1$1');
        }
        // Trim blank edge lines without trimming indentation from a line of text.
        if (!result.trim()) return '';
        return result.replace(/^(?:[^\S\r\n]*\r?\n)+|(?:\r?\n[^\S\r\n]*)+$/g, '');
    };

    const CSS = `
.${BAR_CLASS} {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 8px;
  padding: 2px 4px;
  border-radius: 8px;
  border: 1px solid transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.${BAR_CLASS}:hover {
  background: var(--hm-quote-bg, color-mix(in srgb, var(--SmartThemeBodyColor, #888) 6%, transparent));
  border-color: var(--hm-ui-border, var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.22)));
}
.mes_block:has(> .mes_text > .edit_textarea) > .${BAR_CLASS} {
  display: none;
}
.${BAR_CLASS} .th-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--hm-ui-icon, var(--SmartThemeEmColor, currentColor));
  opacity: var(--hm-control-opacity, 0.72);
  font-size: calc(var(--mainFontSize, 14px) * 0.85);
  line-height: 1;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition: color 0.15s ease, opacity 0.15s ease, background-color 0.15s ease;
}
.${BAR_CLASS} .th-copy-btn:hover,
.${BAR_CLASS} .th-copy-btn:focus-visible {
  color: var(--hm-ui-icon-active, var(--SmartThemeBodyColor, currentColor));
  background: var(--hm-ui-hover-bg, color-mix(in srgb, var(--SmartThemeBodyColor, #888) 12%, transparent));
  opacity: 1;
  outline: none;
}
.${BAR_CLASS} .th-copy-btn.is-copied {
  color: #16a34a;
  opacity: 1;
}
.${BAR_CLASS} .th-copy-btn.icon-only {
  padding: 0 7px;
}
.${BAR_CLASS} .th-copy-raw-wrap {
  display: none;
  align-items: center;
}
html[${SHOW_RAW_ATTR}="true"] .${BAR_CLASS} .th-copy-raw-wrap {
  display: inline-flex;
}
.${BAR_CLASS} .th-copy-divider {
  width: 1px;
  height: 13px;
  background: var(--hm-ui-border, var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.25)));
  margin: 0 2px;
}
#${MODAL_ID} {
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: none;
  place-items: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
}
#${MODAL_ID}.open {
  display: grid;
}
#${MODAL_ID} .th-copy-dialog {
  width: 100%;
  max-width: 420px;
  box-sizing: border-box;
  padding: 18px;
  border-radius: 14px;
  background: var(--hm-card-bg, var(--SmartThemeBlurTintColor, #1e242b));
  color: var(--hm-reading-color, var(--SmartThemeBodyColor, #eee));
  border: 1px solid var(--hm-ui-border, var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.28)));
  box-shadow: 0 16px 42px rgba(0, 0, 0, 0.32);
  font-family: inherit;
}
#${MODAL_ID} .th-copy-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
#${MODAL_ID} .th-copy-release {
  display: inline-flex;
  align-items: center;
  flex: none;
  white-space: nowrap;
  color: var(--hm-reading-muted, var(--SmartThemeEmColor, #a9b1bc));
  font-size: 12px;
}
#${MODAL_ID} [data-th-update] {
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 14px;
}
#${MODAL_ID} [data-th-update]:disabled { opacity: .6; cursor: wait; }
#${MODAL_ID} [data-th-update]:focus-visible { outline: 2px solid currentColor; }
#${MODAL_ID} [data-th-status] { margin: 0; font-size: 12px; }
#${MODAL_ID} h3 {
  min-width: 0;
  overflow-wrap: anywhere;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
#${MODAL_ID} .th-copy-hint {
  margin: 0 0 12px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--hm-reading-muted, var(--SmartThemeEmColor, #9aa4b2));
}
#${MODAL_ID} input[type="text"] {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  margin-bottom: 12px;
  border-radius: 8px;
  border: 1px solid var(--hm-ui-border, var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.3)));
  background: var(--hm-input-bg, var(--SmartThemeChatTintColor, rgba(0, 0, 0, 0.15)));
  color: var(--hm-reading-color, var(--SmartThemeBodyColor, #eee));
  font-size: 13px;
}
#${MODAL_ID} label.th-copy-check {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
  cursor: pointer;
}
#${MODAL_ID} .th-copy-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}
#${MODAL_ID} .th-copy-modal-btn {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid var(--hm-ui-border, var(--SmartThemeBorderColor, rgba(128, 128, 128, 0.3)));
  background: var(--hm-surface, transparent);
  color: var(--hm-reading-color, var(--SmartThemeBodyColor, #eee));
  font-size: 13px;
  cursor: pointer;
}
#${MODAL_ID} .th-copy-modal-btn.primary {
  border-color: var(--hm-ui-accent, var(--SmartThemeQuoteColor, #4a90e2));
  color: var(--hm-ui-accent, var(--SmartThemeQuoteColor, #4a90e2));
  font-weight: 600;
}
`;

    const injectStyle = () => {
        let style = doc.getElementById(STYLE_ID);
        if (!style) {
            style = doc.createElement('style');
            style.id = STYLE_ID;
            doc.head.appendChild(style);
        }
        if (style.textContent !== CSS) style.textContent = CSS;
    };

    const writeClipboard = async text => {
        if (hostWindow.navigator?.clipboard?.writeText) {
            try {
                await hostWindow.navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        const ta = doc.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
        doc.body.appendChild(ta);
        ta.select();
        let ok = false;
        try {
            ok = doc.execCommand('copy');
        } catch {}
        ta.remove();
        return ok;
    };

    const getMessageRawText = mes => {
        const context = hostWindow.SillyTavern?.getContext?.();
        const mesIdAttr = mes.getAttribute('mesid');
        const mesId = mesIdAttr !== null && mesIdAttr !== '' ? Number(mesIdAttr) : NaN;
        if (Number.isInteger(mesId) && typeof context?.chat?.[mesId]?.mes === 'string') {
            return context.chat[mesId].mes;
        }
        return mes.querySelector('.mes_text')?.innerText || '';
    };

    const flashCopied = btn => {
        const icon = btn.querySelector('i');
        if (!icon) return;
        if (!btn.dataset.origIcon) btn.dataset.origIcon = icon.className;
        icon.className = 'fa-solid fa-check';
        btn.classList.add('is-copied');
        hostWindow.clearTimeout(Number(btn.dataset.timerId || 0));
        btn.dataset.timerId = String(hostWindow.setTimeout(() => {
            icon.className = btn.dataset.origIcon;
            btn.classList.remove('is-copied');
        }, 1400));
    };

    const performCopy = async (mes, btn, mode) => {
        const raw = getMessageRawText(mes);
        const output = mode === 'raw' ? raw : stripConfiguredTags(raw);
        const ok = await writeClipboard(output);
        if (ok) {
            flashCopied(btn);
            const tip = mode === 'raw'
                ? '已复制整层原文'
                : (config.stripTags.length ? `已过滤复制（剔除 ${config.stripTags.length} 类标签）` : '已复制整层内容');
            hostWindow.toastr?.success?.(tip);
        } else {
            hostWindow.toastr?.error?.('复制失败，请检查剪贴板权限');
        }
    };

    const createBar = () => {
        const bar = doc.createElement('div');
        bar.className = BAR_CLASS;
        bar.setAttribute('aria-label', '楼层底部快捷复制');
        bar.innerHTML = `
            <button type="button" class="th-copy-btn" data-th-action="filtered" title="左键：按规则去标签复制 ｜ 右键或长按：复制原文">
                <i class="fa-regular fa-copy"></i>
                <span>复制</span>
            </button>
            <span class="th-copy-raw-wrap">
                <span class="th-copy-divider"></span>
                <button type="button" class="th-copy-btn" data-th-action="raw" title="复制未过滤的整层原文">
                    <i class="fa-regular fa-file-lines"></i>
                    <span>原文</span>
                </button>
            </span>
            <button type="button" class="th-copy-btn icon-only" data-th-action="settings" title="设置过滤标签与按钮显示">
                <i class="fa-solid fa-gear"></i>
            </button>
        `;
        return bar;
    };

    const injectBars = () => {
        const messages = doc.querySelectorAll(MES_SELECTOR);
        for (const mes of messages) {
            const block = mes.querySelector(':scope > .mes_block');
            if (!block) continue;
            if (block.querySelector(`:scope > .${BAR_CLASS}`)) continue;
            block.appendChild(createBar());
        }
    };

    function scanCurrentChat() {
        const chat = hostWindow.SillyTavern?.getContext?.()?.chat;
        if (!Array.isArray(chat)) throw Error('当前聊天不可读');
        const names = new Map();
        for (const message of chat) {
            if (typeof message?.mes !== 'string') continue;
            const opened = new Set();
            // Comments, including an unfinished final comment, are never tag candidates.
            const text = message.mes.replace(/<!--[\s\S]*?(?:-->|$)/g, '');
            const tags = /<(\/?)([\p{L}_:][\p{L}\p{N}\p{M}_.:-]*)(\s+(?:[^<>"']|"[^"]*"|'[^']*')*?)?(\/?)>/gu;
            for (const [, closing, name, attrs, selfClosing] of text.matchAll(tags)) {
                const key = name.toLowerCase();
                if (closing) {
                    if (attrs || selfClosing || !opened.has(key)) continue;
                } else if (!selfClosing) {
                    opened.add(key);
                    continue;
                }
                if (!names.has(key)) names.set(key, name);
            }
        }
        return [...names.values()];
    }

    const ensureModal = () => {
        let modal = doc.getElementById(MODAL_ID);
        if (modal) return modal;
        modal = doc.createElement('div');
        modal.id = MODAL_ID;
        modal.innerHTML = `
            <div class="th-copy-dialog" role="dialog" aria-modal="true" aria-label="快捷去标签复制设置">
                <div class="th-copy-heading">
                    <h3>快捷去标签复制设置</h3>
                    <div class="th-copy-release">
                        <span>V${displayVersion}</span>
                        <button type="button" data-th-update>
                            <i class="fa-solid fa-arrows-rotate" data-th-update-icon aria-hidden="true"></i>
                        </button>
                    </div>
                </div>
                <p data-th-status role="status" aria-live="polite"></p>
                <p class="th-copy-hint">输入复制时自动剔除的标签名（英文逗号分隔）。点击「复制」时会应用下方设置。</p>
                <input type="text" data-th-field="tags" placeholder="例如：thinking, think, choice, details" />
                <button type="button" class="th-copy-modal-btn" data-th-scan>扫描当前聊天</button>
                <p data-th-scan-status role="status"></p>
                <div data-th-choices></div>
                <label class="th-copy-check">
                    <input type="checkbox" data-th-field="draft" />
                    <span>复制时去掉草稿注释</span>
                </label>
                <label class="th-copy-check">
                    <input type="checkbox" data-th-field="collapse" />
                    <span>剔除标签后压缩多余空行</span>
                </label>
                <label class="th-copy-check">
                    <input type="checkbox" data-th-field="showRaw" />
                    <span>显示独立的「原文」按钮</span>
                </label>
                <div class="th-copy-actions">
                    <button type="button" class="th-copy-modal-btn" data-th-modal="cancel">取消</button>
                    <button type="button" class="th-copy-modal-btn primary" data-th-modal="save">保存</button>
                </div>
            </div>
        `;
        const tagsInput = modal.querySelector('[data-th-field="tags"]');
        const choices = modal.querySelector('[data-th-choices]');
        const scanStatus = modal.querySelector('[data-th-scan-status]');
        const syncChoices = () => {
            const selected = new Set(normalizeTags(tagsInput.value).map(name => name.toLowerCase()));
            for (const box of choices.querySelectorAll('input')) box.checked = selected.has(box.value.toLowerCase());
        };
        tagsInput.addEventListener('input', syncChoices);
        choices.addEventListener('change', event => {
            const box = event.target;
            if (box.type !== 'checkbox') return;
            const tags = normalizeTags(tagsInput.value).filter(name => name.toLowerCase() !== box.value.toLowerCase());
            if (box.checked) tags.push(box.value);
            tagsInput.value = tags.join(', ');
            syncChoices();
        });
        modal.querySelector('[data-th-scan]').addEventListener('click', () => {
            choices.replaceChildren();
            try {
                const names = scanCurrentChat();
                for (const name of names) {
                    const label = doc.createElement('label');
                    label.className = 'th-copy-check';
                    const box = doc.createElement('input');
                    box.type = 'checkbox';
                    box.value = name;
                    label.append(box, doc.createTextNode(name));
                    choices.appendChild(label);
                }
                syncChoices();
                scanStatus.textContent = names.length ? `发现 ${names.length} 种标签，勾选要过滤的标签后保存。` : '当前聊天没有可过滤的标签。';
            } catch {
                scanStatus.textContent = '无法读取当前聊天，请打开聊天后再试。';
            }
        });
        modal.querySelector('[data-th-update]').addEventListener('click', () => updater.act());
        modal.addEventListener('click', event => {
            if (event.target === modal || event.target.closest('[data-th-modal="cancel"]')) {
                modal.classList.remove('open');
                return;
            }
            if (event.target.closest('[data-th-modal="save"]')) {
                const tagsVal = modal.querySelector('[data-th-field="tags"]').value;
                const collapseVal = modal.querySelector('[data-th-field="collapse"]').checked;
                const showRawVal = modal.querySelector('[data-th-field="showRaw"]').checked;
                saveConfig({
                    stripTags: tagsVal,
                    stripDraftComments: modal.querySelector('[data-th-field="draft"]').checked,
                    collapseBlankLines: collapseVal,
                    showRawButton: showRawVal,
                });
                modal.classList.remove('open');
                hostWindow.toastr?.success?.('复制过滤设置已保存');
            }
        });
        modal.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'Escape') modal.classList.remove('open');
        });
        doc.body.appendChild(modal);
        return modal;
    };

    const renderUpdate = () => {
        const modal = doc.getElementById(MODAL_ID);
        if (!modal) return;
        const { message, label, busy } = updater.state();
        const hasUpdate = label.startsWith('更新到');
        const error = message.includes('失败');
        modal.querySelector('[data-th-status]').textContent = error ? message : '';
        const button = modal.querySelector('[data-th-update]');
        const description = busy ? message : `${label}（${message}）`;
        button.title = description;
        button.setAttribute('aria-label', description);
        modal.querySelector('[data-th-update-icon]').className = hasUpdate
            ? 'fa-solid fa-download'
            : 'fa-solid fa-arrows-rotate';
        button.disabled = busy;
    };

    const openSettings = () => {
        const modal = ensureModal();
        modal.querySelector('[data-th-field="draft"]').checked = config.stripDraftComments;
        modal.querySelector('[data-th-field="tags"]').value = config.stripTags.join(', ');
        modal.querySelector('[data-th-field="collapse"]').checked = config.collapseBlankLines;
        modal.querySelector('[data-th-field="showRaw"]').checked = config.showRawButton;
        modal.querySelector('[data-th-choices]').replaceChildren();
        modal.querySelector('[data-th-scan-status]').textContent = '';
        renderUpdate();
        modal.classList.add('open');
    };

    let longPressTimer = 0;
    let longPressOrigin = null;
    let suppressNextClick = false;

    const clearLongPress = () => {
        if (longPressTimer) {
            hostWindow.clearTimeout(longPressTimer);
            longPressTimer = 0;
        }
        longPressOrigin = null;
    };

    const onChatClick = event => {
        const btn = event.target.closest?.(`.${BAR_CLASS} .th-copy-btn`);
        if (!btn) return;
        if (suppressNextClick) {
            suppressNextClick = false;
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        const action = btn.dataset.thAction;
        if (action === 'settings') {
            openSettings();
            return;
        }
        const mes = btn.closest('.mes');
        if (!mes) return;
        performCopy(mes, btn, action === 'raw' ? 'raw' : 'filtered');
    };

    const onChatContextMenu = event => {
        const btn = event.target.closest?.(`.${BAR_CLASS} .th-copy-btn[data-th-action="filtered"]`);
        if (!btn) return;
        event.preventDefault();
        const mes = btn.closest('.mes');
        if (mes) performCopy(mes, btn, 'raw');
    };

    const onChatPointerDown = event => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const btn = event.target.closest?.(`.${BAR_CLASS} .th-copy-btn[data-th-action="filtered"]`);
        if (!btn) return;
        clearLongPress();
        longPressOrigin = { x: event.clientX, y: event.clientY };
        longPressTimer = hostWindow.setTimeout(() => {
            longPressTimer = 0;
            longPressOrigin = null;
            suppressNextClick = true;
            const mes = btn.closest('.mes');
            if (mes) performCopy(mes, btn, 'raw');
        }, 520);
    };

    const onChatPointerMove = event => {
        if (!longPressOrigin) return;
        if (Math.hypot(event.clientX - longPressOrigin.x, event.clientY - longPressOrigin.y) > 10) {
            clearLongPress();
        }
    };

    const chatRoot = doc.getElementById('chat') || doc.body;
    chatRoot.addEventListener('click', onChatClick);
    chatRoot.addEventListener('contextmenu', onChatContextMenu);
    chatRoot.addEventListener('pointerdown', onChatPointerDown);
    chatRoot.addEventListener('pointermove', onChatPointerMove);
    chatRoot.addEventListener('pointerup', clearLongPress);
    chatRoot.addEventListener('pointercancel', clearLongPress);

    let rafId = 0;
    const scheduleInject = () => {
        if (rafId) return;
        rafId = hostWindow.requestAnimationFrame(() => {
            rafId = 0;
            injectBars();
        });
    };

    const observer = new hostWindow.MutationObserver(scheduleInject);
    observer.observe(chatRoot, { childList: true, subtree: true });

    const destroy = () => {
        clearLongPress();
        if (rafId) hostWindow.cancelAnimationFrame(rafId);
        observer.disconnect();
        chatRoot.removeEventListener('click', onChatClick);
        chatRoot.removeEventListener('contextmenu', onChatContextMenu);
        chatRoot.removeEventListener('pointerdown', onChatPointerDown);
        chatRoot.removeEventListener('pointermove', onChatPointerMove);
        chatRoot.removeEventListener('pointerup', clearLongPress);
        chatRoot.removeEventListener('pointercancel', clearLongPress);
        doc.querySelectorAll(`.${BAR_CLASS}`).forEach(el => el.remove());
        doc.getElementById(STYLE_ID)?.remove();
        doc.getElementById(MODAL_ID)?.remove();
        doc.documentElement.removeAttribute(SHOW_RAW_ATTR);
        window.removeEventListener('pagehide', destroy);
        if (hostWindow[GLOBAL_KEY]?.destroy === destroy) delete hostWindow[GLOBAL_KEY];
    };

    hostWindow[GLOBAL_KEY] = { destroy, stripConfiguredTags, openSettings };
    window.addEventListener('pagehide', destroy, { once: true });

    syncRootFlags();
    injectStyle();
    injectBars();
    return { openSettings, renderUpdate, destroy };
}
