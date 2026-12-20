// 마이크 테스트 화면의 설정(톱니바퀴) 메뉴 (12-01)
// - 녹음과 상관없는 항목만: 언어 / 항상 위 / 로그아웃 / 버전 정보 / 앱 종료
//   (음소거·장치 변경은 녹음 화면에만 있다. 이 화면이 장치 고르는 화면이라 장치 변경은 필요 없다)
// - 모양·동작은 녹음 화면(recording.js "설정 메뉴")과 같게 맞췄다. CSS 는 styles/settingsMenu.css 공용.
// - 이 화면에는 녹음이 없으므로 막는 조건(녹음 중 확인)이 없다.
(function setupMicTestSettings() {
  const t = (key, params) => window.i18n.t(key, params);
  const logAction = (action, context) => {
    try { window.developerAPI.logAction(action, context); } catch (_) {}
  };

  const settingBtn = document.getElementById("settingBtn");
  const menu = document.getElementById("settings-menu");
  if (!settingBtn || !menu) return;

  const languageTab = document.getElementById("languageTab");
  const languageStateText = document.getElementById("languageStateText");
  const languageItems = document.getElementById("settings-language-items");
  const alwaysOnTab = document.getElementById("alwaysOnTab");
  const aotStateText = document.getElementById("aotStateText");
  const aotItems = document.getElementById("settings-aot-items");
  const aotOn = document.getElementById("aot-item-1");
  const aotOff = document.getElementById("aot-item-2");
  const logoutBtn = document.getElementById("logoutBtn");
  const topBtn = document.getElementById("topBtn"); // 12-19: 제목줄 "항상 위" 아이콘
  const closeAppBtn = document.getElementById("closeAppBtn");
  const appVersionText = document.getElementById("appVersionText");
  const helperVersionText = document.getElementById("versionInfoText");

  settingBtn.setAttribute("aria-label", t("common.settings"));

  // ---- 상태 ----
  let isTop = false;
  try {
    window.windowAPI.isTopWindow().then((v) => { isTop = !!v; syncStateTexts(); }).catch(() => {});
  } catch (_) {}

  let appVersion = "";
  let helperVersion = null;
  function renderVersionTexts() {
    if (appVersionText) appVersionText.textContent = t("recording.version_app", { version: appVersion ? `v${appVersion}` : "-" });
    if (!helperVersionText) return;
    if (!helperVersion) {
      helperVersionText.textContent = t("recording.version_helper", { version: "-" });
      return;
    }
    const v = helperVersion;
    helperVersionText.textContent = t("recording.version_helper", { version: `v${v.version}${v.webrtc_aec ? " AEC" : ""}` });
    helperVersionText.title = `${v.product_name}\n${v.description}\n${t("recording.version_build", { date: v.build_date, time: v.build_time })}\n${v.copyright}`;
  }
  try {
    window.electronAPI.getAppVersion().then((v) => { if (v) { appVersion = v; renderVersionTexts(); } }).catch(() => {});
  } catch (_) {}
  // 헬퍼 버전: 처음 켤 때 오는 helper_info 를 놓쳤을 수 있으니 직접 묻는다
  window.electronAPI.onHelperEvent((event) => {
    if (event && (event.ev === "version_info" || event.ev === "helper_info") && event.version) {
      helperVersion = event;
      renderVersionTexts();
    }
  });
  try { window.electronAPI.sendHelperCommand({ cmd: "get_version" }); } catch (_) {}
  renderVersionTexts();

  // 12-19: 제목줄 "항상 위" 아이콘 모양·말풍선(녹음 화면 recording.js updateTopButtonIcon 과 같은 그림)
  function syncTopButton() {
    if (!topBtn) return;
    const img = topBtn.querySelector("img");
    if (img) img.src = isTop ? "./assets/icons/aotActiveBtn.svg" : "./assets/icons/aotNoActiveBtn.svg";
    topBtn.title = isTop ? t("recording.tooltip_aot_off") : t("recording.tooltip_aot_on");
  }

  function syncStateTexts() {
    syncTopButton();
    if (aotStateText) {
      aotStateText.textContent = isTop ? t("recording.state_on") : t("recording.state_off");
      aotStateText.classList.toggle("on", isTop);
    }
    if (languageStateText) {
      const current = window.i18n.languages().find((l) => l.code === window.i18n.lang());
      languageStateText.textContent = current ? current.name : "";
    }
  }

  // ---- 메뉴 열고 닫기 ----
  function positionMenu() {
    const rect = settingBtn.getBoundingClientRect();
    menu.style.left = `${Math.max(8, rect.left)}px`;
    menu.style.top = `${rect.bottom + 6}px`;
    const maxLeft = window.innerWidth - menu.offsetWidth - 4;
    if (menu.offsetWidth && menu.offsetLeft > maxLeft) menu.style.left = `${Math.max(4, maxLeft)}px`;
  }
  function openMenu() {
    syncStateTexts();
    menu.hidden = false;
    positionMenu();
    window.addEventListener("click", onClickOutside);
  }
  function closeMenu() {
    menu.hidden = true;
    closeAllDetails();
    window.removeEventListener("click", onClickOutside);
  }
  function isInAnyDetail(target) {
    return (aotItems && aotItems.contains(target)) || (languageItems && languageItems.contains(target));
  }
  function onClickOutside(e) {
    if (!menu.contains(e.target) && !settingBtn.contains(e.target) && !isInAnyDetail(e.target)) closeMenu();
  }

  settingBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (menu.hidden) openMenu();
    else closeMenu();
  });
  window.addEventListener("resize", () => { if (!menu.hidden) positionMenu(); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) closeMenu(); });

  // ---- 서브메뉴(항상 위·언어) ----
  const DETAIL_OPEN_DELAY = 250;
  const DETAIL_CLOSE_DELAY = 500;
  let openedDetail = null;
  let openTimer = null;
  let closeTimer = null;

  function closeAllDetails() {
    if (aotItems) aotItems.hidden = true;
    if (languageItems) languageItems.hidden = true;
    openedDetail = null;
  }
  function openDetail(detailEl, triggerEl) {
    if (!detailEl) return;
    if (openedDetail === detailEl && !detailEl.hidden) {
      detailEl.hidden = true;
      openedDetail = null;
      return;
    }
    closeAllDetails();
    if (detailEl === aotItems) markSelected(aotItems, isTop ? aotOn : aotOff);
    if (detailEl === languageItems) renderLanguageItems();
    const itemRect = triggerEl.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    detailEl.style.left = `${menuRect.right}px`;
    detailEl.style.top = `${itemRect.top - 3}px`;
    detailEl.hidden = false;
    // 창 오른쪽 밖으로 나가면 메뉴 왼쪽에 붙인다(이 화면은 톱니바퀴가 왼쪽이라 보통은 오른쪽에 자리가 있다)
    const maxLeft = window.innerWidth - detailEl.offsetWidth - 4;
    if (detailEl.offsetLeft > maxLeft) detailEl.style.left = `${Math.max(4, maxLeft)}px`;
    openedDetail = detailEl;
  }
  function bindDetail(tab, detailEl) {
    if (!tab || !detailEl) return;
    tab.addEventListener("click", (e) => { e.stopPropagation(); openDetail(detailEl, tab); });
    tab.addEventListener("mouseenter", () => {
      if (closeTimer) clearTimeout(closeTimer);
      if (openTimer) clearTimeout(openTimer);
      openTimer = setTimeout(() => { if (openedDetail !== detailEl) openDetail(detailEl, tab); }, DETAIL_OPEN_DELAY);
    });
    tab.addEventListener("mouseleave", scheduleClose);
    detailEl.addEventListener("mouseenter", () => { if (closeTimer) clearTimeout(closeTimer); });
    detailEl.addEventListener("mouseleave", scheduleClose);
  }
  function scheduleClose() {
    if (openTimer) clearTimeout(openTimer);
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (openedDetail) { openedDetail.hidden = true; openedDetail = null; }
    }, DETAIL_CLOSE_DELAY);
  }
  function markSelected(container, btn) {
    if (!container || !btn) return;
    container.querySelectorAll("button").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
  }

  // 항상 위
  bindDetail(alwaysOnTab, aotItems);
  if (aotItems) {
    aotItems.addEventListener("click", (e) => {
      const btn = e.target instanceof HTMLElement ? e.target.closest("button") : null;
      if (!btn) return;
      const desired = btn === aotOn;
      logAction("always_on_top_clicked", { on: desired, screen: "mic_test" });
      if (desired !== isTop) {
        window.windowAPI.topWindow(); // 메인에서 켜고 끈다
        isTop = desired;
      }
      closeMenu();
      syncTopButton();
    });
  }
  // 12-19: 제목줄 아이콘 — 누를 때마다 켜고 끈다(메뉴와 같은 상태)
  if (topBtn) {
    topBtn.addEventListener("click", () => {
      logAction("always_on_top_clicked", { on: !isTop, screen: "mic_test", from: "title_icon" });
      window.windowAPI.topWindow();
      isTop = !isTop;
      syncTopButton();
    });
  }

  // 언어 (MULTI_LANG_ENABLED 일 때만)
  if (languageTab) languageTab.hidden = !window.i18n.enabled();
  function renderLanguageItems() {
    if (!languageItems) return;
    const current = window.i18n.lang();
    languageItems.innerHTML = "";
    window.i18n.languages().forEach((language) => {
      const btn = document.createElement("button");
      btn.className = "language-item";
      btn.dataset.lang = language.code;
      btn.textContent = language.name;
      if (language.code === current) btn.classList.add("selected");
      languageItems.appendChild(btn);
    });
  }
  bindDetail(languageTab, languageItems);
  if (languageItems) {
    languageItems.addEventListener("click", async (e) => {
      const btn = e.target instanceof HTMLElement ? e.target.closest("button[data-lang]") : null;
      if (!btn) return;
      const lang = btn.dataset.lang;
      const from = window.i18n.lang();
      logAction("language_clicked", { lang, from, screen: "mic_test", blocked: false });
      closeMenu();
      if (lang === from) return;
      try { await window.i18n.setLang(lang); } catch (_) {}
    });
  }

  // 로그아웃: 녹음 화면과 같은 확인 팝업(popupWindow.js 'logout')
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logAction("logout_clicked", { blocked: false, screen: "mic_test" });
      closeMenu();
      window.electronAPI.openPopupWindow({
        title: t("recording.popup_logout_title"),
        subtitle: t("recording.popup_logout_subtitle"),
        type: "logout",
        width: 340,
        height: 190,
      });
    });
  }

  // 앱 종료: 녹음이 없으니 확인 후 바로 종료(popupWindow.js 'app-close', isRecording false)
  if (closeAppBtn) {
    closeAppBtn.addEventListener("click", () => {
      logAction("app_close_clicked", { isRecording: false, screen: "mic_test" });
      closeMenu();
      window.electronAPI.openPopupWindow({
        title: t("recording.popup_app_close_title"),
        type: "app-close",
        data: { isRecording: false },
        width: 283,
        height: 174,
      });
    });
  }

  // 언어가 바뀌면 스크립트가 그린 글자를 다시 그린다(data-i18n 은 preload 가 바꿈)
  window.i18n.onChange(() => {
    settingBtn.setAttribute("aria-label", t("common.settings"));
    renderVersionTexts();
    syncStateTexts();
    renderLanguageItems();
  });
})();
