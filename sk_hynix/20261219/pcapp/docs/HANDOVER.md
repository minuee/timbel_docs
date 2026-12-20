# PC 녹음 앱 (SKHynixRecApp) 인수인계

> 2026-12-19 기준 · 운영판 **1.0.0** · 녹음 헬퍼 **0.4.4**
> 이 문서는 처음 여는 문서다. 자세한 내용은 아래 링크된 문서와 소스를 따른다.
> 근거가 서로 다르면 **현재 소스 > 최신 문서 > 옛 문서** 순서로 믿는다.

---

## 1. 한눈에

화상회의·대면 회의를 PC에서 녹음해 **AI 회의록 서버**로 올리는 Windows 데스크톱 앱. 올린 녹음은 서버에서 음성 인식·요약을 거쳐 **AI 회의록 웹**에서 본다.

| 구성 | 기술 | 위치 |
|---|---|---|
| 앱 본체 | Electron 38 (Node) + HTML/JS 화면 | `src/main`, `src/renderer` |
| 녹음 헬퍼 | C++ (WASAPI 캡처, WebRTC AEC/AGC) — `AudioHelper.exe`, 앱과 stdin/stdout JSON 으로 통신 | `src/helpers/windows` |
| 로그인 | 사내 SSO 에이전트 **AM-Tray** 의 DLL 을 koffi 로 호출 → 받은 토큰으로 서버 로그인 | `src/main/services/amTray*.js`, DLL `src/helpers/windows/amtray/bin` |
| 로컬 저장 | SQLite (녹음·업로드 대기열) | `src/main/db` |
| 로그 서버 | 앱 로그를 받아 파일로 남기는 작은 Node 서버(도커) | `docs/과거참고용/logserver` |

이름: 사용자에게 보이는 이름은 **SKHynixRecApp**(창 제목·설치 파일·exe·브라우저 확인 창), 내부 이름(`package.json` name/productName, 앱 주소 프로토콜)은 **timbloRecApp**.

---

## 2. 처음 30분

```bash
npm install          # 의존성
npm start            # 실행 (electron .)
npm run dev          # 파일 바뀌면 다시 켜짐 (electronmon)
npm run build:dev    # 개발 서버용 설치 파일
npm run build:prod   # 운영 서버용 설치 파일  → dist/SKHynixRecApp-Setup-<버전>.exe
```

- **버전**: 빌드 전에 `package.json` 의 `version` 을 올린다(설치 파일 이름·자동 업데이트 비교에 쓰임). 운영은 1.0.0 부터.
- **헬퍼 빌드** (Windows, C++ 을 고쳤을 때만): 앱·헬퍼를 완전히 끄고 PowerShell 에서 `cd src/helpers/windows` → `.\build.bat` → `AudioHelper.exe` 가 생기면 앱 빌드. 자세한 순서·문제 해결은 `docs/과거참고용/update_20261206.md` 부록 A.
  - 헬퍼를 고치면 `src/helpers/windows/versioninfo.h` 버전을 올리고 `HELPER_VERSION.md` 에 한 줄. 앱 설정 메뉴 → 버전 정보에서 바뀐 버전이 보이면 새 헬퍼가 들어간 것.
- **AM-Tray DLL** 은 설치본의 `resources\amtray` 로 들어간다(`package.json` extraResources). Windows 빌드 때 DLL 이 없으면 빌드가 멈춘다.
- 운영 대상은 Windows. Mac 에서도 화면 개발·실행은 되지만 AM-Tray 로그인은 Windows 에서만 동작한다(`src/helpers/macos` 는 예전 Mac 헬퍼).

---

## 3. 코드 지도

```
src/
  config/app.config.json      모든 설정 (4장)
  main/                       Electron 메인 프로세스
    main.js                   시작점: 창, IPC 대부분, 업로드, 녹음 명령 중계
    preload.js                화면에 여는 API (window.electronAPI / authAPI / …)
    audioHelperManager.js     헬퍼 프로세스 실행·명령·이벤트
    recordingDir.js           녹음 저장 위치 (문서\SKHynixRecApp, 안 되면 C:\SKHynixRecApp)
    micPrivacy.js             Windows 마이크 접근 설정(레지스트리) 확인
    logger.js                 로컬 로그 + 로그 서버 전송(services/logShipper.js)
    ipc/handleAuth.js         로그인·로그아웃·AM-Tray 확인·약관/권한 확인 흐름
    services/
      apiEndpoints.js         서버 API 주소·응답 필드 이름 (여기만 고치면 되게)
      apiService.js           axios: 헤더, 토큰, 401 → 갱신 후 재시도
      authService.js          토큰·세션
      amTrayService.js …      AM-Tray DLL 호출 (별도 작업 프로세스 amTrayWorker.js)
      templateService.js      요약 템플릿 목록
      separateUpload.js       별도파일 업로드
      updateService.js        자동 업데이트 (electron-updater, generic)
    db/                       SQLite (recordings, jobs …)
    windows/                  팝업·요약(업로드) 창·업로드 리스트 창
  renderer/
    pages/loginV2.html        로그인 화면 (AM-Tray)
    index.html / index.js     마이크 테스트 화면 (+ scripts/micTestSettings.js 설정 메뉴)
    pages/recordingWindow.html + scripts/recording.js   녹음 화면
    pages/summarizeWindow.html  "AI 요약 준비하기"(업로드 설정)
    pages/popupWindow.html    공용 팝업 (type 으로 종류 구분)
  locales/ko|en|ja|zh-CN.json 화면 문구 — 고칠 때 4개 다 (화면엔 ko/en 만 켬)
  helpers/windows/            C++ 녹음 헬퍼
scripts/                      빌드 보조 (build-env.js, afterSign.js: exe 설명 등)
```

더 깊게: `docs/과거참고용/project-analysis/` 00~08 (기술 구성, IPC, 화면 흐름, 헬퍼, 인증, 저장·업로드, 로그·업데이트).

---

## 4. 설정 — `src/config/app.config.json`

- `APP_ENV` = `dev` / `prod`. 아래 `dev`·`prod` 묶음의 값(서버 주소, AM-Tray sid·ssoKey 등)이 바깥 공통 값보다 우선. `build:dev` / `build:prod` 가 알아서 정한다.
- 항목마다 옆에 `_…설명` 키로 설명이 붙어 있다. 자주 보는 것:

| 키 | 뜻 |
|---|---|
| `DISK_MIN_FREE_GB` | 녹음 시작에 필요한 남은 공간 (5) |
| `AEC_ENABLED` / `MIC_AGC_*` | 에코 제거(기본 끔) / 마이크 자동 음량(기본 켬) |
| `ALERT_ON_RECORDING_START` | 녹음 시작 시 부서장 안내 메일 API 호출 |
| `MINIMIZE_BUTTON_ENABLED` | 숨기기[-] 버튼 (기본 숨김 — 고객 요청) |
| `SEPARATE_UPLOAD_*` | 별도파일 업로드 |
| `TERMS_CHECK_ENABLED` | 약관 동의 확인 |
| `MULTI_LANG_ENABLED` | 언어 메뉴 |
| `LOG_SERVER_*` / `UPDATE_*` | 로그 서버 / 자동 업데이트 |
| `AMTRAY_*` | AM-Tray 연동 값 |

- **테스트 스위치**(`AMTRAY_MOCK`, `ACCESS_CHECK_MOCK`, `HELPER_DEBUG_FILES` 등)는 빈 값 `""` 으로 두고, 시험할 때만 값을 넣는다. **빌드 전에 다시 `""`**.
- 환경 변수로도 덮어쓸 수 있다(예: `HELPER_DEBUG_FILES=true`).

---

## 5. 핵심 흐름

**로그인**
1. 앱 시작 → AM-Tray DLL 로 토큰 요청(`amTrayService`)
2. 토큰으로 서버 `/api/auth/sso/amtray` 로그인 → 앱 토큰(access/refresh) 받음. 서버가 약관·이용 제한도 판단(`redirectUrl`·`errorMessage` 가 오면 문구 팝업 + 브라우저)
3. 내 정보·워크스페이스 조회 → 권한 확인 → 템플릿 목록 미리 받기 → 마이크 테스트 화면
4. 이후 창 활성화·녹음 직전에 AM-Tray 로그인 상태 확인(로그아웃·다른 사용자면 앱도 로그아웃)
- 토큰 만료: 401 → refresh → 안 되면 AM-Tray 로 조용히 재로그인 → 그것도 안 되면 만료 팝업. **녹음 중에는 끊지 않는다**(녹음 끝난 뒤 안내).

**녹음**
1. 마이크 테스트 화면: 녹음 대상(3가지)·장치 선택, 헬퍼 `start_test` 로 소리 막대
2. [녹음] → 저장 공간(5GB)·마이크 접근(미리 확인해 둔 값)·AM-Tray 확인 → 녹음 화면
3. 헬퍼 `start` → `문서\SKHynixRecApp\recordings\{sessionId}\{sessionId}_N` 조각 파일로 저장
4. 최대 3시간, 장치 빠짐·공간 부족(50MB) 시 안전 종료

**업로드**
1. 녹음 종료 → "AI 요약 준비하기"(제목·요약 언어·발화자 수·템플릿)
2. `/api/contents/upload/encryption/files` 로 조각 업로드. 응답 본문의 `missingFiles` 가 있으면 빠진 조각만 최대 3번 다시 보냄
3. 성공 → PC 의 녹음 파일 삭제 → 마이크 테스트 화면으로. 실패 → 파일 보존, 업로드 리스트에서 [재시도]
4. "회의 소리만" 녹음은 대신 Zoom 등 녹화 파일을 `/api/contents/upload` 로 올릴 수 있음(별도파일)

**로그·업데이트**
- 로그: 로컬 파일 + 로그 서버(`LOG_SERVER_URL`)로 전송. 사번·이름·기기 ID·앱 버전이 같이 남는다. 문제 볼 때 `level: error/warn` 과 `message` 로 찾는다.
- 업데이트: `UPDATE_SERVER_URL` 폴더에 `latest.yml` + 설치 파일을 올리면 앱이 켤 때 받아 설치.

---

## 6. 정해진 정책 (바꾸기 전에 고객과 확인)

| 정책 | 내용 |
|---|---|
| 녹음 대상 | 내 목소리 + 회의 소리(기본) / 회의 소리만 / 내 목소리만. Zoom 등은 내 목소리를 스피커로 내보내지 않으므로 "회의 소리만"엔 내 목소리가 없다. 모든 모드에서 마이크 필수 |
| 저장 공간 | 시작 전 5GB 미만이면 막음, 녹음 중 5GB 아래면 안내 1회(계속), 50MB 미만이면 종료 |
| 마이크 접근 | Windows 마이크 접근이 꺼져 있으면 동의 체크를 막고 [Windows 설정 열기] 안내 (읽을 수 없으면 막지 않음) |
| 부서장 메일 | 녹음 시작마다 서버에 알림 → 서버가 부서장에게 메일 |
| 창 | 숨기기[-] 없음(앱이 늘 보여야 함), [X]·앱 종료는 확인 창, 녹음 중엔 [X] 숨김 |
| 업로드 완료 | 마이크 테스트 화면으로 돌아감 |
| 언어 | 화면 ko/en (문구 파일은 4개 언어 모두 유지), 요약 언어 4개 |

---

## 7. 배포 순서

1. `package.json` version 올리기 → `VERSION.md` 에 한 줄
2. `app.config.json` 테스트 스위치가 모두 `""` 인지 확인
3. (헬퍼를 고쳤으면) 헬퍼 빌드
4. `npm run build:prod` → `dist/` 의 설치 파일 + `latest.yml`
5. 업데이트 서버 폴더(`downpcapp`)에 올림 → 기존 사용자는 다음 실행 때 자동 업데이트
6. 로그 서버(바뀐 경우만): `docs/과거참고용/logserver` 의 README·`deploy/install.sh`

---

## 8. 남은 것·알아 둘 것

- 🔸 운영 로그 `templates_empty`(로그인 직후 템플릿이 빈 목록으로 옴) — 앱은 저장해 둔 목록으로 동작해 문제는 없음. 원인 확인용 로그(`where`, 응답 모양)를 넣어 두었으니 서버 쪽과 확인.
- 🔸 일부 회사 PC 는 Windows 가 문서 폴더 위치를 안 알려 줘 `C:\SKHynixRecApp` 에 저장된다(정상 동작). 로그 `recording_base_selected` 에 이유가 남는다.
- 운영 PC 에 **개발판 AM-Tray 가 같이 있으면** 로그인 오류(502011)가 난다 → 운영판만 남기고 재부팅.
- `docs/manual-quick` 은 옛 매뉴얼(사진 깨짐). 최신은 `docs/manual-final`.
