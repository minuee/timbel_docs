// Windows 마이크 접근(개인정보) 설정 확인 (12-18)
//
// 장치는 "사용 가능"으로 잡히는데 Windows 설정에서 마이크 접근이 꺼져 있으면, 녹음은 되는 것처럼 보이지만
// 소리가 전부 0 으로 들어와 업로드(서버 확인)에서 실패한다. 그래서 녹음 시작 전에 레지스트리 값을 읽어 막는다.
//
// 읽는 곳 (값 이름 "Value", REG_SZ "Allow"/"Deny"):
//   device  : HKLM\...\CapabilityAccessManager\ConsentStore\microphone            설정 > 개인 정보 > 마이크 > "마이크 액세스"(PC 전체)
//   user    : HKCU\...\CapabilityAccessManager\ConsentStore\microphone            "앱이 마이크에 액세스하도록 허용"
//   desktop : HKCU\...\CapabilityAccessManager\ConsentStore\microphone\NonPackaged "데스크톱 앱이 마이크에 액세스하도록 허용" ← 우리 앱
// 셋 중 하나라도 "Deny" 면 denied. 못 읽으면(키 없음·오류·Windows 아님) 그 칸은 unknown → 막지 않는다.
// 그룹 정책(LetAppsAccessMicrophone)은 스토어 앱용이라 판단에 쓰지 않고 로그에만 남긴다.

const { execFile } = require('child_process');
const { ipcMain, shell } = require('electron');

const BASE = 'Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone';
const KEYS = {
  device: `HKLM\\${BASE}`,
  user: `HKCU\\${BASE}`,
  desktop: `HKCU\\${BASE}\\NonPackaged`,
};
const POLICY_KEY = 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy';

// reg query 한 값 → 문자열 / null(없음·오류)
function regRead(key, name) {
  return new Promise((resolve) => {
    execFile('reg', ['query', key, '/v', name, '/reg:64'], { windowsHide: true, timeout: 3000, encoding: 'utf8' }, (err, stdout) => {
      if (err) return resolve(null);
      // 예: "    Value    REG_SZ    Deny"
      const line = String(stdout || '').split(/\r?\n/).find((l) => l.trim().toLowerCase().startsWith(name.toLowerCase() + ' '));
      if (!line) return resolve(null);
      const m = line.trim().match(/^\S+\s+REG_\w+\s+(.*)$/);
      resolve(m ? m[1].trim() : null);
    });
  });
}

function norm(v) {
  if (v == null) return 'unknown';
  const s = String(v).trim().toLowerCase();
  if (s === 'deny') return 'deny';
  if (s === 'allow') return 'allow';
  return 'unknown';
}

// 반환 { state: 'allowed'|'denied'|'unknown', device, user, desktop, policy }
async function checkMicPrivacy() {
  if (process.platform !== 'win32') return { state: 'unknown', reason: 'not_windows' };
  const [device, user, desktop, policy] = await Promise.all([
    regRead(KEYS.device, 'Value'),
    regRead(KEYS.user, 'Value'),
    regRead(KEYS.desktop, 'Value'),
    regRead(POLICY_KEY, 'LetAppsAccessMicrophone'),
  ]);
  const r = { device: norm(device), user: norm(user), desktop: norm(desktop), policy: policy == null ? '' : String(policy) };
  const parts = [r.device, r.user, r.desktop];
  if (parts.includes('deny')) r.state = 'denied';
  else if (parts.every((p) => p === 'unknown')) r.state = 'unknown';
  else r.state = 'allowed';
  return r;
}

function registerMicPrivacyIpc(logger) {
  ipcMain.handle('mic:check-privacy', async () => {
    let r;
    try {
      r = await checkMicPrivacy();
    } catch (err) {
      r = { state: 'unknown', error: err && err.message };
    }
    try { logger[r.state === 'denied' ? 'logWarn' : 'logInfo']('mic_privacy_checked', r); } catch (_) {}
    return r;
  });
  // Windows 설정 > 개인 정보 > 마이크 화면 열기
  ipcMain.handle('mic:open-privacy-settings', async () => {
    try {
      await shell.openExternal('ms-settings:privacy-microphone');
      try { logger.logInfo('mic_privacy_settings_opened', {}); } catch (_) {}
      return { ok: true };
    } catch (err) {
      try { logger.logWarn('mic_privacy_settings_open_failed', { error: err && err.message }); } catch (_) {}
      return { ok: false };
    }
  });
}

module.exports = { checkMicPrivacy, registerMicPrivacyIpc };
