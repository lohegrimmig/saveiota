/**
 * Phone wizard: re-arranges the existing vault UI (same elements, same event handlers) into
 * one short page at a time with a visible progress ("Step 2 of 6"), so almost nothing needs
 * scrolling. Only active in the Android app / on phones; the desktop UI is untouched.
 */
import { t, onLocaleChange } from './i18n.js';

type Api = {
  showStep: (legacyStep: number) => void;
  setLegacyHook: (fn: (legacyStep: number) => void) => void;
};

interface Page {
  id: string;
  /** legacy step number whose refresh side effects run when the page opens */
  legacy: number;
  build: (body: HTMLElement) => void;
  /** returns a i18n key when the user may not continue yet */
  gate?: () => string | null;
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, key?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (key) e.setAttribute('data-i18n', key);
  return e;
};

function move(target: HTMLElement, ...nodes: Array<Element | null | undefined>) {
  for (const n of nodes) if (n) target.appendChild(n);
}

function segmented(items: Array<{ key: string; show: HTMLElement }>, container: HTMLElement) {
  const bar = el('div', 'wiz-seg');
  const buttons: HTMLButtonElement[] = [];
  const select = (i: number) => {
    items.forEach((it, j) => it.show.classList.toggle('hidden', j !== i));
    buttons.forEach((b, j) => b.classList.toggle('active', j === i));
  };
  items.forEach((it, i) => {
    const b = el('button', 'wiz-seg-btn', it.key);
    b.type = 'button';
    b.addEventListener('click', () => select(i));
    buttons.push(b);
    bar.appendChild(b);
  });
  container.prepend(bar);
  select(0);
  return select;
}

export function initWizard(api: Api): void {
  document.body.classList.add('wizard-on');
  const keysReady = () => $('pill-keys').dataset.state === 'ok';
  const vaultSet = () => {
    const v = ($('vault-id') as HTMLInputElement).value.trim();
    return v.startsWith('0x') && v.length > 10;
  };

  const pages: Page[] = [
    {
      id: 'welcome',
      legacy: 1,
      build: (b) => {
        const intro = el('div', 'wiz-card');
        const p1 = el('p', '', 'wiz.welcome.p1');
        const ul = el('ul', 'wiz-list');
        for (const k of ['wiz.welcome.b1', 'wiz.welcome.b2', 'wiz.welcome.b3']) ul.appendChild(el('li', '', k));
        intro.append(p1, ul);
        const lang = document.querySelector('.lang-tabs');
        const banner = document.querySelector('.banner');
        move(b, intro, lang, banner);
      },
    },
    {
      id: 'access',
      legacy: 1,
      gate: () => (keysReady() ? null : 'wiz.gate.keys'),
      build: (b) => {
        const profile = $('panel-key-profile');
        const split = profile.querySelector<HTMLElement>('.profile-split');
        const cols = split ? (Array.from(split.children) as HTMLElement[]).filter((c) => c.querySelector('h4')) : [];
        move(b, profile, $('key-hint'));
        if (cols.length === 2) {
          segmented(
            [
              { key: 'wiz.tab.new', show: cols[0]! },
              { key: 'wiz.tab.open', show: cols[1]! },
            ],
            profile,
          );
        }
      },
    },
    {
      id: 'gas',
      legacy: 2,
      build: (b) => {
        const empty = el('p', 'wiz-empty', 'wiz.gas.empty');
        const box = $('gas-address-box');
        const sync = () => empty.classList.toggle('hidden', !box.classList.contains('hidden'));
        new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ['class'] });
        sync();
        const adv = el('details', 'wiz-adv');
        const sum = el('summary', '', 'wiz.gas.own');
        adv.append(sum, $('gas-key-wrap'));
        move(b, empty, box, $('gas-add-box'), adv, $('gas-status'));
      },
    },
    {
      id: 'network',
      legacy: 2,
      build: (b) => {
        move(
          b,
          $('rpc-url').closest('label'),
          $('network-status'),
          $('package-id').closest('label'),
          $('system-state-id').closest('label'),
        );
      },
    },
    {
      id: 'vault',
      legacy: 3,
      gate: () => (vaultSet() ? null : 'wiz.gate.vault'),
      build: (b) => {
        const create = document.querySelector('.create-vault-card');
        const adv = el('details', 'wiz-adv');
        adv.append(el('summary', '', 'wiz.vault.era'), $('vault-era').closest('label')!);
        move(
          b,
          create,
          $('vault-id').closest('label'),
          document.querySelector('.vault-id-copy-row'),
          adv,
          document.querySelector('[data-i18n-html="warn.saveVaultId.html"]')?.closest('.ui-warn'),
        );
      },
    },
    {
      id: 'actions',
      legacy: 4,
      build: (b) => {
        const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-panel="4"] .action-card'));
        const holder = el('div', 'wiz-actions');
        cards.forEach((c) => holder.appendChild(c));
        move(b, $('warn-profile-locked'), document.querySelector('.vault-dashboard'), $('btn-refresh').parentElement);
        b.appendChild(holder);
        const labels = ['wiz.act.deposit', 'wiz.act.withdraw', 'wiz.act.stake', 'wiz.act.unstake'];
        segmented(
          cards.map((c, i) => ({ key: labels[i] ?? 'wiz.act.deposit', show: c })),
          holder,
        );
      },
    },
  ];

  // ── shell ──
  const root = el('div', 'wiz');
  root.id = 'wizard';
  const head = el('header', 'wiz-head');
  const prog = el('div', 'wiz-prog');
  const progText = el('span', 'wiz-prog-text');
  const logBtn = el('button', 'wiz-log-btn', 'wiz.log');
  logBtn.type = 'button';
  prog.append(progText, logBtn);
  const bar = el('div', 'wiz-bar');
  const barFill = el('div', 'wiz-bar-fill');
  bar.appendChild(barFill);
  const title = el('h1', 'wiz-title');
  const desc = el('p', 'wiz-desc');
  head.append(prog, bar, title, desc);

  const main = el('main', 'wiz-main');
  const pageEls = pages.map((p) => {
    const sec = el('section', 'wiz-page hidden');
    sec.dataset.page = p.id;
    p.build(sec);
    main.appendChild(sec);
    return sec;
  });

  const foot = el('footer', 'wiz-foot');
  const gateMsg = el('p', 'wiz-gate hidden');
  const nav = el('div', 'wiz-nav');
  const back = el('button', 'btn ghost wiz-back', 'wiz.back');
  const next = el('button', 'btn primary wiz-next');
  back.type = next.type = 'button';
  nav.append(back, next);
  foot.append(gateMsg, nav);

  // log sheet + snackbar
  const sheet = el('div', 'wiz-sheet hidden');
  const sheetHead = el('div', 'wiz-sheet-head');
  const sheetTitle = el('strong', '', 'wiz.log');
  const sheetClose = el('button', 'btn secondary small', 'wiz.close');
  sheetClose.type = 'button';
  sheetHead.append(sheetTitle, sheetClose);
  const logWrap = document.querySelector('.log-wrap');
  sheet.appendChild(sheetHead);
  if (logWrap) sheet.appendChild(logWrap);
  const snack = el('div', 'wiz-snack hidden');
  snack.setAttribute('role', 'status');

  root.append(head, main, foot, sheet, snack);
  document.body.appendChild(root);

  let current = 0;
  let fromLegacy = false;
  const total = pages.length;

  const render = () => {
    const p = pages[current]!;
    pageEls.forEach((s, i) => s.classList.toggle('hidden', i !== current));
    progText.textContent = t('wiz.progress', { n: current + 1, total });
    barFill.style.width = `${((current + 1) / total) * 100}%`;
    title.textContent = t(`wiz.${p.id}.title`);
    desc.textContent = t(`wiz.${p.id}.desc`);
    back.classList.toggle('hidden', current === 0);
    next.classList.toggle('hidden', current === total - 1);
    next.textContent = t(current === 0 ? 'wiz.start' : 'wiz.next');
    refreshGate();
    main.scrollTop = 0;
  };

  const refreshGate = () => {
    const key = pages[current]!.gate?.() ?? null;
    (next as HTMLButtonElement).disabled = key !== null;
    gateMsg.classList.toggle('hidden', key === null);
    if (key) gateMsg.textContent = t(key);
  };

  const go = (i: number) => {
    current = Math.max(0, Math.min(total - 1, i));
    fromLegacy = true;
    api.showStep(pages[current]!.legacy);
    fromLegacy = false;
    render();
  };

  next.addEventListener('click', () => go(current + 1));
  back.addEventListener('click', () => go(current - 1));
  logBtn.addEventListener('click', () => sheet.classList.remove('hidden'));
  sheetClose.addEventListener('click', () => sheet.classList.add('hidden'));
  snack.addEventListener('click', () => snack.classList.add('hidden'));

  // programmatic jumps of the old stepper (e.g. after creating a vault) map to wizard pages
  api.setLegacyHook((legacy) => {
    if (fromLegacy) return;
    const idx = pages.findIndex((p) => p.legacy === legacy);
    if (idx >= 0 && idx !== current) {
      current = legacy === 4 ? total - 1 : idx;
      render();
    }
  });

  // show last log line briefly
  const logPre = $('log');
  let snackTimer: ReturnType<typeof setTimeout> | undefined;
  new MutationObserver(() => {
    const line = (logPre.textContent ?? '').split('\n')[0] ?? '';
    if (!line.trim()) return;
    snack.textContent = line;
    snack.classList.remove('hidden');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => snack.classList.add('hidden'), 7000);
  }).observe(logPre, { childList: true, characterData: true, subtree: true });

  setInterval(refreshGate, 600);
  onLocaleChange(render);
  go(0);
}
