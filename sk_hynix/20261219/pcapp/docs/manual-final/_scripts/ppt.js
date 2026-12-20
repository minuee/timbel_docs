// 운영판 매뉴얼 PPT (수정용) — 12-19
//   NODE_PATH=<pptxgenjs 가 설치된 node_modules> node docs/manual-final/_scripts/ppt.js
// 결과: docs/manual-final/SKHynixRecApp_설치사용안내_1.0.0.pptx
// 글자는 모두 PowerPoint 에서 고칠 수 있는 텍스트 상자·표. 사진은 img/ 의 PNG.
const path = require('path');
const pptxgen = require('pptxgenjs');

const DIR = path.resolve(__dirname, '..');
const IMG = (n) => path.join(DIR, 'img', `${n}.png`);
const OUT = path.join(DIR, 'SKHynixRecApp_설치사용안내_1.0.0.pptx');

const FONT = 'Malgun Gothic';
const NAVY = '1F2633';
const AMBER = 'F5A524';
const ORANGE = 'C2410C';
const MUTED = '5A6475';
const LINE = 'D3DBE8';
const TINT = 'EEF2F8';
const SOFT = 'F6F8FB';
const WARN_BG = 'FFF8EC';
const WARN_LINE = 'F1C27D';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
pres.title = 'SKHynixRecApp 설치·사용 안내 (운영판 1.0.0)';
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

// 내용 슬라이드 틀: 위 제목(번호 동그라미 + 제목), 아래 꼬리말·쪽 번호
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: 'FFFFFF' },
  objects: [
    { text: { text: 'SKHynixRecApp 설치·사용 안내 · 운영판 1.0.0', options: { x: 0.5, y: 7.05, w: 8, h: 0.3, fontFace: FONT, fontSize: 10, color: 'A0A8B6' } } },
  ],
  slideNumber: { x: 12.3, y: 7.05, w: 0.6, h: 0.3, fontFace: FONT, fontSize: 10, color: 'A0A8B6', align: 'right' },
  placeholders: [],
});
pres.defineSlideMaster({ title: 'DARK', background: { color: NAVY }, objects: [] });

const sec = (title) => pres.addSection({ title });
let currentSection = '';
function slide(sectionTitle, master = 'CONTENT') {
  if (sectionTitle !== currentSection) { sec(sectionTitle); currentSection = sectionTitle; }
  return pres.addSlide({ masterName: master, sectionTitle });
}

// 제목: 번호 동그라미 + 제목 글자
function heading(s, num, title) {
  let x = 0.5;
  if (num !== null && num !== undefined) {
    s.addShape(pres.shapes.OVAL, { x: 0.5, y: 0.45, w: 0.62, h: 0.62, fill: { color: AMBER }, line: { color: AMBER } });
    s.addText(String(num), { x: 0.5, y: 0.45, w: 0.62, h: 0.62, fontFace: FONT, fontSize: 20, bold: true, color: NAVY, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    x = 1.3;
  }
  s.addText(title, { x, y: 0.4, w: 11.5, h: 0.72, fontFace: FONT, fontSize: 30, bold: true, color: NAVY, valign: 'middle', margin: 0, isTextBox: true });
}

// 문단 목록. items: string 또는 [{text, options}] (굵게 등)
function bullets(s, items, opts) {
  const runs = [];
  items.forEach((it, i) => {
    const parts = Array.isArray(it) ? it : [{ text: it }];
    parts.forEach((p, j) => {
      const o = { ...(p.options || {}) };
      if (j === 0) { o.bullet = opts.numbered ? { type: 'number' } : true; o.paraSpaceAfter = 6; }
      if (j === parts.length - 1 && i < items.length - 1) o.breakLine = true;
      runs.push({ text: p.text, options: o });
    });
  });
  s.addText(runs, { fontFace: FONT, fontSize: opts.fontSize || 16, color: NAVY, valign: 'top', isTextBox: true, ...opts.box });
}
const B = (text) => ({ text, options: { bold: true } });
const O = (text) => ({ text, options: { bold: true, color: ORANGE } });
const T = (text) => ({ text });

function img(s, name, x, y, w, caption) {
  const h = w * (900 / 1440);
  s.addImage({ path: IMG(name), x, y, w, h, altText: caption || name });
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { type: 'none' }, line: { color: LINE, width: 0.75 } });
  if (caption) s.addText(caption, { x, y: y + h + 0.05, w, h: 0.35, fontFace: FONT, fontSize: 12, color: MUTED, margin: 0, isTextBox: true });
  return h;
}

function box(s, x, y, w, h, title, lines, tone = 'soft') {
  const fill = tone === 'warn' ? WARN_BG : tone === 'info' ? 'F1F7FF' : SOFT;
  const line = tone === 'warn' ? WARN_LINE : tone === 'info' ? 'B9D3F5' : LINE;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: { color: line, width: 1 } });
  if (title) s.addText(title, { x: x + 0.2, y: y + 0.12, w: w - 0.4, h: 0.4, fontFace: FONT, fontSize: 15, bold: true, color: NAVY, margin: 0, isTextBox: true });
  bullets(s, lines, { fontSize: 14, box: { x: x + 0.2, y: y + (title ? 0.55 : 0.15), w: w - 0.4, h: h - (title ? 0.65 : 0.3) } });
}

function table(s, header, rows, x, y, w, colW, fontSize = 13) {
  const hdr = header.map((t) => ({ text: t, options: { bold: true, fill: { color: TINT }, color: NAVY } }));
  const body = rows.map((r) => r.map((c) => (typeof c === 'string' ? { text: c } : c)));
  s.addTable([hdr, ...body], { x, y, w, colW, fontFace: FONT, fontSize, color: NAVY, border: { type: 'solid', color: LINE, pt: 0.75 }, valign: 'top', margin: 0.08 });
}

// ================= 1. 표지 =================
{
  const s = slide('표지', 'DARK');
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.8, y: 1.4, w: 2.0, h: 0.5, rectRadius: 0.25, fill: { color: AMBER }, line: { color: AMBER } });
  s.addText('운영판 1.0.0', { x: 0.8, y: 1.4, w: 2.0, h: 0.5, fontFace: FONT, fontSize: 16, bold: true, color: NAVY, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  s.addText('SKHynixRecApp (PC 녹음 앱)', { x: 0.8, y: 2.3, w: 11.5, h: 1.0, fontFace: FONT, fontSize: 44, bold: true, color: 'FFFFFF', margin: 0, isTextBox: true });
  s.addText('설치·사용 안내', { x: 0.8, y: 3.3, w: 11.5, h: 1.0, fontFace: FONT, fontSize: 44, bold: true, color: 'FFFFFF', margin: 0, isTextBox: true });
  s.addText('화상회의·대면 회의를 녹음해 AI 회의록 서버로 올리고, 결과는 AI 회의록 웹에서 확인합니다.', { x: 0.8, y: 4.6, w: 11.5, h: 0.6, fontFace: FONT, fontSize: 18, color: 'C9CFDB', margin: 0, isTextBox: true });
  s.addText('2026-12 · AI 회의록', { x: 0.8, y: 6.4, w: 6, h: 0.4, fontFace: FONT, fontSize: 14, color: 'C9CFDB', margin: 0, isTextBox: true });
}

// ================= 2. 한눈에 =================
{
  const s = slide('개요');
  heading(s, null, '한눈에 보기');
  const steps = ['AM-Tray 설치', '앱 설치', '로그인', '마이크 테스트', '녹음', '업로드', '웹에서 확인'];
  const sw = 1.58, gap = 0.17;
  steps.forEach((t, i) => {
    const x = 0.5 + i * (sw + gap);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.45, w: sw, h: 0.62, rectRadius: 0.08, fill: { color: TINT }, line: { color: LINE } });
    s.addText(t, { x, y: 1.45, w: sw, h: 0.62, fontFace: FONT, fontSize: 14, color: NAVY, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  });
  const cards = [
    ['3시간', '한 번에 녹음할 수 있는 최대 시간. 3시간이 되면 자동으로 끝나고 업로드를 묻습니다.'],
    ['5GB', 'PC 저장 공간이 5GB 보다 적으면 녹음을 시작할 수 없습니다.'],
    ['부서장 메일', '녹음을 시작하면 부서장에게 녹음 시작 안내 메일이 자동으로 갑니다.'],
  ];
  cards.forEach(([big, txt], i) => {
    const x = 0.5 + i * 4.15;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.5, w: 3.95, h: 2.0, rectRadius: 0.08, fill: { color: SOFT }, line: { color: LINE } });
    s.addText(big, { x: x + 0.25, y: 2.65, w: 3.5, h: 0.75, fontFace: FONT, fontSize: 32, bold: true, color: ORANGE, margin: 0, isTextBox: true });
    s.addText(txt, { x: x + 0.25, y: 3.45, w: 3.5, h: 0.95, fontFace: FONT, fontSize: 14, color: MUTED, margin: 0, valign: 'top', isTextBox: true });
  });
  box(s, 0.5, 4.85, 12.35, 1.95, '⚠ 녹음 전에', [
    [T('회의 참석자에게 '), B('녹음 동의'), T('를 받아 주세요.')],
    [T('처음 쓰기 전에 '), B('AI 회의록 웹에 한 번 로그인'), T('해 '), B('약관에 동의'), T('해 두어야 앱 로그인이 됩니다.')],
    [T('업로드가 끝날 때까지 '), B('앱을 끄지 마세요.'), T('  ·  필요 환경: Windows 10 / 11, 사내망, 마이크')],
  ], 'warn');
}

// ================= 3. AM-Tray 설치 =================
{
  const s = slide('설치');
  heading(s, 1, 'AM-Tray 설치');
  bullets(s, [
    [T('로그인은 사내 통합 SSO 프로그램 '), B('AM-Tray'), T(' 로 합니다. 이미 설치되어 있으면 건너뜁니다.')],
    [T('설치 파일이 없으면 앱을 실행했을 때 뜨는 안내에서 '), B('[설치 페이지로 이동]'), T(' 을 눌러 받습니다.')],
    [T('작업 표시줄 오른쪽 아래(알림 영역)에 '), B('AM-Tray 아이콘'), T('(파란 동그라미 안의 흰 "A")이 생깁니다. 안 보이면 ^ (숨겨진 아이콘)을 눌러 봅니다.')],
    [T('AM-Tray 에 사내 계정으로 '), B('로그인'), T('해 두면 앱이 '), B('자동으로 로그인'), T('됩니다.')],
  ], { fontSize: 15, box: { x: 0.5, y: 1.4, w: 5.3, h: 3.4 } });
  img(s, '02-1_amtray-icon', 0.5, 4.75, 2.8, '알림 영역의 AM-Tray 아이콘 (예시)');
  img(s, '02-7_amtray-install', 6.1, 1.4, 6.75, 'AM-Tray 가 없을 때 — 설치 안내 → 설치 페이지');
}

// ================= 4. 앱 설치 =================
{
  const s = slide('설치');
  heading(s, 2, '앱 설치');
  const steps = [
    ['설치 파일 실행', 'SKHynixRecApp-Setup-1.0.0.exe 를 실행합니다.'],
    ['경고가 뜨면', 'Windows SmartScreen·백신 경고가 뜨면 [추가 정보] → [실행].'],
    ['설치 완료', '설치 위치는 기본값 그대로. 바탕화면·시작 메뉴에 SKHynixRecApp 바로가기가 생깁니다.'],
  ];
  steps.forEach(([t, d], i) => {
    const x = 0.5 + i * 4.15;
    s.addShape(pres.shapes.OVAL, { x, y: 1.5, w: 0.6, h: 0.6, fill: { color: NAVY }, line: { color: NAVY } });
    s.addText(String(i + 1), { x, y: 1.5, w: 0.6, h: 0.6, fontFace: FONT, fontSize: 18, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    s.addText(t, { x: x + 0.75, y: 1.5, w: 3.2, h: 0.6, fontFace: FONT, fontSize: 18, bold: true, color: NAVY, valign: 'middle', margin: 0, isTextBox: true });
    s.addText(d, { x, y: 2.25, w: 3.9, h: 1.2, fontFace: FONT, fontSize: 15, color: MUTED, valign: 'top', margin: 0, isTextBox: true });
  });
  box(s, 0.5, 3.9, 12.35, 2.7, '알아 두기', [
    [T('앱은 '), B('한 번에 하나만'), T(' 실행됩니다. 이미 켜져 있으면 기존 창이 앞으로 나옵니다.')],
    [T('새 버전이 나오면 앱을 켤 때 '), B('자동으로 업데이트'), T('됩니다.')],
    [T('AI 회의록 웹의 '), B('[PC앱으로 녹음]'), T('으로도 앱을 열 수 있습니다. 브라우저가 "SKHynixRecApp 을(를) 여시겠습니까?" 하고 물으면 [열기].')],
  ], 'info');
}

// ================= 5. 로그인 =================
{
  const s = slide('로그인');
  heading(s, 3, '로그인');
  s.addText('로그인은 AM-Tray(사내 통합 SSO)로 합니다. 앱에서 아이디·비밀번호를 입력하지 않습니다.', { x: 0.5, y: 1.3, w: 12.3, h: 0.45, fontFace: FONT, fontSize: 16, color: NAVY, margin: 0, isTextBox: true });
  img(s, '02-2_auto-login', 0.5, 1.95, 6.0, 'AM-Tray 에 로그인되어 있으면 → 자동 로그인');
  img(s, '02-3_need-login', 6.85, 1.95, 6.0, 'AM-Tray 미로그인 → [AM-Tray 로그인] → 브라우저에서 로그인 → 자동으로 넘어감');
  s.addText('안 넘어가면 앱 창을 누르거나 [다시 확인]을 누릅니다.', { x: 0.5, y: 6.25, w: 12.3, h: 0.4, fontFace: FONT, fontSize: 14, color: MUTED, margin: 0, isTextBox: true });
}

// ================= 6. 로그인 안내 =================
{
  const s = slide('로그인');
  heading(s, 3, '로그인 — 이런 안내가 뜨면');
  table(s, ['안내', '하는 일'], [
    ['AM-Tray 설치 필요', '1장대로 AM-Tray 를 설치·로그인한 뒤 앱을 다시 실행'],
    ['약관 동의 안내', '안내의 링크(AI 회의록 웹)에서 약관에 동의한 뒤 다시 로그인'],
    ['시스템 접근 불가 · 이용 제한 (서버 문구)', '[확인]을 누르면 브라우저에 안내 페이지가 열림 → 권한을 받은 뒤 다시 시도. 영어 화면이어도 문구는 한국어로 보일 수 있음'],
    ['접근 권한 없음 등 (코드 표시)', '화면의 문구와 코드를 적어 문의'],
    ['다른 사용자로 AM-Tray 로그인됨 / AM-Tray 로그아웃됨', '안내에 따라 앱에서도 로그아웃 → 다시 로그인'],
    ['로그인 뒤 브라우저에 알 수 없는 글자가 보임', '그 브라우저 창은 닫아도 됩니다. 앱은 자동으로 넘어갑니다'],
    ['로그인이 만료되었습니다', '[다시 로그인]. 녹음 중이면 녹음은 끊기지 않고, 끝난 뒤 안내'],
  ], 0.5, 1.4, 12.35, [4.3, 8.05], 14);
}

// ================= 7. 녹음 준비 =================
{
  const s = slide('녹음 준비');
  heading(s, 4, '녹음 준비 (마이크 테스트)');
  bullets(s, [
    [B('녹음 대상'), T('을 고릅니다. 처음에는 '), B('내 목소리 + 회의 소리'), T('.')],
    [T('마이크·출력 장치를 확인합니다. '), B('파란 막대'), T(' = 마이크(내 목소리), '), B('노란 막대'), T(' = PC 소리(상대방). 막대가 움직이면 정상.')],
    [T('"녹음 전 확인해주세요."를 읽고 '), B('[위 내용을 확인했습니다.]'), T(' 체크 → 빨간 '), B('녹음 버튼'), T('.')],
    [T('위쪽 '), B('핀 아이콘'), T(' = 항상 위, '), B('[X]'), T(' = 앱 종료("종료할까요?" 확인 창).')],
  ], { numbered: true, box: { x: 0.5, y: 1.4, w: 4.9, h: 5.3 } });
  img(s, '03-1_mic-test', 5.7, 1.4, 7.15, '마이크 테스트 화면');
}

// ================= 8. 녹음 시작 =================
{
  const s = slide('녹음 준비');
  heading(s, 4, '체크하고 녹음 시작');
  img(s, '03-2_agree-start', 0.5, 1.4, 6.0, '체크하면 녹음 버튼이 켜짐 → 눌러서 녹음 시작');
  img(s, '03-5_close-confirm', 6.85, 1.4, 6.0, '[X] → "종료할까요?" — 실수로 닫히지 않게 한 번 더 묻습니다');
  box(s, 0.5, 5.6, 12.35, 1.2, null, [
    [T('녹음을 시작하면 '), B('부서장에게 녹음 시작 안내 메일'), T('이 자동으로 갑니다. 참석자에게 녹음 동의를 받아 주세요.')],
  ], 'warn');
}

// ================= 9. 녹음 대상 =================
{
  const s = slide('녹음 대상');
  heading(s, 5, '녹음 대상 고르기');
  table(s, ['녹음 대상', '녹음되는 소리', '알맞은 회의'], [
    [{ text: '내 목소리 + 회의 소리 (기본)', options: { bold: true } }, '마이크(내 목소리) + PC 에서 나오는 소리(상대방)', '화상회의 (Teams·Zoom·Webex 등)'],
    [{ text: '회의 소리만 (상대방)', options: { bold: true } }, 'PC 에서 나오는 소리만 — 내 목소리는 빠집니다', '상대방 발표만 들을 때'],
    [{ text: '내 목소리만', options: { bold: true } }, '마이크 소리만', '회의실 대면 회의'],
  ], 0.5, 1.4, 6.6, [2.2, 2.6, 1.8], 13);
  s.addText('※ "회의 소리만"도 마이크는 연결되어 있어야 합니다(녹음 시간 맞춤용). 회의 앱 소리가 이 PC 스피커(출력 장치)로 나오고 있어야 녹음됩니다.', { x: 0.5, y: 4.4, w: 6.6, h: 1.0, fontFace: FONT, fontSize: 13, color: MUTED, margin: 0, valign: 'top', isTextBox: true });
  img(s, '04-1_mode-mic-plus-system', 7.4, 1.4, 5.45, '녹음 대상을 고르면 아래에 설명이 나옵니다');
}

// ================= 10. 시작할 수 없을 때 =================
{
  const s = slide('녹음 대상');
  heading(s, 5, '녹음을 시작할 수 없을 때');
  img(s, '03-3_mic-privacy', 0.5, 1.4, 6.0, null);
  s.addText([B('마이크 접근이 꺼져 있음'), T(' — 체크가 흐려지고 눌리지 않습니다. [Windows 설정 열기] → "마이크 액세스"·"데스크톱 앱이 마이크에 액세스하도록 허용"을 켜고 앱으로 돌아오면 됩니다.')],
    { x: 0.5, y: 5.25, w: 6.0, h: 1.5, fontFace: FONT, fontSize: 14, color: NAVY, valign: 'top', margin: 0, isTextBox: true });
  img(s, '03-4_disk-blocked', 6.85, 1.4, 6.0, null);
  s.addText([B('저장 공간 부족'), T(' — 남은 공간이 5GB 보다 적으면 시작할 수 없습니다. 파일을 정리해 5GB 이상 확보한 뒤 다시 누릅니다.')],
    { x: 6.85, y: 5.25, w: 6.0, h: 1.5, fontFace: FONT, fontSize: 14, color: NAVY, valign: 'top', margin: 0, isTextBox: true });
}

// ================= 11. 녹음 중 =================
{
  const s = slide('녹음 중');
  heading(s, 6, '녹음 중');
  table(s, ['기능', '방법'], [
    ['일시정지 / 다시 녹음', '가운데 버튼'],
    ['음소거', '마이크·스피커 아이콘'],
    ['항상 위', '오른쪽 위 핀 아이콘'],
    ['미니 모드', '오른쪽 위 축소 아이콘 → [확대]'],
    ['업로드 리스트', '오른쪽 위 파일 아이콘'],
    ['녹음 취소', '[녹음 취소] → 확인 (파일 삭제, 복구 불가)'],
  ], 0.5, 1.4, 5.3, [1.9, 3.4], 13);
  img(s, '05-1_recording', 6.1, 1.4, 6.75, '녹음 화면 — 진행 시간·남은 시간·소리 막대·파형');
}

// ================= 12. 녹음 중 알림 =================
{
  const s = slide('녹음 중');
  heading(s, 6, '녹음 중 알아 둘 것');
  bullets(s, [
    [T('최대 '), B('3시간'), T('. 3시간이 되면 자동으로 끝나고 업로드 여부를 묻습니다.')],
    [T('소리가 들어오지 않으면 안내 문구가 빨갛게 바뀝니다. 장치·음소거를 확인하세요.')],
    [T('녹음 중 저장 공간이 '), B('5GB 아래'), T('로 내려가면 한 번 안내합니다(녹음은 계속). 거의 없으면(50MB 미만) 녹음을 마칩니다.')],
    [T('마이크가 빠지면 안내 후 녹음을 마칩니다. 그때까지 녹음한 부분은 올릴 수 있습니다.')],
  ], { box: { x: 0.5, y: 1.4, w: 5.3, h: 5.3 } });
  img(s, '05-2_mini-mode', 6.1, 1.4, 6.75, '미니 모드 — 작게 띄워 두고 다른 작업');
}

// ================= 13. 종료와 업로드 =================
{
  const s = slide('업로드');
  heading(s, 7, '녹음 종료와 업로드');
  const w = 4.0;
  img(s, '06-1_complete', 0.5, 1.4, w, '① [녹음 종료] → 업로드 [확인]');
  img(s, '06-2_summarize', 0.5 + w + 0.17, 1.4, w, '② 제목·요약 언어·발화자 수·템플릿 → [AI요약 시작]');
  img(s, '06-3_upload-done', 0.5 + 2 * (w + 0.17), 1.4, w, '③ 완료 → 마이크 테스트 화면으로');
  box(s, 0.5, 4.5, 12.35, 2.2, null, [
    [T('업로드가 끝날 때까지 '), B('앱을 끄지 마세요.')],
    [T('끝나면 '), B('마이크 테스트 화면으로 돌아오고'), T(', 결과는 '), B('AI 회의록 웹'), T('에서 확인합니다.')],
    [T('제목을 비워 두면 녹음 일시로 자동 이름이 붙습니다.')],
  ], 'info');
}

// ================= 14. 업로드 실패·별도파일 =================
{
  const s = slide('업로드');
  heading(s, 7, '업로드 실패 · 별도파일 업로드');
  img(s, '06-4_upload-list', 0.5, 1.4, 6.0, null);
  s.addText([B('업로드에 실패했을 때'), T(' — 녹음 화면 오른쪽 위 파일 아이콘(업로드 리스트) → [재시도]. 실패한 녹음은 PC 에 남아 있습니다.')],
    { x: 0.5, y: 5.25, w: 6.0, h: 1.5, fontFace: FONT, fontSize: 14, color: NAVY, valign: 'top', margin: 0, isTextBox: true });
  img(s, '06-7b_separate-picked', 6.85, 1.4, 6.0, null);
  s.addText([B('"회의 소리만"으로 녹음했다면'), T(' — Zoom·Webex 등으로 녹화한 파일을 [별도 파일] → [별도파일업로드]로 골라 올릴 수 있습니다(3GB 까지). 앱 녹음은 PC 에 남습니다.')],
    { x: 6.85, y: 5.25, w: 6.0, h: 1.5, fontFace: FONT, fontSize: 14, color: NAVY, valign: 'top', margin: 0, isTextBox: true });
}

// ================= 15. 설정 메뉴 =================
{
  const s = slide('설정');
  heading(s, 8, '설정 메뉴 · 로그아웃');
  table(s, ['메뉴', '설명'], [
    ['항상 위', '켜기 / 끄기 (핀 아이콘과 같음)'],
    ['음소거', '마이크·회의 소리 한 번에 (녹음 화면만)'],
    ['언어', '한국어 / English'],
    ['장치 변경', '마이크 테스트 화면으로 (녹음 화면만)'],
    ['로그아웃', '이 앱에서만(AM-Tray 는 그대로). 다시 쓰려면 [로그인]'],
    ['버전 정보 / 앱 종료', '앱 종료는 "종료할까요?" 확인 뒤'],
  ], 0.5, 1.4, 5.6, [1.8, 3.8], 13);
  s.addText('※ 녹음 중에는 언어 변경·장치 변경·로그아웃을 할 수 없습니다. 업로드 중에는 로그아웃을 할 수 없습니다.', { x: 0.5, y: 5.6, w: 5.6, h: 0.9, fontFace: FONT, fontSize: 12, color: MUTED, margin: 0, valign: 'top', isTextBox: true });
  img(s, '07-2_mic-test-menu', 6.4, 1.4, 6.45, '화면 왼쪽 위 톱니바퀴 → 설정 메뉴');
}

// ================= 16. 문제 해결 =================
{
  const s = slide('문제 해결');
  heading(s, 9, '문제가 생기면');
  table(s, ['증상', '확인할 것'], [
    ['앱이 로그인되지 않음', 'AM-Tray 아이콘이 있고 로그인되어 있는지 · AI 회의록 웹에서 약관에 동의했는지'],
    ['"위 내용을 확인했습니다" 체크가 안 됨', 'Windows 마이크 접근이 꺼져 있음 → [Windows 설정 열기]'],
    ['녹음 버튼이 안 눌림', '마이크가 골라져 있는지, 체크했는지 · 저장 공간 5GB 이상인지'],
    ['파란 막대(마이크)가 안 움직임', '마이크 연결 · 다른 마이크 선택 · Windows 소리 설정에서 마이크 음소거'],
    ['노란 막대(회의 소리)가 안 움직임', '회의 앱 소리가 이 PC 스피커로 나오는지 · 출력 장치 선택'],
    ['내 목소리가 회의록에 없음', '녹음 대상이 "회의 소리만"이었는지 → "내 목소리 + 회의 소리"로'],
    ['업로드 실패', '네트워크 확인 후 업로드 리스트에서 [재시도]'],
  ], 0.5, 1.4, 12.35, [4.3, 8.05], 14);
}

// ================= 17. 문의 =================
{
  const s = slide('문의', 'DARK');
  s.addText('문의', { x: 0.8, y: 0.7, w: 11, h: 0.9, fontFace: FONT, fontSize: 36, bold: true, color: 'FFFFFF', margin: 0, isTextBox: true });
  s.addText('문의할 때 적어 주세요 — 날짜·시각 / 화면에 뜬 문구와 코드(예: 코드 503032) / 하던 일(로그인·녹음·업로드) / 앱 버전(설정 메뉴 → 버전 정보)', { x: 0.8, y: 1.7, w: 11.7, h: 0.9, fontFace: FONT, fontSize: 16, color: 'C9CFDB', margin: 0, valign: 'top', isTextBox: true });
  const rows = [['담당 부서·담당자', '(입력)'], ['연락처', '(입력)'], ['문의 게시판·링크', '(입력)'], ['AI 회의록 웹', 'https://aimeeting.skhynix.com/']];
  rows.forEach(([k, v], i) => {
    const y = 3.0 + i * 0.85;
    s.addText(k, { x: 0.8, y, w: 3.4, h: 0.65, fontFace: FONT, fontSize: 18, bold: true, color: AMBER, valign: 'middle', margin: 0, isTextBox: true });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.3, y, w: 8.2, h: 0.65, rectRadius: 0.06, fill: { color: '2A3242' }, line: { color: '3A4458' } });
    s.addText(v, { x: 4.5, y, w: 7.9, h: 0.65, fontFace: FONT, fontSize: 18, color: v === '(입력)' ? '8A94A6' : 'FFFFFF', valign: 'middle', margin: 0, isTextBox: true });
  });
  s.addText('화면 사진은 예시이며 이름·장치 이름·회의명은 예시 값입니다.', { x: 0.8, y: 6.7, w: 11, h: 0.4, fontFace: FONT, fontSize: 12, color: '8A94A6', margin: 0, isTextBox: true });
}

pres.writeFile({ fileName: OUT }).then(() => console.log('PPT →', OUT));
