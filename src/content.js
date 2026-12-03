(() => {
  const { PLAN_ALL, UNLOCK, projectsForBase, command } = globalThis.AtlantisProjects;
  const PANEL_ID = 'plato-panel';
  const POST_TIMEOUT_MS = 10000;

  const configs = new Map();
  let settings = null;
  let generation = 0;

  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    node.append(...children);
    return node;
  }

  function prContext() {
    const m = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/.exec(location.pathname);
    return m ? { owner: m[1], repo: m[2], number: m[3] } : null;
  }

  function allowed({ owner, repo }) {
    const full = `${owner}/${repo}`.toLowerCase();
    return settings.owners.some((entry) => {
      const e = entry.toLowerCase();
      return e === owner.toLowerCase() || e === full;
    });
  }

  function baseBranch({ owner, repo }) {
    for (const script of document.querySelectorAll('script[data-target="react-app.embeddedData"]')) {
      const m = /"baseBranch":("(?:[^"\\]|\\.)*")/.exec(script.textContent);
      if (m) return JSON.parse(m[1]);
    }
    const prefix = `/${owner}/${repo}/tree/`.toLowerCase();
    for (const link of document.querySelectorAll('a[class*="BranchName"], .base-ref a')) {
      const href = link.getAttribute('href') || '';
      if (href.toLowerCase().startsWith(prefix)) return decodeURIComponent(href.slice(prefix.length));
    }
    return null;
  }

  function loadConfig({ owner, repo }, base) {
    const key = `${owner}/${repo}@${base}`;
    if (!configs.has(key)) {
      const ref = base.split('/').map(encodeURIComponent).join('/');
      const request = fetch(`/${owner}/${repo}/raw/${ref}/atlantis.yaml`, { credentials: 'same-origin' })
        .then((res) => {
          if (res.status === 404) return null;
          if (!res.ok) throw new Error(`atlantis.yaml: HTTP ${res.status}`);
          return res.text().then((text) => globalThis.jsyaml.load(text));
        })
        .catch((err) => {
          configs.delete(key);
          throw err;
        });
      configs.set(key, request);
    }
    return configs.get(key);
  }

  function commentField() {
    return document.querySelector('#new_comment_field, textarea[name="comment[body]"]');
  }

  async function postComment(text) {
    const field = commentField();
    if (!field) throw new Error('No comment box on this page.');
    if (field.value.trim()) throw new Error('The comment box has a draft. Post or clear it first.');
    if (!field.form) throw new Error('Could not find the comment form.');

    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    // No submitter, so the form's "Close with comment" button can never be the one sent.
    field.form.requestSubmit();

    const deadline = Date.now() + POST_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (!field.isConnected || field.value === '') return;
    }
    throw new Error('GitHub did not confirm the comment. The command is in the comment box.');
  }

  function confirmCommand({ title, body, cmd, confirmLabel, prod }) {
    return new Promise((resolve) => {
      const cancel = el('button', { type: 'button', className: 'atl-btn', textContent: 'Cancel' });
      const ok = el('button', {
        type: 'button',
        className: `atl-btn ${prod ? 'atl-btn-danger' : 'atl-btn-primary'}`,
        textContent: confirmLabel,
      });
      const dialog = el('dialog', { className: `atl-dialog${prod ? ' atl-dialog-prod' : ''}` }, [
        el('h3', { textContent: title }),
        el('p', { textContent: body }),
        el('code', { textContent: cmd }),
        el('div', { className: 'atl-dialog-actions' }, [cancel, ok]),
      ]);
      const close = (value) => {
        dialog.close();
        dialog.remove();
        resolve(value);
      };
      cancel.addEventListener('click', () => close(false));
      ok.addEventListener('click', () => close(true));
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        close(false);
      });
      document.body.append(dialog);
      dialog.showModal();
      cancel.focus();
    });
  }

  function buildPanel(ctx, base, projects) {
    const status = el('div', { className: 'atl-status' });
    const buttons = [];
    const canComment = Boolean(commentField());

    const run = async (cmd, confirmation) => {
      if (confirmation && !(await confirmCommand({ ...confirmation, cmd }))) return;
      buttons.forEach((b) => (b.disabled = true));
      status.className = 'atl-status';
      status.textContent = `Posting ${cmd} ...`;
      try {
        await postComment(cmd);
        status.textContent = `Posted: ${cmd}`;
      } catch (err) {
        status.className = 'atl-status atl-status-error';
        status.textContent = err.message;
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    };

    const button = (label, className, onClick) => {
      const b = el('button', { type: 'button', className: `atl-btn ${className}`, textContent: label });
      b.disabled = !canComment;
      b.addEventListener('click', onClick);
      buttons.push(b);
      return b;
    };

    const where = `${ctx.owner}/${ctx.repo} #${ctx.number}`;
    const rows = projects.map((project) => {
      const applyCmd = command('apply', project);
      const badges = [];
      if (project.prod) badges.push(el('span', { className: 'atl-badge atl-badge-prod', textContent: 'PROD' }));
      if (!project.autoplan) badges.push(el('span', { className: 'atl-badge', textContent: 'manual plan' }));
      return el('div', { className: `atl-row${project.prod ? ' atl-row-prod' : ''}` }, [
        el('span', { className: 'atl-name', textContent: project.label }),
        ...badges,
        el('span', { className: 'atl-spacer' }),
        button('Plan', '', () => run(command('plan', project))),
        button('Apply', project.prod ? 'atl-btn-danger' : '', () =>
          run(applyCmd, {
            title: project.prod ? `Apply to PRODUCTION: ${project.label}` : `Apply ${project.label}?`,
            body: project.prod
              ? `This changes production infrastructure from ${where}.`
              : `This applies the planned changes from ${where}.`,
            confirmLabel: project.prod ? `Apply to ${project.label}` : 'Apply',
            prod: project.prod,
          })
        ),
      ]);
    });

    const footer = el('div', { className: 'atl-row atl-footer' }, [
      button('Plan all', '', () => run(PLAN_ALL)),
      button('Unlock', '', () =>
        run(UNLOCK, {
          title: 'Unlock this pull request?',
          body: `This discards every plan and lock held by ${where}.`,
          confirmLabel: 'Unlock',
          prod: false,
        })
      ),
      el('span', { className: 'atl-spacer' }),
      status,
    ]);
    if (!canComment) status.textContent = 'Commenting is not available on this pull request.';

    return el('div', { id: PANEL_ID, className: 'atl-panel' }, [
      el('div', { className: 'atl-header' }, [
        el('strong', { textContent: 'Atlantis' }),
        el('span', { className: 'atl-base', textContent: `base: ${base}` }),
      ]),
      ...rows,
      footer,
    ]);
  }

  function mount(panel) {
    const actions = document.querySelector('.discussion-timeline-actions');
    if (!actions) return false;
    const box = actions.querySelector('#issue-comment-box');
    if (box) box.before(panel);
    else actions.append(panel);
    return true;
  }

  async function sync() {
    const ctx = prContext();
    const existing = document.getElementById(PANEL_ID);
    if (!ctx || !allowed(ctx) || !document.querySelector('.discussion-timeline-actions')) {
      existing?.remove();
      return;
    }
    const base = baseBranch(ctx);
    if (!base) return;
    const key = `${ctx.owner}/${ctx.repo}#${ctx.number}@${base}:${Boolean(commentField())}`;
    if (existing?.dataset.key === key) return;
    existing?.remove();

    const gen = ++generation;
    let panel;
    try {
      const projects = projectsForBase(await loadConfig(ctx, base), base, settings.prodPattern);
      if (!projects.length) return;
      panel = buildPanel(ctx, base, projects);
    } catch (err) {
      panel = el('div', { id: PANEL_ID, className: 'atl-panel atl-status-error', textContent: `Atlantis: ${err.message}` });
    }
    if (gen !== generation || document.getElementById(PANEL_ID)) return;
    panel.dataset.key = key;
    mount(panel);
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      sync();
    }, 250);
  }

  globalThis.AtlantisSettings.load().then((loaded) => {
    settings = loaded;
    // GitHub swaps page content without a reload, so the panel is re-derived on any DOM change.
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    chrome.storage.onChanged.addListener(() =>
      globalThis.AtlantisSettings.load().then((next) => {
        settings = next;
        document.getElementById(PANEL_ID)?.remove();
        schedule();
      })
    );
    sync();
  });
})();
