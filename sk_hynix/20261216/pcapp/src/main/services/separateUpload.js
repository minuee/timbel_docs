// 별도파일 업로드 (12-12)
// - "회의 소리만" 으로 녹음했을 때, 업로드 창(AI 요약 준비하기)에서 우리 녹음 대신
//   Zoom·Webex 등 화상회의 앱이 PC 에 저장한 녹화 파일을 올릴 수 있게 한다.
// - 웹의 [파일 업로드] 와 같은 API 로 보낸다(웹 소스 docs/timblo-fo-fe: useFileUpload.js → meetingApi.js uploadMeeting
//   → requestUtil.js uploadFile = POST {도메인}/api/contents/upload, multipart, 암호화 없음, Bearer 토큰).
// - 우리 녹음 파일은 지우지 않는다(업로드 목록에 "별도파일로 올림" 으로 남음).
//
// 설정 (src/config/app.config.json)
//   SEPARATE_UPLOAD_ENABLED       true/false — 기능 켜고 끄기 (기본 true)
//   SEPARATE_UPLOAD_MAX_GB        올릴 수 있는 최대 크기(GB, 기본 3 = 서버 제한)
//   SEPARATE_UPLOAD_TEMPLATE_KEY  ""/"id" = 템플릿 id(웹과 같음, 없으면 code) / "code" = code
//   SEPARATE_UPLOAD_URL           "" = 일반 API 주소 + /api/contents/upload / 전체 주소를 넣으면 그 주소

const fs = require('fs');
const path = require('path');
const os = require('os');
const { app, dialog, ipcMain, BrowserWindow } = require('electron');
const FormData = require('form-data');
const config = require('../config');
const logger = require('../logger');
const { client: apiClient } = require('./apiService');
const { t } = require('../i18n');

const DEFAULT_PATH = '/api/contents/upload';

// 파일 고르는 창에 보이는 확장자. 웹은 audio/*·video/* 를 다 받는다 — 흔한 것만 걸러 보여주고 "모든 파일" 도 둔다.
const MEDIA_EXTENSIONS = [
  'm4a', 'mp4', 'mp3', 'wav', 'aac', 'flac', 'ogg', 'oga', 'opus', 'webm', 'wma', 'amr',
  'mov', 'mkv', 'avi', 'm4v', 'wmv', '3gp',
];

// 올리기 직전 "아직 저장 중인 파일" 확인: 이 간격으로 두 번 재서 크기·수정 시각이 같아야 올린다.
const STABLE_CHECK_MS = 2000;

function settings() {
  const maxGb = Number(config.get('SEPARATE_UPLOAD_MAX_GB', 3));
  const key = String(config.get('SEPARATE_UPLOAD_TEMPLATE_KEY', 'id') || 'id').trim().toLowerCase();
  return {
    enabled: config.getBool('SEPARATE_UPLOAD_ENABLED', true),
    maxGb: Number.isFinite(maxGb) && maxGb > 0 ? maxGb : 3,
    templateKey: key === 'code' ? 'code' : 'id',
  };
}

function maxBytes() {
  return Math.floor(settings().maxGb * 1024 * 1024 * 1024);
}

function uploadUrl() {
  const custom = String(config.get('SEPARATE_UPLOAD_URL', '') || '').trim();
  return custom || DEFAULT_PATH;
}

// ── 마지막으로 고른 폴더 기억 (userData/separate-upload.json) ──
function prefsFile() {
  return path.join(app.getPath('userData'), 'separate-upload.json');
}

function readLastDir() {
  try {
    const dir = JSON.parse(fs.readFileSync(prefsFile(), 'utf8')).lastDir;
    if (dir && fs.existsSync(dir)) return dir;
  } catch (_) {}
  return '';
}

function saveLastDir(dir) {
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ lastDir: dir }), 'utf8'); } catch (_) {}
}

// 처음 열 때: 마지막 폴더 → 문서\Zoom(Zoom 기본 저장 위치) → 문서
function defaultDir() {
  const last = readLastDir();
  if (last) return last;
  let documents = '';
  try { documents = app.getPath('documents'); } catch (_) { documents = os.homedir(); }
  const zoom = path.join(documents, 'Zoom');
  try { if (fs.existsSync(zoom)) return zoom; } catch (_) {}
  return documents;
}

// 파일 검사(고를 때·올리기 직전 공통). 결과 { ok, reason?, size?, mtimeMs? }
function checkFile(filePath) {
  let stat;
  try { stat = fs.statSync(filePath); } catch (_) { return { ok: false, reason: 'not_found' }; }
  if (!stat.isFile()) return { ok: false, reason: 'not_found' };
  if (stat.size <= 0) return { ok: false, reason: 'empty', size: 0 };
  if (stat.size > maxBytes()) return { ok: false, reason: 'too_large', size: stat.size };
  return { ok: true, size: stat.size, mtimeMs: stat.mtimeMs };
}

function fileLogInfo(filePath, size) {
  // 파일 이름에 회의 제목이 들어갈 수 있어 로그에는 확장자·크기만 남긴다
  return { ext: path.extname(filePath || '').toLowerCase(), sizeMB: Math.round((Number(size) || 0) / 1024 / 1024) };
}

// 파일 고르기 (업로드 창에서 [별도파일업로드])
async function pickFile(parentWindow) {
  const result = await dialog.showOpenDialog(parentWindow || undefined, {
    title: t('summarize.separate_dialog_title'),
    defaultPath: defaultDir(),
    properties: ['openFile'],
    filters: [
      { name: t('summarize.separate_filter'), extensions: MEDIA_EXTENSIONS },
      { name: t('summarize.separate_filter_all'), extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths || !result.filePaths[0]) return { ok: false, reason: 'canceled' };

  const filePath = result.filePaths[0];
  saveLastDir(path.dirname(filePath));
  const check = checkFile(filePath);
  try { logger.logInfo('separate_file_picked', { ok: check.ok, reason: check.reason, ...fileLogInfo(filePath, check.size) }); } catch (_) {}
  if (!check.ok) return { ok: false, reason: check.reason, maxGb: settings().maxGb };
  return { ok: true, path: filePath, name: path.basename(filePath), size: check.size };
}

// 잠깐 기다렸다 다시 재서 그대로인지 (Zoom 은 회의가 끝난 뒤 변환하며 파일을 계속 쓴다)
async function waitStable(filePath) {
  const first = checkFile(filePath);
  if (!first.ok) return first;
  await new Promise((r) => setTimeout(r, STABLE_CHECK_MS));
  const second = checkFile(filePath);
  if (!second.ok) return second;
  if (second.size !== first.size || second.mtimeMs !== first.mtimeMs) return { ok: false, reason: 'busy' };
  // 다른 프로그램이 쓰는 중이라 잠겨 있으면 여기서 열기 실패(Windows EBUSY 등)
  try {
    const fd = fs.openSync(filePath, 'r');
    fs.closeSync(fd);
  } catch (_) {
    return { ok: false, reason: 'busy' };
  }
  return second;
}

function reasonMessage(reason) {
  switch (reason) {
    case 'busy': return t('popup.separate_file_busy');
    case 'not_found': return t('popup.separate_file_missing');
    case 'too_large': return t('summarize.separate_too_large', { max: settings().maxGb });
    case 'empty': return t('summarize.separate_empty');
    default: return '';
  }
}

function checkError(reason) {
  const err = new Error(reasonMessage(reason) || reason);
  err.uploadInfo = { kind: 'separate_file', status: null, code: reason, message: err.message };
  return err;
}

// 업로드. data: serverUpload 에 오는 값(lang, attendeeNum, title, separateFile{ path, templateId })
// onProgress({ percent, sent, total, bps, speedReadable, etaSeconds, etaReadable })
async function upload(data, onProgress) {
  const file = data.separateFile || {};
  const filePath = file.path;
  const ready = await waitStable(filePath);
  if (!ready.ok) {
    try { logger.logWarn('separate_upload_file_not_ready', { jobId: data.jobId, reason: ready.reason, ...fileLogInfo(filePath, ready.size) }); } catch (_) {}
    throw checkError(ready.reason);
  }

  // 웹(meetingApi.js uploadMeeting)과 같은 필드. folderId 는 웹이 폴더 없을 때 null 을 그대로 넣어 "null" 로 간다.
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath), path.basename(filePath));
  form.append('folderId', 'null');
  form.append('type', 'file');
  form.append('isRecord', 'false');
  form.append('lang', String(data.lang || 'ko'));
  form.append('attendeeNum', String(data.attendeeNum ?? 0));
  form.append('summary', 'large'); // 웹 기본값(recorder init summaryValue). PC 화면엔 이 항목이 없다
  if (file.templateId) form.append('templateId', String(file.templateId));
  form.append('title', String(data.title || '').trim());

  const total = await new Promise((resolve, reject) => form.getLength((err, len) => (err ? reject(err) : resolve(len))));

  let sent = 0;
  let lastEmit = 0;
  let lastPercent = -1;
  let lastSampleAt = Date.now();
  let lastSampleBytes = 0;
  let bps = 0;
  const onData = (chunk) => {
    sent += chunk.length;
    const now = Date.now();
    const percent = Math.min(100, Math.round((sent / total) * 100));
    if (percent === lastPercent && now - lastEmit < 300) return;
    const dt = Math.max(1, now - lastSampleAt);
    const inst = ((sent - lastSampleBytes) * 1000) / dt;
    bps = bps ? bps * 0.8 + inst * 0.2 : inst;
    lastSampleAt = now;
    lastSampleBytes = sent;
    lastEmit = now;
    lastPercent = percent;
    const eta = bps > 0 ? (total - sent) / bps : null;
    try { onProgress && onProgress({ percent, sent, total, bps, speedReadable: formatBps(bps), etaSeconds: eta, etaReadable: formatEta(eta) }); } catch (_) {}
  };
  form.on('data', onData);

  try { logger.logInfo('separate_upload_form_prepared', { jobId: data.jobId, totalBytes: total, hasTitle: !!String(data.title || '').trim(), templateId: file.templateId || '', url: uploadUrl(), ...fileLogInfo(filePath, ready.size) }); } catch (_) {}
  let res;
  try {
    res = await apiClient.post(uploadUrl(), form, {
      headers: { ...form.getHeaders() },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
  } finally {
    try { form.off('data', onData); } catch (_) {}
  }

  // 웹과 같이 본문 httpCode 200 이면 성공
  const body = res && res.data;
  const httpCode = Number(body && body.httpCode);
  if (httpCode !== 200) {
    const err = new Error((body && body.message) || `upload_rejected ${body && body.httpCode}`);
    err.uploadInfo = { kind: 'rejected', status: res && res.status, code: body && body.httpCode, message: err.message };
    throw err;
  }
  return res;
}

function formatBps(v) {
  if (!v || !isFinite(v)) return '0 B/s';
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  let u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u += 1; }
  return `${v.toFixed(v >= 10 || u === 0 ? 0 : 1)} ${units[u]}`;
}

function formatEta(seconds) {
  if (seconds == null || !isFinite(seconds) || seconds < 0) return '-';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m ${s % 60}s`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s % 60}s`;
}

function registerSeparateUploadIpc() {
  ipcMain.handle('separate-upload:get-settings', () => settings());
  ipcMain.handle('separate-upload:pick-file', async (event) => {
    try {
      return await pickFile(BrowserWindow.fromWebContents(event.sender));
    } catch (err) {
      try { logger.logError('separate_file_pick_failed', { message: err && err.message }); } catch (_) {}
      return { ok: false, reason: 'error' };
    }
  });
}

module.exports = { registerSeparateUploadIpc, upload, settings };
