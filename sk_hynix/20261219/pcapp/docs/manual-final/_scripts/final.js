// 운영판(1.0.0) 최종 매뉴얼 사진 — 12-19
//   node docs/manual-final/_scripts/final.js          전체
//   node docs/manual-final/_scripts/final.js 03 06    해당 장만
// 촬영 도구(lib.js·mock.js·playwright)는 docs/과거참고용/manual/_scripts 것을 그대로 쓴다.
// 결과: docs/manual-final/img/*.png (1440x900, 아래 설명 줄 포함)
const path = require('path');
const fs = require('fs');
const LIB = path.resolve(__dirname, '../../과거참고용/manual/_scripts/lib');
const { app, stage, close, KO } = require(LIB);

const OUT = path.resolve(__dirname, '..', 'img');
const OLD = path.resolve(__dirname, '../../과거참고용/manual/img');
const IMG = (name) => path.join(OUT, `${name}.png`);
const only = process.argv.slice(2);
const want = (ch) => only.length === 0 || only.includes(ch);

const micTest = (o = {}) => app({ file: 'index.html', ...o });
const recording = (o = {}) => app({
  file: 'pages/recordingWindow.html', w: 360, h: 320, autoSize: false, ...o,
  before: async (page) => {
    await page.waitForTimeout(500);
    await page.evaluate((sec) => { startTime = Date.now() - sec * 1000; }, o.elapsed ?? 754);
    await page.waitForTimeout(1200);
    if (o.before) await o.before(page);
  },
});
const popup = (options, o = {}) => app({
  file: 'pages/popupWindow.html', w: options.width, h: options.height, autoSize: false, ...o,
  before: async (page) => {
    await page.evaluate((opt) => window.__emit('popup-window-loaded', opt), options);
    if (o.before) await o.before(page);
  },
});
const lastPopupCall = (page) => page.evaluate(() => {
  const c = window.__calls.filter((x) => x[0] === 'openPopupWindow').pop();
  return c ? c[1] : null;
});
const REC_LEFT = { x: 170, y: 130, scale: 1.5 };
const DENIED = { state: 'denied', device: 'allow', user: 'allow', desktop: 'deny' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  // 바뀌지 않은 화면은 예전 사진을 그대로 쓴다(AM-Tray 아이콘·로그인·별도파일)
  for (const f of ['02-1_amtray-icon', '02-2_auto-login', '02-3_need-login', '02-7_amtray-install', '06-7b_separate-picked']) {
    fs.copyFileSync(path.join(OLD, `${f}.png`), IMG(f));
  }

  // ---------------- 03 녹음 준비 ----------------
  if (want('03')) {
    const L = '3. 녹음 준비';
    const s1 = await micTest({ hl: ['#mode-select', '#mic-select', '#settingBtn', '#topBtn', '#closeBtn'] });
    await stage({
      wins: [{ shot: s1, x: 230 }], step: 1, text: '녹음 대상·마이크를 고르고 소리 막대가 움직이는지 확인합니다', label: L,
      note: { x: 860, y: 130, w: 480, html: '<div class="t">마이크 테스트 화면</div><b>녹음 대상</b> — 무엇을 녹음할지 (4장)<br><b>마이크</b> — 파란 막대가 내 목소리<br><b>시스템 사운드</b> — 노란 막대가 PC 소리(상대방)<br><b>출력 장치</b> — 회의 소리가 나오는 스피커<br><b>톱니바퀴</b> — 설정 메뉴 (7장)<br><b>핀 아이콘</b> — 항상 위 켜기/끄기<br><b>[X]</b> — 앱 종료 (확인 창이 뜸)<br><br><span style="color:#6b7280;font-size:15px">막대가 움직이지 않으면 장치 연결·음소거를 확인하세요.</span>' },
    }, IMG('03-1_mic-test'));

    const s3 = await micTest({
      before: async (p) => { await p.check('#check'); },
      cursor: '#start-recording-btn', hl: ['.check-box-group', '#start-recording-btn'],
    });
    await stage({
      wins: [{ shot: s3, x: 260 }], step: 2, text: '안내를 확인하고 체크하면 녹음 버튼이 켜집니다 → 눌러서 녹음 시작', label: L,
      note: { x: 880, y: 230, w: 440, html: '<div class="t">녹음 전 확인</div>· 참석자에게 녹음 동의를 받아 주세요<br>· 최대 녹음 시간은 <b>3시간</b><br>· 녹음을 시작하면 <b>부서장에게 안내 메일</b>이 갑니다<br><br>체크하지 않으면 녹음을 시작할 수 없습니다.' },
    }, IMG('03-2_agree-start'));

    // Windows 마이크 접근이 꺼져 있을 때: 화면이 뜨면 안내 팝업 + 동의 체크 흐리게
    let opt;
    const s4 = await micTest({ cfg: { micPrivacy: DENIED }, before: async (p) => { await p.waitForTimeout(300); opt = await lastPopupCall(p); }, hl: ['.check-box-group'] });
    const p4 = opt ? await popup(opt, { cursor: '#confirmBtn' }) : null;
    await stage({
      wins: [{ shot: s4, x: 120 }, ...(p4 ? [{ shot: p4, scale: 1.4, x: 760, y: 250 }] : [])], step: 3, text: 'Windows 마이크 접근이 꺼져 있으면 체크할 수 없습니다 → [Windows 설정 열기]', label: L,
    }, IMG('03-3_mic-privacy'));

    // 저장 공간 5GB 미만
    const s5 = await micTest({ cfg: { disk: { ok: false, freeBytes: 3.2 * 1024 ** 3, minBytes: 5 * 1024 ** 3 } }, before: async (p) => { await p.check('#check'); await p.click('#start-recording-btn'); await p.waitForTimeout(300); opt = await lastPopupCall(p); await p.mouse.move(1, 1); } });
    const p5 = opt ? await popup(opt, { cursor: '#confirmBtn' }) : null;
    await stage({
      wins: [{ shot: s5, x: 120 }, ...(p5 ? [{ shot: p5, scale: 1.4, x: 760, y: 280 }] : [])], step: 4, text: '저장 공간이 5GB 보다 적으면 녹음을 시작할 수 없습니다', label: L,
    }, IMG('03-4_disk-blocked'));

    // [X] → 종료 확인
    const s6 = await micTest({ before: async (p) => { await p.click('#closeBtn'); await p.waitForTimeout(200); opt = await lastPopupCall(p); }, cursor: '#closeBtn', click: true });
    const p6 = opt ? await popup(opt, { cursor: '#confirmBtn' }) : null;
    await stage({
      wins: [{ shot: s6, x: 120 }, ...(p6 ? [{ shot: p6, scale: 1.5, x: 760, y: 300 }] : [])], step: 5, text: '[X] 를 누르면 "종료할까요?" — 실수로 닫히지 않게 한 번 더 묻습니다', label: L,
    }, IMG('03-5_close-confirm'));
  }

  // ---------------- 04 녹음 대상 ----------------
  if (want('04')) {
    const L = '4. 녹음 대상 3가지';
    const modes = [
      { mode: 'MicPlusSystem', file: '04-1_mode-mic-plus-system', levels: { mic: 0.35, system: 0.25 }, text: '내 목소리 + 회의 소리 — 마이크와 회의 앱 소리를 함께 녹음 (기본)' },
      { mode: 'SystemOnly', file: '04-2_mode-system-only', levels: { mic: 0.35, system: 0.25 }, text: '회의 소리만 (상대방) — PC에서 나오는 소리만 녹음' },
      { mode: 'MicOnly', file: '04-3_mode-mic-only', levels: { mic: 0.35, system: 0 }, text: '내 목소리만 — 마이크 소리만 녹음' },
    ];
    for (const [i, m] of modes.entries()) {
      const s = await micTest({ storage: { captureMode: m.mode, captureModeMigrated1203: '1' }, cfg: { levels: m.levels }, hl: ['#mode-select', ...(m.mode !== 'MicOnly' ? ['#modeHint'] : [])] });
      await stage({ wins: [{ shot: s }], step: i + 1, text: m.text, label: L }, IMG(m.file));
    }
  }

  // ---------------- 05 녹음 중 ----------------
  if (want('05')) {
    const L = '5. 녹음 중';
    const s1 = await recording({ hl: ['.left-info', '.progress-time', '#upload-list-btn'] });
    await stage({
      wins: [{ shot: s1, ...REC_LEFT }], step: 1, text: '녹음이 바로 시작됩니다 — 진행 시간·남은 시간·소리 막대 확인', label: L,
      note: { x: 820, y: 140, w: 520, html: '<div class="t">녹음 화면</div><b>진행 시간</b> — 빨간 점이 깜빡이면 녹음 중<br><b>남은 시간</b> — 최대 3시간<br><b>마이크·스피커 아이콘</b> — 누르면 각각 음소거<br><b>업로드 리스트</b> — 오른쪽 위 파일 아이콘<br><b>핀 아이콘</b> — 항상 위<br><b>축소 아이콘</b> — 미니 모드' },
    }, IMG('05-1_recording'));

    const mini = (o = {}) => recording({ ...o, autoSize: true, before: async (p) => { await p.click('#miniBtn'); await p.waitForTimeout(400); await p.mouse.move(1, 1); } });
    const s6 = await recording({ hl: ['#miniBtn'], cursor: '#miniBtn' });
    const m6 = await mini();
    await stage({
      wins: [{ shot: s6, x: 120, y: 150, scale: 1.4 }, { shot: m6, x: 760, y: 300, scale: 1.4 }], step: 2, text: '[축소] — 녹음 중에는 작은 창으로 줄일 수 있습니다 (항상 위 자동)', label: L,
      note: { x: 760, y: 420, w: 520, html: '<div class="t">미니 모드</div>제목 · 녹음 상태 · 진행 시간 · <b>[확대]</b> 만 보입니다.<br>녹음이 끝나면 자동으로 원래 크기로 돌아옵니다.' },
    }, IMG('05-2_mini-mode'));
  }

  // ---------------- 06 종료와 업로드 ----------------
  if (want('06')) {
    const L = '6. 종료와 업로드';
    let opt;
    const s1 = await recording({ before: async (p) => { await p.click('#recordCompleteBtn'); opt = await lastPopupCall(p); }, cursor: '#recordCompleteBtn', click: true });
    const p1 = await popup(opt, { cursor: '#confirmBtn', click: true });
    await stage({ wins: [{ shot: s1, ...REC_LEFT }, { shot: p1, scale: 1.5, x: 760, y: 300 }], step: 1, text: '[녹음 종료] → "파일을 업로드 할까요?"에서 [확인]', label: L }, IMG('06-1_complete'));

    const sum = await app({
      file: 'pages/summarizeWindow.html', w: 560, h: 500, autoSize: false,
      before: async (p) => { await p.fill('#titleInput', '12월 주간 회의'); await p.click('label[for=speaker2]'); await p.waitForTimeout(200); },
      cursor: '#uploadBtn', click: true, hl: ['#titleInput', '.left-select', '.template-select'],
    });
    await stage({
      wins: [{ shot: sum, x: 120, y: 60, scale: 1.35 }], step: 2, text: 'AI 요약 준비 — 제목·요약 언어·발화자 수·템플릿을 고르고 [AI요약 시작]', label: L,
      note: { x: 920, y: 200, w: 440, html: '<div class="t">AI 요약 준비하기</div><b>제목</b> — 비워 두면 녹음 일시로 자동 이름<br><b>요약 언어</b> — 한국어·영어·일본어·중국어<br><b>발화자 수</b> — 회의 참석 인원<br><b>템플릿</b> — 요약 양식<br><br>[AI요약 시작]을 누르면 업로드가 시작됩니다.' },
    }, IMG('06-2_summarize'));

    const progOpt = { title: KO['popup.uploading_title'], subtitle: KO['popup.uploading_subtitle'], type: 'upload-progress', width: 370, height: 170 };
    const p4 = await popup(progOpt, {
      before: async (p) => { await p.evaluate(() => window.__emit('upload-succeeded', { goHome: true, goHomeReason: 'done' })); },
      cursor: '#confirmBtn',
    });
    const home = await micTest();
    await stage({
      wins: [{ shot: home, x: 160 }, { shot: p4, scale: 1.5, x: 760, y: 320 }], step: 3, text: '업로드 완료 → 마이크 테스트 화면으로 돌아옵니다. 결과는 AI 회의록 웹에서', label: L,
    }, IMG('06-3_upload-done'));

    const jobs = [
      { job_id: 1, file_name: '12월 주간 회의', recording_created_at: '2026-12-21 10:00:00', is_uploading: true },
      { job_id: 2, file_name: '프로젝트 점검 회의', recording_created_at: '2026-12-20 14:30:12', is_uploading: false },
    ];
    const ul = await app({
      file: 'pages/uploadList.html', w: 479, h: 470, autoSize: false,
      before: async (p) => { await p.evaluate((j) => window.__emit('upload-list-open', j), jobs); },
      hl: ['.retry-btn'], cursor: '.retry-btn',
    });
    await stage({ wins: [{ shot: ul, scale: 1.4 }], step: 4, text: '업로드 리스트 — 실패한 녹음은 [재시도], 필요 없으면 삭제', label: L }, IMG('06-4_upload-list'));
  }

  // ---------------- 07 설정 메뉴 ----------------
  if (want('07')) {
    const L = '7. 설정 메뉴';
    const openMenu = async (p) => { await p.click('#settingBtn'); await p.waitForTimeout(300); };
    const s1 = await recording({ before: openMenu, hl: ['#settings-menu'], cursor: '#settingBtn' });
    await stage({ wins: [{ shot: s1, ...REC_LEFT }], step: 1, text: '녹음 화면 왼쪽 위 톱니바퀴 → 설정 메뉴', label: L,
      note: { x: 820, y: 150, w: 520, html: '<div class="t">녹음 화면 설정 메뉴</div>항상 위 · 음소거 · 언어 · 장치 변경 · 로그아웃 · 버전 정보 · 앱 종료' } }, IMG('07-1_menu'));
    const s2 = await micTest({ before: openMenu, hl: ['#settings-menu'], cursor: '#settingBtn' });
    await stage({ wins: [{ shot: s2, x: 230 }], step: 2, text: '마이크 테스트 화면의 톱니바퀴 (녹음과 상관없는 메뉴만)', label: L,
      note: { x: 860, y: 150, w: 480, html: '<div class="t">마이크 테스트 화면 설정 메뉴</div>언어 · 항상 위 · 로그아웃 · 버전 정보 · 앱 종료' } }, IMG('07-2_mic-test-menu'));
  }

  await close();
  console.log('done →', OUT);
})().catch(async (e) => { console.error(e); await close(); process.exit(1); });
