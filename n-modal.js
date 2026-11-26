/* Modal (v4 – native <dialog> + CSS @starting-style) */
(function () {
  const mods = ["n-modal--full", "n-modal--rounded", "n-modal--shadow", "n-modal--blur"];
  const supportsClosedBy =
    typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;

  const cleanupModal = (e) => {
    const modal = e.target;
    modal.removeEventListener("close", cleanupModal);
    if (modal._restore) {
      modal._restore();
      delete modal._restore;
    } else if (!modal._existing) {
      modal.remove();
    }
  };

  const reducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const parseKeyframes = (anim) => {
    if (!anim) return null;
    if (Array.isArray(anim)) return anim;
    if (typeof anim !== "string") return null;
    const trimmed = anim.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
    const frames = [];
    for (const m of trimmed.matchAll(/(from|to|\d+(?:\.\d+)?%)\s*\{([^}]*)\}/gi)) {
      const frame = {};
      const sel = m[1].toLowerCase();
      if (sel === "from") frame.offset = 0;
      else if (sel === "to") frame.offset = 1;
      else frame.offset = parseFloat(sel) / 100;
      for (const decl of m[2].split(";")) {
        const idx = decl.indexOf(":");
        if (idx === -1) continue;
        const prop = decl.slice(0, idx).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        const val = decl.slice(idx + 1).trim();
        if (prop && val) frame[prop] = val;
      }
      frames.push(frame);
    }
    return frames.length ? frames : null;
  };

  function closeModal(modal) {
    if (!modal || !modal.open) return;
    if (modal._anim && typeof modal.animate === "function" && !reducedMotion()) {
      const kf = modal._anim;
      delete modal._anim;
      const a = modal.animate(kf, { duration: 200, easing: "ease-in-out", direction: "reverse", fill: "forwards" });
      a.onfinish = () => { if (modal.open) modal.close(); };
      return;
    }
    modal.close();
  }

  function openModal(options) {
    if (typeof options === "string" || (options && options.tagName)) {
      options = { content: options };
    }
    const { content, trigger } = options;
    if (!content) return;
    if (content.parentNode && (content.parentNode.tagName === "DIALOG" || content.parentNode.classList?.contains("n-modal__content"))) {
      return;
    }

    const closeLabel = options.closeLabel || trigger?.dataset.closeLabel || "Close";
    const closeSymbol = options.closeSymbol || trigger?.dataset.closeSymbol || "╳";
    let dialog;

    if (typeof content === "object" && content.tagName === "DIALOG") {
      if (!content.parentNode) document.body.appendChild(content);
      dialog = content;
      if (dialog.open) return dialog;
      dialog._existing = true;
      const btn = dialog.querySelector(".n-modal__close");
      if (btn) {
        btn.dataset.closeSymbol ||= closeSymbol;
        btn.setAttribute("aria-label", btn.getAttribute("aria-label") || closeLabel);
      }
    } else {
      dialog = document.createElement("dialog");
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "n-modal__close";
      closeBtn.setAttribute("aria-label", closeLabel);
      closeBtn.dataset.closeSymbol = closeSymbol;
      const box = document.createElement("div");
      box.className = "n-modal__content";
      dialog.append(closeBtn, box);

      if (typeof content === "string") {
        box.innerHTML = content;
        document.body.appendChild(dialog);
      } else if (content.parentElement) {
        const placeholder = document.createComment("n-modal");
        content.replaceWith(placeholder);
        if (content.classList.contains("n-modal__content")) {
          box.replaceWith(content);
        } else {
          box.appendChild(content);
          dialog.dataset.existingAttachedContent = true;
        }
        dialog._restore = () => {
          placeholder.replaceWith(content);
          dialog.remove();
        };
        document.body.appendChild(dialog);
      } else {
        box.appendChild(content);
        document.body.appendChild(dialog);
        dialog._restore = () => {
          content.remove();
          dialog.remove();
        };
      }
    }

    dialog.setAttribute("closedby", "any");
    dialog.classList.add("n-modal");
    for (const cls of mods) {
      const key = cls.slice(9);
      if (options[key] || trigger?.classList.contains(cls)) dialog.classList.add(cls);
    }

    dialog.onclick = (e) => {
      if (e.target.closest(".n-modal__close")) return closeModal(dialog);
      if (!supportsClosedBy && e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
          closeModal(dialog);
        }
      }
    };

    const anim = parseKeyframes(options.anim || trigger?.dataset.anim);
    if (anim) {
      dialog.dataset.customAnim = "true";
      dialog._anim = anim;
    }

    dialog.addEventListener("close", cleanupModal);
    dialog.showModal();
    if (anim && typeof dialog.animate === "function" && !reducedMotion()) {
      dialog.animate(anim, { duration: 200, easing: "ease-in-out" });
    }
    return dialog;
  }

  function modalWindowLink(e) {
    const trigger = e.target.closest(".n-modal-link");
    if (!trigger) return;
    e.preventDefault();
    const open = (content) => openModal({ content, trigger });
    if (trigger.dataset.for) {
      const target = document.getElementById(trigger.dataset.for);
      if (target) open(target);
      return;
    }
    const link = trigger.dataset.href || trigger.href;
    if (!link) return;
    const [url, hash] = link.split("#");
    fetch(url)
      .then((r) => r.text())
      .then((html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const sel = hash ? "#" + hash.split("?")[0] : null;
        const container = sel && doc.querySelector(sel);
        open(container ? container.innerHTML : doc.body.innerHTML);
      })
      .catch((err) => open(`<p>${err.message || err}</p>`));
  }

  const init = (host = document) => {
    host.querySelectorAll(".n-modal-link:not([data-ready])").forEach((el) => {
      if (el.href !== location.href.split("#")[0] + "#") {
        el.addEventListener("click", modalWindowLink);
      }
      if (el.href && !el.getAttribute("rel")) el.setAttribute("rel", "prefetch");
      el.dataset.ready = true;
    });
  };

  if (location.hash) {
    try {
      const hashModal = document.querySelector(`.n-modal${location.hash}.n-modal--uri`);
      if (hashModal) openModal(hashModal);
    } catch {}
  }

  const modal = openModal;
  modal.close = closeModal;
  modal.init = init;
  if (typeof nui !== "undefined" && typeof nui.registerComponent === "function") {
    nui.registerComponent("n-modal", init, { name: "modal", code: modal });
  } else {
    init();
    window.nui = window.nui || {};
    window.nui.modal = modal;
  }
})();
