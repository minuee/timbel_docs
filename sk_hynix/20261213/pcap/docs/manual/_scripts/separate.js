// 6장 "별도파일 업로드" 장면 (12-12).
//   node separate.js   → docs/manual/img/06-7*.png, docs/manual/gif/06c_separate.gif
// "회의 소리만" 녹음 → AI 요약 준비하기에 "올릴 파일" 칸 → [별도파일업로드] 로 Zoom 녹화 파일 선택 → 업로드 목록 "별도파일로 올림".
const path = require('path');
const { app, stage, gif, close } = require('./lib');

const OUT = path.resolve(__dirname, '..');
const IMG = (name) => path.join(OUT, 'img', `${name}.png`);
const GIF = (name) => path.join(OUT, 'gif', `${name}.gif`);
const L = '6. 별도파일 업로드';

const SEP = { separate: { enabled: true, picked: { name: 'GMT20261212-020000_Recording.m4a', size: 52428800 } } };
const summarize = (o = {}) => app({
  file: 'pages/summarizeWindow.html', w: 560, h: 670, autoSize: false,
  cfg: SEP, storage: { lastRecordingCaptureMode: 'SystemOnly' }, ...o,
});
const WIN = { x: 120, y: 40, scale: 1.18 };

(async () => {
  // 1) 올릴 파일 칸
  const s1 = await summarize({
    before: async (p) => { await p.fill('#titleInput', '12월 고객사 화상회의'); await p.waitForTimeout(200); },
    hl: ['#sourceArea'], cursor: '#pickFileBtn', click: true,
  });
  await stage({
    wins: [{ shot: s1, ...WIN }], step: 1, text: '“회의 소리만”으로 녹음했으면 올릴 파일을 고를 수 있습니다 — [별도파일업로드]', label: L,
    note: { x: 860, y: 150, w: 480, html: '<div class="t">올릴 파일</div><b>앱 녹음 파일</b> — 이 앱이 녹음한 소리(상대방 목소리만)<br><b>별도 파일</b> — Zoom·Webex 등으로 녹화해 PC 에 저장된 파일(내 목소리 포함)<br><br>“회의 소리만”으로 녹음했을 때만 보입니다.' },
  }, IMG('06-7a_separate-choose'));

  // 2) 파일 고른 뒤
  const s2 = await summarize({
    before: async (p) => {
      await p.fill('#titleInput', '12월 고객사 화상회의');
      await p.click('#pickFileBtn');
      await p.waitForTimeout(300);
    },
    hl: ['.separate-row'], cursor: '#uploadBtn', click: true,
  });
  await stage({
    wins: [{ shot: s2, ...WIN }], step: 2, text: '녹화 파일을 고르면 “별도 파일”이 선택됩니다 → [AI요약 시작]', label: L,
    note: { x: 860, y: 150, w: 480, html: '<div class="t">파일 고르기</div>Zoom 은 보통 <b>문서\\Zoom</b> 폴더에 저장됩니다. 다른 앱은 각 앱의 <b>녹화 설정</b>에서 저장 위치를 확인하세요.<br><br>음성 파일(m4a 등)을 고르면 더 빨리 올라갑니다. <b>3GB</b> 까지 올릴 수 있습니다.<br>다음부터는 마지막으로 고른 폴더가 열립니다.' },
  }, IMG('06-7b_separate-picked'));

  // 3) 업로드 목록
  const jobs = [
    { job_id: 1, file_name: '12월 고객사 화상회의', recording_created_at: '2026-12-12 14:00:00', is_uploading: false, separate_uploaded_at: '2026-12-12 15:02:10' },
    { job_id: 2, file_name: '프로젝트 점검 회의', recording_created_at: '2026-12-11 10:30:12', is_uploading: false },
  ];
  const ul = await app({
    file: 'pages/uploadList.html', w: 479, h: 470, autoSize: false,
    before: async (p) => { await p.evaluate((j) => window.__emit('upload-list-open', j), jobs); },
    hl: ['.separate-badge'], cursor: '.retry-btn',
  });
  await stage({
    wins: [{ shot: ul, x: 130, y: 130, scale: 1.3 }], step: 3, text: '앱 녹음 파일은 PC 에 남습니다 — 필요하면 업로드 리스트에서 [올리기]', label: L,
    note: { x: 790, y: 160, w: 520, html: '<div class="t">별도파일로 올림</div>별도 파일을 올려도 앱 녹음은 지우지 않습니다. 업로드 리스트에 <b>“별도파일로 올림”</b>으로 남습니다.<br><br>[올리기]를 누르면 앱 녹음도 올라가며, 회의록이 <b>하나 더</b> 만들어집니다. 필요 없으면 휴지통으로 삭제하세요.' },
  }, IMG('06-7c_separate-list'));

  gif([
    { file: IMG('06-7a_separate-choose'), sec: 4 },
    { file: IMG('06-7b_separate-picked'), sec: 4 },
    { file: IMG('06-7c_separate-list'), sec: 4 },
  ], GIF('06c_separate'));
  await close();
})().catch(async (e) => { console.error(e); await close(); process.exit(1); });
