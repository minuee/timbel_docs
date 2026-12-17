// AI 요약 준비하기 (업로드 팝업)
// - 제목(선택), 요약 언어, 발화자수, 템플릿을 골라 업로드를 요청한다.
// - 템플릿 목록: 저장해 둔 목록을 먼저 보여주고, 서버에서 다시 받으면 바꿔 그린다(templateAPI).
//   화면에는 name, 업로드 때 templateId 로 code 를 보낸다. code 가 빈 "기본형"은 templateId 를 보내지 않는다.

const closeBtn = document.getElementById('closeBtn');
const uploadBtn = document.getElementById('uploadBtn');
const titleInput = document.getElementById('titleInput');
const templateList = document.getElementById('templateList');
const sourceArea = document.getElementById('sourceArea');
const pickFileBtn = document.getElementById('pickFileBtn');
const pickedFileName = document.getElementById('pickedFileName');
const sourceSeparate = document.getElementById('sourceSeparate');

// 별도파일 업로드 (12-12) — "회의 소리만" 녹음일 때만 [앱 녹음 파일] / [별도 파일] 을 고르게 한다
const SUMMARIZE_WIDTH = 560;
const SUMMARIZE_HEIGHT_WITH_SOURCE = 670; // 기본 500(windows/summarize.js) + 올릴 파일 칸
let separateSettings = { enabled: false, maxGb: 3, templateKey: 'id' };
let pickedFile = null; // { path, name, size }

let isError;
let isLimitDurationStopped;
window.electronAPI.onApplySummarizeWindow((options) => {
  isError = options.isError;
  isLimitDurationStopped = options.isLimitDurationStopped;
});

// 사용자 동작 로그 (로그 서버 category:"user_action")
function logAction(action, context) {
  try { window.developerAPI.logAction(action, context); } catch (_) {}
}

function selectedTemplateCode() {
  const checked = templateList.querySelector('input[name="template"]:checked');
  return checked ? checked.value : null;
}

// 고르던 템플릿은 다시 그려도 유지한다. 없으면 첫 번째.
function renderTemplates(templates) {
  if (!Array.isArray(templates) || templates.length === 0) return;
  const previous = selectedTemplateCode();
  templateList.innerHTML = '';
  templates.forEach((template, index) => {
    const row = document.createElement('div');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'template';
    input.id = `template${index}`;
    input.value = template.code;
    input.dataset.refId = template.id || ''; // 별도파일 업로드(웹 API)는 웹처럼 id 를 보낸다
    const label = document.createElement('label');
    label.htmlFor = input.id;
    // 서버 목록을 못 받았을 때의 "기본형"(templateService FALLBACK, code 빈 값)만 앱 언어로 바꾼다. 서버 템플릿 이름은 그대로
    label.textContent = template.code === '' && template.name === '기본형' ? window.i18n.t('summarize.template_default') : template.name;
    row.append(input, label);
    templateList.appendChild(row);
  });
  const keep = templateList.querySelector(`input[name="template"][value="${CSS.escape(previous || '')}"]`);
  (previous !== null && keep ? keep : templateList.querySelector('input[name="template"]')).checked = true;
}

async function loadTemplates() {
  try { renderTemplates(await window.templateAPI.getCached()); } catch (_) {}
  try { renderTemplates(await window.templateAPI.refresh()); } catch (_) {}
}
loadTemplates();
titleInput.focus();

function t(key, params) {
  return window.i18n.t(key, params);
}

function formatSize(bytes) {
  const mb = (Number(bytes) || 0) / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)}GB` : `${Math.max(0.1, mb).toFixed(1)}MB`;
}

function showPickedFile() {
  if (pickedFile) {
    // 고른 파일 이름은 번역 대상이 아니다 — 언어를 바꿔도 덮어쓰지 않게 data-i18n 을 뗀다
    pickedFileName.removeAttribute('data-i18n');
    pickedFileName.textContent = `${pickedFile.name} (${formatSize(pickedFile.size)})`;
    pickedFileName.title = pickedFile.name;
    pickedFileName.classList.add('picked');
  } else {
    pickedFileName.setAttribute('data-i18n', 'summarize.separate_none');
    pickedFileName.textContent = t('summarize.separate_none');
    pickedFileName.title = '';
    pickedFileName.classList.remove('picked');
  }
}

function isSeparateSelected() {
  if (sourceArea.classList.contains('hidden')) return false;
  const checked = document.querySelector('input[name="source"]:checked');
  return !!checked && checked.value === 'separate';
}

// 템플릿 값: 설정 SEPARATE_UPLOAD_TEMPLATE_KEY — 'id'(기본, 없으면 code) / 'code'
function separateTemplateId() {
  const checked = templateList.querySelector('input[name="template"]:checked');
  if (!checked) return '';
  if (separateSettings.templateKey === 'code') return checked.value || '';
  return checked.dataset.refId || checked.value || '';
}

async function initSeparateUpload() {
  let mode = '';
  try { mode = localStorage.getItem('lastRecordingCaptureMode') || ''; } catch (_) {}
  try { separateSettings = await window.separateUploadAPI.getSettings(); } catch (_) {}
  if (!separateSettings || !separateSettings.enabled || mode !== 'SystemOnly') return;
  sourceArea.classList.remove('hidden');
  try { window.electronAPI.resizeWindow({ width: SUMMARIZE_WIDTH, height: SUMMARIZE_HEIGHT_WITH_SOURCE }); } catch (_) {}
  logAction('separate_upload_offered');
}
initSeparateUpload();

pickFileBtn.addEventListener('click', async () => {
  pickFileBtn.disabled = true;
  try {
    const res = await window.separateUploadAPI.pickFile();
    if (res && res.ok) {
      pickedFile = { path: res.path, name: res.name, size: res.size };
      sourceSeparate.checked = true;
      showPickedFile();
      return;
    }
    const reason = res && res.reason;
    if (reason === 'canceled') return;
    if (reason === 'too_large') alert(t('summarize.separate_too_large', { max: res.maxGb }));
    else if (reason === 'empty') alert(t('summarize.separate_empty'));
    else alert(t('popup.separate_file_missing'));
  } finally {
    pickFileBtn.disabled = false;
  }
});

closeBtn.addEventListener('click', () => {
  logAction('upload_option_closed');
  window.windowAPI.closeWindow();
});

uploadBtn.addEventListener('click', () => {
  const langInput = document.querySelector('input[name="language"]:checked');
  const speakerInput = document.querySelector('input[name="speaker"]:checked');
  if (!langInput || !speakerInput) {
    alert(window.i18n.t('summarize.select_required'));
    return;
  }

  const useSeparate = isSeparateSelected();
  if (useSeparate && !pickedFile) {
    alert(t('summarize.separate_required'));
    return;
  }

  if (!isError && !isLimitDurationStopped) {
    window.electronAPI.sendHelperCommand({
      cmd: "stop",
    });
  }

  const lang = langInput.value;
  const attendeeNum = speakerInput.value;
  const title = titleInput.value.trim();
  const templateId = selectedTemplateCode() || '';
  const separateFile = useSeparate
    ? { path: pickedFile.path, name: pickedFile.name, size: pickedFile.size, templateId: separateTemplateId() }
    : null;
  logAction('upload_requested', { lang, attendeeNum, templateId, hasTitle: !!title, afterError: !!isError, byMaxDuration: !!isLimitDurationStopped, separate: useSeparate, separateTemplateId: separateFile ? separateFile.templateId : undefined });

  window.electronAPI.requestUpload({
    lang,
    attendeeNum,
    title,
    templateId,
    separateFile,
  });
  window.windowAPI.closeWindow();
});
