(() => {
  "use strict";

  const VERSION = "9";
  const INSTALL_KEY = "__codexRtlInstalledV9";
  const STYLE_MARKER = "data-codex-rtl-style-v9";
  const MESSAGE_ROOT_SELECTOR = "[data-content-search-unit-key]";
  const WRITING_BLOCK_SELECTOR =
    "[data-markdown-copy-content], [data-testid='chatgpt-writing-block'], [data-testid='codex-writing-block']";
  const WRITING_BODY_SELECTOR = "[data-markdown-copy-content]";
  const APPROVAL_SURFACE_SELECTOR = "[data-codex-approval-surface]";
  const QUEUED_MESSAGE_ANCHOR_SELECTOR =
    "button[data-markdown-copy='exclude'], button[aria-label='Delete queued message'], button[aria-label='Queued message actions']";
  const COMPOSER_SELECTOR =
    "[data-codex-composer='true'], [data-codex-composer='true'] .ProseMirror, [data-thread-find-composer='true'] .ProseMirror";
  const TEXT_BLOCK_SELECTOR =
    "p, li, blockquote, h1, h2, h3, h4, h5, h6, td, th, [class~='whitespace-pre-wrap']";
  const CODE_SELECTOR =
    "pre, code, kbd, samp, [class*='monaco-editor'], [class*='terminal'], [data-testid*='terminal'], [class*='font-mono'], [data-language]";
  const CONTROL_SELECTOR = "button, input, textarea, select, [role='button']";

  const STYLE = `
    [data-codex-composer="true"],
    [data-codex-composer="true"] .ProseMirror,
    [data-thread-find-composer="true"] .ProseMirror {
      direction: rtl !important;
      text-align: right !important;
      unicode-bidi: plaintext !important;
    }

    [data-markdown-copy-content],
    [data-markdown-copy-content] .ProseMirror,
    [data-markdown-copy-content] [contenteditable="true"],
    [data-codex-rtl-writing-text="true"] {
      direction: rtl !important;
      text-align: right !important;
      unicode-bidi: plaintext !important;
    }

    [data-codex-rtl-pending-text="true"],
    [data-codex-rtl-pending-text="true"] :not(pre):not(code):not(kbd):not(samp) {
      direction: rtl !important;
      text-align: right !important;
      unicode-bidi: plaintext !important;
    }

    [data-codex-rtl-text="true"] {
      text-align: start !important;
      unicode-bidi: plaintext !important;
    }

    [data-codex-rtl-content="true"] pre,
    [data-codex-rtl-content="true"] code,
    [data-codex-rtl-content="true"] kbd,
    [data-codex-rtl-content="true"] samp,
    [data-codex-rtl-content="true"] [class*="monaco-editor"],
    [data-codex-rtl-content="true"] [class*="terminal"],
    [data-codex-rtl-content="true"] [data-testid*="terminal"],
    [data-codex-rtl-content="true"] [class*="font-mono"],
    [data-codex-rtl-content="true"] [data-language] {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
    }
  `;

  if (globalThis[INSTALL_KEY]) {
    globalThis[INSTALL_KEY].apply();
    return;
  }

  const roots = new Set();
  const observers = new Map();
  const frames = new Set();
  const patchedWindows = new WeakSet();
  let scheduled = false;

  function firstStrongDirection(text) {
    for (const character of text || "") {
      if (/[֐-׿؀-ۿ]/u.test(character)) return "rtl";
      if (/[A-Za-z]/u.test(character)) return "ltr";
    }
    return null;
  }

  function queryAll(root, selector) {
    const matches = [];
    if (root.nodeType === 1 && root.matches?.(selector)) matches.push(root);
    root.querySelectorAll?.(selector).forEach((element) => matches.push(element));
    return matches;
  }

  function isInsideBoundary(element, ancestor, boundary) {
    return Boolean(ancestor && (ancestor === boundary || boundary.contains(ancestor)));
  }

  function closestInside(element, selector, boundary) {
    const ancestor = element.closest?.(selector);
    return isInsideBoundary(element, ancestor, boundary) ? ancestor : null;
  }

  function injectStyle(root) {
    const documentRoot = root.nodeType === 9 ? root : root.ownerDocument;
    if (!documentRoot) return;

    let style = root.querySelector?.(`style[${STYLE_MARKER}]`);
    if (!style) {
      style = documentRoot.createElement("style");
      style.setAttribute(STYLE_MARKER, VERSION);

      if (root.nodeType === 9) {
        const destination = root.head || root.documentElement;
        if (!destination) return;
        destination.appendChild(style);
      } else {
        root.appendChild(style);
      }
    }

    if (style.textContent !== STYLE) style.textContent = STYLE;
  }

  function markAutomaticText(element) {
    const direction = firstStrongDirection(element.textContent);
    if (!direction) return;
    element.dir = direction;
    element.dataset.codexRtlText = "true";
  }

  function collectTextContainers(contentRoot, forceRtl) {
    const containers = new Set();
    if (contentRoot.matches?.(TEXT_BLOCK_SELECTOR)) containers.add(contentRoot);

    contentRoot.querySelectorAll?.(TEXT_BLOCK_SELECTOR).forEach((element) => {
      if (!closestInside(element, CODE_SELECTOR, contentRoot) &&
          !closestInside(element, CONTROL_SELECTOR, contentRoot)) {
        containers.add(element);
      }
    });

    const documentRoot = contentRoot.ownerDocument;
    const nodeFilter = documentRoot?.defaultView?.NodeFilter || globalThis.NodeFilter;
    if (!documentRoot || !nodeFilter) return containers;

    const walker = documentRoot.createTreeWalker(contentRoot, nodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode) {
      const parent = textNode.parentElement;
      if (parent && firstStrongDirection(textNode.textContent) &&
          !closestInside(parent, CODE_SELECTOR, contentRoot) &&
          !closestInside(parent, CONTROL_SELECTOR, contentRoot)) {
        const block = parent.closest?.(TEXT_BLOCK_SELECTOR);
        containers.add(block && contentRoot.contains(block) ? block : parent);
      }
      textNode = walker.nextNode();
    }

    if (forceRtl) containers.add(contentRoot);
    return containers;
  }

  function applyMessageDirection(contentRoot) {
    contentRoot.dataset.codexRtlContent = "true";
    collectTextContainers(contentRoot, false).forEach(markAutomaticText);
    contentRoot.querySelectorAll?.(CODE_SELECTOR).forEach((element) => {
      element.dir = "ltr";
    });
  }

  function applyWritingDirection(writingRoot) {
    const bodies = writingRoot.matches?.(WRITING_BODY_SELECTOR)
      ? [writingRoot]
      : Array.from(writingRoot.querySelectorAll?.(WRITING_BODY_SELECTOR) || []);

    for (const body of bodies) {
      body.dataset.codexRtlContent = "true";
      body.dataset.codexRtlWritingText = "true";
      body.dir = "rtl";

      collectTextContainers(body, true).forEach((element) => {
        element.dir = "rtl";
        element.dataset.codexRtlWritingText = "true";
        delete element.dataset.codexRtlText;
      });

      body.querySelectorAll?.(CODE_SELECTOR).forEach((element) => {
        element.dir = "ltr";
        delete element.dataset.codexRtlWritingText;
      });
    }
  }

  function applyApprovalDirection(surface) {
    surface.dataset.codexRtlContent = "true";
    collectTextContainers(surface, false).forEach(markAutomaticText);
    surface.querySelectorAll?.(CODE_SELECTOR).forEach((element) => {
      element.dir = "ltr";
    });
  }

  function findQueuedMessageRows(root) {
    const rows = new Set();

    queryAll(root, QUEUED_MESSAGE_ANCHOR_SELECTOR).forEach((anchor) => {
      let candidate = anchor.parentElement;
      for (let depth = 0; candidate && depth < 8; depth += 1) {
        const messageText = candidate.querySelector?.("[class~='line-clamp-1']");
        const sendNowButton = candidate.querySelector?.("button[data-markdown-copy='exclude']");
        if (messageText && sendNowButton && candidate.querySelectorAll("button").length >= 2) {
          rows.add(candidate);
          break;
        }
        candidate = candidate.parentElement;
      }
    });

    return rows;
  }

  function applyQueuedMessageDirection(root) {
    findQueuedMessageRows(root).forEach((row) => {
      const messageText = row.querySelector("[class~='line-clamp-1']");
      if (!messageText) return;

      messageText.dir = "rtl";
      messageText.dataset.codexRtlPendingText = "true";
      collectTextContainers(messageText, true).forEach((element) => {
        element.dir = "rtl";
        element.dataset.codexRtlPendingText = "true";
      });
      messageText.querySelectorAll?.(CODE_SELECTOR).forEach((element) => {
        element.dir = "ltr";
        delete element.dataset.codexRtlPendingText;
      });
    });
  }

  function patchAttachShadow(windowRoot) {
    if (!windowRoot?.Element || patchedWindows.has(windowRoot)) return;
    patchedWindows.add(windowRoot);

    const prototype = windowRoot.Element.prototype;
    const original = prototype.attachShadow;
    if (typeof original !== "function") return;

    prototype.attachShadow = function patchedAttachShadow(options) {
      const shadowRoot = original.call(this, options);
      registerRoot(shadowRoot);
      scheduleApply();
      return shadowRoot;
    };
  }

  function registerFrame(frame) {
    if (!frames.has(frame)) {
      frames.add(frame);
      frame.addEventListener?.("load", () => {
        try {
          if (frame.contentDocument) registerRoot(frame.contentDocument);
        } catch {
          // Cross-origin frames are injected separately through their own target.
        }
        scheduleApply();
      });
    }

    try {
      if (frame.contentDocument) registerRoot(frame.contentDocument);
    } catch {
      // Cross-origin frames are injected separately through their own target.
    }
  }

  function discoverIsolatedRoots(root) {
    queryAll(root, "*").forEach((element) => {
      if (element.shadowRoot) registerRoot(element.shadowRoot);
      if (element.tagName === "IFRAME" || element.tagName === "WEBVIEW") {
        registerFrame(element);
      }
    });
  }

  function registerRoot(root) {
    if (!root?.querySelectorAll || roots.has(root)) return;
    roots.add(root);
    injectStyle(root);

    const windowRoot = root.nodeType === 9
      ? root.defaultView
      : root.ownerDocument?.defaultView;
    patchAttachShadow(windowRoot);

    const observeTarget = root.nodeType === 9 ? root.documentElement : root;
    const MutationObserverRoot = windowRoot?.MutationObserver || globalThis.MutationObserver;
    if (observeTarget && MutationObserverRoot) {
      const observer = new MutationObserverRoot(scheduleApply);
      observer.observe(observeTarget, {
        childList: true,
        subtree: true,
        characterData: true
      });
      observers.set(root, observer);
    }

    discoverIsolatedRoots(root);
  }

  function applyRoot(root) {
    injectStyle(root);
    discoverIsolatedRoots(root);

    queryAll(root, COMPOSER_SELECTOR).forEach((element) => {
      element.dir = "rtl";
    });

    queryAll(root, MESSAGE_ROOT_SELECTOR).forEach(applyMessageDirection);
    queryAll(root, WRITING_BLOCK_SELECTOR).forEach(applyWritingDirection);
    queryAll(root, APPROVAL_SURFACE_SELECTOR).forEach(applyApprovalDirection);
    applyQueuedMessageDirection(root);
  }

  function apply() {
    registerRoot(document);
    Array.from(roots).forEach(applyRoot);
  }

  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      apply();
    }, 100);
  }

  function count(selector) {
    let total = 0;
    for (const root of roots) total += queryAll(root, selector).length;
    return total;
  }

  function diagnostics() {
    return {
      version: VERSION,
      roots: roots.size,
      shadowRoots: Array.from(roots).filter((root) => root.nodeType === 11).length,
      frames: frames.size,
      messageUnits: count(MESSAGE_ROOT_SELECTOR),
      writingBlocks: count("[data-testid='chatgpt-writing-block'], [data-testid='codex-writing-block']"),
      markdownCopyContents: count(WRITING_BODY_SELECTOR),
      rtlWritingBodies: count("[data-codex-rtl-writing-text='true']"),
      approvalSurfaces: count(APPROVAL_SURFACE_SELECTOR),
      queuedMessageRows: Array.from(roots).reduce(
        (total, root) => total + findQueuedMessageRows(root).size,
        0
      ),
      rtlPendingTexts: count("[data-codex-rtl-pending-text='true']"),
      composers: count(COMPOSER_SELECTOR)
    };
  }

  globalThis[INSTALL_KEY] = { apply, diagnostics };
  globalThis.__codexRtlApplyV9 = apply;
  globalThis.__codexRtlDiagnostics = diagnostics;

  apply();
})();
