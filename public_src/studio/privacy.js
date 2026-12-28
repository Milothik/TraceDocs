import { el, block, button, icon, modal } from './ui.js';
import { tr } from './locale.js';

export function privacy(agent, view, changed, clear) {
  const session = block('privacy-agent');
  const message = el('p', { role: 'alert', class: 'editor-error' });
  const toggle = el('input', { type: 'checkbox', checked: agent.enabled });
  if (view) {
    if (agent.available) {
      toggle.addEventListener('change', async () => {
        message.textContent = '';
        if (!toggle.checked) {
          agent.disable();
          changed();
        } else {
          toggle.disabled = true;
          try {
            await agent.enable(view.report);
            changed();
          } catch {
            toggle.checked = false;
            message.textContent = tr('agentError');
          } finally { toggle.disabled = false; }
        }
      });
      session.append(el('label', { class: 'switch' }, toggle, tr('allowAgent')), message);
    } else session.append(el('p', {}, tr('noAgent')));
  }
  const wipe = view && button(tr('clear'), () => {
    if (window.confirm(tr('clearConfirm'))) {
      dialog.close();
      clear();
    }
  }, { symbol: 'clear', css: 'danger' });
  const dialog = modal(tr('localInfo'), block('modal-content',
    el('p', {}, tr('privacy')), el('p', {}, tr('privacyDetails')),
    el('h3', {}, 'WebMCP'), el('p', {}, tr('agentDetails')), session,
    el('h3', {}, 'Jev'), el('p', {}, tr('classicHint')),
    el('a', { href: '../index.html', target: '_blank', rel: 'noopener noreferrer' }, tr('classic'), icon('external', 16)),
    block('modal-actions', wipe, button(tr('close'), () => dialog.close(), { css: 'primary' }))),
  tr('close'));
}
