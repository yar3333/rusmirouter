// rusmirouter — перевод китайского интерфейса веб-панели роутеров Xiaomi/Redmi.
// Работает офлайн: словарь лежит внутри пакета, внешних запросов нет.
// Меняет только текст на странице, настройки роутера не затрагивает.
(async function () {
  "use strict";

  const host = location.hostname;
  const isPrivateIp = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
  const isMiwifi = /(?:^|\.)miwifi\.com$/.test(host);
  if (!isPrivateIp && !isMiwifi) return;

  const api = typeof browser !== "undefined" ? browser : chrome;

  let dict;
  try {
    const resp = await fetch(api.runtime.getURL("lang/zh_ru.json"));
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    dict = await resp.json();
  } catch (err) {
    console.error("rusmirouter: не удалось загрузить словарь", err);
    return;
  }

  // Ключи по убыванию длины: длинная фраза заменяется целиком раньше подстрок.
  const entries = Object.entries(dict).sort((a, b) => b[0].length - a[0].length);
  const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);

  function translateNode(node) {
    const text = node.nodeValue;
    if (!text || !CJK.test(text)) return;
    let out = text;
    for (const [zh, ru] of entries) {
      if (out.indexOf(zh) !== -1) out = out.split(zh).join(ru);
    }
    if (out !== text) node.nodeValue = out;
  }

  function translateRoot(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        return CJK.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    let current;
    while ((current = walker.nextNode())) nodes.push(current);
    for (const node of nodes) translateNode(node);
  }

  // Заголовок вкладки (<title>) лежит в <head>, а обход идёт по body —
  // переводим его отдельно; последующие смены title ловит observer.
  const titleEl = document.querySelector("title");
  if (titleEl) translateRoot(titleEl);
  translateRoot(document.body || document.documentElement);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "characterData") {
        translateNode(mutation.target);
      } else {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.TEXT_NODE) {
            translateNode(node);
          } else if (node.nodeType === Node.ELEMENT_NODE && !SKIP_TAGS.has(node.tagName)) {
            translateRoot(node);
          }
        }
      }
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true
  });
})();