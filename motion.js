const COMPONENTS = new Set(["password-strength", "checkbox-list"]);
const sourceRequests = new Map();
const VERSION = "20261217-motion";
const icons = {
  codex: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 6 6 6-6 6M13 18h6"/></svg>',
  code: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/></svg>',
};
const componentURL = item => new URL(`./motion/${item.component}.html?v=${VERSION}`, import.meta.url).href;

function sourceFor(item) {
  if (!sourceRequests.has(item.component)) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const request = fetch(componentURL(item), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Source unavailable");
        const code = await response.text();
        if (!code.includes(`<!-- Inspo Motion: ${item.component} -->`)) throw new Error("Invalid component");
        // Pages may inject a beacon into served HTML. Keep the standalone source local.
        return code.replace(/<!-- Cloudflare Pages Analytics -->[\s\S]*?<!-- Cloudflare Pages Analytics -->/g, "");
      })
      .catch(error => { sourceRequests.delete(item.component); throw error; })
      .finally(() => clearTimeout(timeout));
    sourceRequests.set(item.component, request);
  }
  return sourceRequests.get(item.component);
}

function localizedSource(code, english) {
  return english ? code.replace('<html lang="zh-CN">', '<html lang="en">') : code;
}

function codexPrompt(title, code, english) {
  const prompt = english
    ? `Add the “${title}” interaction to my project using this standalone example. Follow the existing framework, design tokens and layout. Keep keyboard access, responsive sizing, reduced motion and light and dark themes. Keep the automatic demo separate from production behavior. Run the project's checks.`
    : `请参考下面的独立示例，将“${title}”交互接入我的项目。沿用现有框架、设计变量和布局，保留键盘操作、响应式布局、减少动态效果和明暗主题。将自动演示与正式功能分开，完成后运行项目检查。`;
  return prompt + "\n\n" + code;
}

export function mountMotionGallery(container) {
  const cards = new Map();
  const events = new AbortController();
  let settings;
  let fallbackDialog;
  const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target.dataset.motionId);
      if (card?.preview !== entry.target) continue;
      card.visible = entry.isIntersecting;
      syncFrame(card);
    }
  }) : null;

  function syncFrame(card) {
    // An embedded viewport can be scaled independently of its host in a WebView.
    card.frame.contentWindow?.postMessage({
      type: "inspo-motion",
      language: settings.english ? "en" : "zh-CN",
      active: card.visible && !document.hidden,
      width: card.frame.clientWidth,
      height: card.frame.clientHeight,
    }, "*");
  }

  function localize(card) {
    const { translate: t, english, badge, detail } = settings;
    const { node, item, frame } = card;
    node.querySelector(".motion-card-heading").hidden = detail;
    node.querySelector(".motion-card-heading h2").textContent = t(item.title);
    node.querySelector(".motion-description").hidden = detail;
    node.querySelector(".motion-description").textContent = t(item.description);
    node.querySelector(".motion-source-panel").hidden = !detail;
    node.querySelector(".motion-source-panel h2").textContent = t("源代码");
    const code = node.querySelector("code");
    if (detail && card.source && card.codeEnglish !== english) {
      code.textContent = localizedSource(card.source, english);
      card.codeEnglish = english;
    }
    frame.title = t(item.title) + " · " + t("交互预览");
    node.querySelector(".motion-badge").innerHTML = badge(item);
    node.querySelector('[data-action="codex"]').title = t("复制 Codex 提示词");
    node.querySelector('[data-action="code"]').title = t("复制完整 HTML 代码");
    node.querySelector('[data-action="code"] span').textContent = t("复制代码");
    card.retry.textContent = t("组件暂未加载，点击重试");
    syncFrame(card);
  }

  async function loadPreview(card) {
    card.retry.hidden = true;
    card.preview.setAttribute("aria-busy", "true");
    try {
      const code = await sourceFor(card.item);
      if (cards.get(card.item.id) !== card) return;
      card.source = code;
      card.frame.srcdoc = localizedSource(code, settings.english);
      card.preview.append(card.frame);
      card.node.querySelectorAll("[data-action]").forEach(button => button.disabled = false);
      localize(card);
    } catch {
      card.retry.hidden = false;
    } finally {
      card.preview.removeAttribute("aria-busy");
    }
  }

  function showFallback(text, title, trigger) {
    fallbackDialog?.remove();
    const dialog = document.createElement("dialog");
    dialog.className = "motion-copy-dialog";
    dialog.setAttribute("aria-label", title);
    const heading = document.createElement("h2");
    heading.textContent = settings.translate("复制内容");
    const hint = document.createElement("p");
    hint.textContent = settings.translate("浏览器未允许自动复制，可在下方全选复制。");
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.setAttribute("aria-label", title);
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = settings.translate("关闭");
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); });
    dialog.append(heading, hint, area, close);
    document.body.append(dialog);
    fallbackDialog = dialog;
    dialog.showModal();
    area.focus();
    area.select();
  }
  async function copy(card, action, button) {
    const { english, translate: t } = settings;
    const source = localizedSource(card.source, english);
    const title = t(card.item.title);
    const text = action === "code" ? source : codexPrompt(title, source, english);
    // Copy only the pristine file, never values entered into the preview.
    try {
      await navigator.clipboard.writeText(text);
      if (!card.node.isConnected) return;
      card.status.textContent = t(action === "code" ? "代码已复制" : "提示词已复制，粘贴到 Codex 即可");
      clearTimeout(card.timer);
      card.timer = setTimeout(() => card.status.textContent = "", 2200);
    } catch {
      if (card.node.isConnected) showFallback(text, title, button);
    }
  }

  function addCard(item, index) {
    const node = document.createElement("article");
    node.className = "work-card motion-card";
    node.innerHTML = `
      <div class="motion-preview">
        <span class="motion-badge"></span>
        <button type="button" class="motion-retry" hidden></button>
      </div>
      <div class="motion-card-body">
        <a class="motion-card-heading" data-motion-route href="?tab=motion&amp;component=${item.component}">
          <h2></h2><span aria-hidden="true">→</span>
        </a>
        <p class="motion-description"></p>
        <div class="motion-source-panel" hidden>
          <div><h2></h2><span>HTML</span></div>
          <pre tabindex="0"><code></code></pre>
        </div>
        <div class="motion-actions">
          <button disabled type="button" data-action="codex">${icons.codex}<span>Codex</span></button>
          <button disabled type="button" data-action="code">${icons.code}<span></span></button>
          <p class="motion-status" role="status"></p>
        </div>
      </div>`;
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    const card = {
      node, frame, item, visible: !observer,
      preview: node.querySelector(".motion-preview"),
      retry: node.querySelector(".motion-retry"),
      status: node.querySelector(".motion-status"),
    };
    card.preview.dataset.motionId = item.id;
    frame.addEventListener("load", () => syncFrame(card));
    card.retry.addEventListener("click", () => loadPreview(card));
    node.addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (button) copy(card, button.dataset.action, button);
    });
    cards.set(item.id, card);
    container.insertBefore(node, container.children[index] || null);
    observer?.observe(card.preview);
    loadPreview(card);
    return card;
  }

  function removeCard(card) {
    clearTimeout(card.timer);
    observer?.unobserve(card.preview);
    card.node.remove();
    cards.delete(card.item.id);
  }

  window.addEventListener("message", event => {
    if (event.data?.type !== "inspo-motion-theme" || typeof event.data.dark !== "boolean") return;
    for (const card of cards.values()) {
      if (event.source && event.source === card.frame.contentWindow) {
        card.preview.classList.toggle("is-dark", event.data.dark);
      }
    }
  }, { signal: events.signal });
  document.addEventListener("visibilitychange", () => cards.forEach(syncFrame), { signal: events.signal });

  return {
    update(next) {
      settings = next;
      container.className = "gallery is-motion";
      container.classList.toggle("motion-detail", next.detail);
      container.classList.toggle("motion-single", !next.detail && next.viewMode === "single");
      const items = next.items.filter(item => COMPONENTS.has(item.component));
      const active = new Set(items.map(item => item.id));
      for (const [id, card] of cards) {
        if (!active.has(id)) removeCard(card);
      }
      items.forEach((item, index) => {
        const card = cards.get(item.id) || addCard(item, index);
        card.item = item;
        card.node.style.order = index;
        localize(card);
      });
    },
    destroy() {
      events.abort();
      observer?.disconnect();
      fallbackDialog?.remove();
      cards.forEach(removeCard);
      container.removeAttribute("aria-busy");
    },
  };
}
