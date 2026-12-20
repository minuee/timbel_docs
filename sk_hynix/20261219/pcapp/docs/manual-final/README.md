# 운영판(1.0.0) 사용자 매뉴얼 — 2026-12-19

| 파일 | 용도 |
|---|---|
| `SKHynixRecApp_설치사용안내_1.0.0.pdf` | 배포용 PDF (A4 9쪽). 문의처 칸은 "(입력)" 으로 비어 있음 |
| `SKHynixRecApp_설치사용안내_1.0.0.pptx` | **수정용** (16:9, 17장). 글자·표 모두 PowerPoint 에서 고칠 수 있음. 문의처는 마지막 장 |
| `pages/page-01.png` ~ `page-09.png` | PDF 각 쪽을 그대로 이미지로 (게시판용) |
| `manual.html` | PDF·이미지의 원본. 문의처는 9쪽 표의 `(입력)` 칸 |
| `img/` | 화면 사진 (1440x900) |

## 다시 만들기 (집 Mac)

```bash
# 사진 다시 찍기 (화면이 바뀌었을 때)
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node docs/manual-final/_scripts/final.js
# manual.html → PDF + 쪽 이미지 (넘치는 쪽이 있으면 OVERFLOW 로 알려 줌)
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node docs/manual-final/_scripts/build.js
# PPT (pptxgenjs 가 설치된 node_modules 를 NODE_PATH 로)
NODE_PATH=<pptxgenjs 위치>/node_modules node docs/manual-final/_scripts/ppt.js
```

- 촬영 도구(lib.js·mock.js·playwright-core)는 `docs/과거참고용/manual/_scripts` 것을 씀 (12-19 경로 찾기·운영판 흉내 추가).
- `manual.html` 에서 문의처를 채운 뒤 `build.js` 를 다시 돌리면 PDF·이미지에도 들어간다.

## 예전 매뉴얼과 바뀐 점 (12-12 `docs/manual-quick` → 운영판)

- 시범판·개발 서버 안내 삭제, 운영판 1.0.0 표기
- 녹음 대상 3가지(기본 "내 목소리 + 회의 소리"), "회의 소리만"도 마이크 필요
- 부서장 메일 안내, 저장 공간 5GB 규칙(시작 막힘·녹음 중 안내·50MB 종료)
- 마이크 테스트 화면: 톱니바퀴·핀(항상 위)·[X] 종료 확인, Windows 마이크 접근 꺼짐 → 체크 막힘 + [Windows 설정 열기]
- 업로드 완료 → 마이크 테스트 화면으로 돌아옴
- 로그인 안내 표에 이용 제한·다른 사용자/AM-Tray 로그아웃 추가, 문제 해결 표·문의 칸 추가
