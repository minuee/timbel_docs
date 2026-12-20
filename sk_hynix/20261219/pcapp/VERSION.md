# 배포 이력

앱을 빌드해서 배포할 때마다 한 줄씩 추가한다.

- 앱 버전은 `package.json` 의 `version`. 빌드 전에 올린다(설치 파일 이름·자동 업데이트 비교에 쓰인다).
- 자세한 변경 내용·회사 확인 결과는 `docs/update_YYYYMMDD.md`.
- "헬퍼" 칸 = 함께 들어간 녹음 헬퍼(AudioHelper.exe) 버전. 헬퍼 자체 이력은 `HELPER_VERSION.md`.

| 버전 | 배포일 | 내용 | 헬퍼 | 관련 문서 |
|---|---|---|---|---|
| 0.0.1 | | 최초 배포 | | |
| 0.0.2 | | 시스템 사운드 적용 — 시스템 소리 파형·무음 경고 기준 조정 | 0.4.3 | `docs/update_20261019.md` ① |
| 0.0.3 | | 다국어 적용 — 한국어/English/日本語/简体中文 (옵션 `MULTI_LANG_ENABLED`) | 0.4.3 | `docs/update_20261019.md` ② |
| 0.0.4 | | 세션 유지 적용 — 로그인 유지 (옵션 `SESSION_PERSIST_ENABLED`), 녹음 이름 `A.Biz_p_rec_` | 0.4.3 | `docs/update_20261021.md` |
| 0.0.5 | | 약관 동의 확인 적용 — 미동의 시 로그아웃 + 안내 팝업 (옵션 `TERMS_CHECK_ENABLED`), 테스트 로그인도 로그인 유지 | 0.4.3 | `docs/update_20261022.md` |
| 0.0.6 | | 요약 언어 일본어(`ja`)·중국어(`zh`) 추가, `timblo-App-OS` 헤더 OS 자동 (`AOS-WINDOWS` / `IOS-MAC` / `AOS-ETC`) | 0.4.3 | `docs/update_20261023.md` |
| 0.0.7 | | 약관 미동의 팝업에 재동의 안내 문구, 로그인 화면 [시스템 로그인] 버튼(화면만, 옵션 `SYSTEM_LOGIN_ENABLED`) | 0.4.3 | `docs/update_20261030.md` |
| 0.0.8 | | API 요청 헤더·로그에 `x-device-timezone`/`timezone` 추가 (PC 시간대, 예: `Asia/Seoul`), 업로드 누락 조각만 자동 재전송·유실 안내·실패 시 파일 보존, 사용자에게 보이는 이름 `SKHynixRecApp`(설치 파일 `SKHynixRecApp-Setup-<버전>.exe` + `-latest.exe`, exe 파일 설명, 설치 화면) | 0.4.3 | `docs/update_20261102.md` |
| 0.0.9 | | 화면 언어 한국어·English 두 개로(기본 켬), AI회의록 권한 없음 안내 팝업 → [확인] 앱 종료(권한 확인 API 는 준비 중, 옵션 `ACCESS_CHECK_*`), 녹음 중 미니(축소) 모드 | 0.4.3 | `docs/update_20261109.md` |
| 0.0.10 | | 미니 모드 [확대] 후 파동이 빈 화면부터 다시 차오르던 것 수정 (미니 동안 파동 보관), 시스템 로그인(AM-Tray) 연동 뼈대 — AmHelper.exe·흉내 모드(기본 꺼짐, 옵션 `AMTRAY_*`) | 0.4.3 | `docs/update_20261110.md` |
| 0.0.11 | | 시스템 로그인(AM-Tray) DLL 호출을 AmHelper.exe(C++) → koffi(앱이 별도 작업 프로세스에서 바로 부름)로 변경, DLL 함수 모양 두 방식 선택(옵션 `AMTRAY_DLL_SIGNATURE`), 응답코드 공백 = 509090 처리 | 0.4.3 | `docs/update_20261112.md` |
| 0.0.12 | | 설정 개발/운영 분리 — `app.config.json` 의 `APP_ENV`(dev/prod) + `dev`·`prod` 묶음(URL·SSO 값), 빌드 명령 `build:dev` / `build:prod` | 0.4.3 | `docs/update_20261113.md` |
| 0.0.13 | | 시스템 로그인(AM-Tray) DLL 함수 모양을 C++ 매뉴얼대로 확정 — `Init` → `GetSystemToken`(BOOL + 응답코드), `IsLoginIT`·`CheckLoginUserIT` 추가, DLL 이름 `AmInterface_RT_X64.dll`, 옵션 `AMTRAY_DLL_SIGNATURE`·`AMTRAY_DLL_WIDE` 없앰 → `AMTRAY_DLL_INIT` | 0.4.3 | `docs/update_20261116.md` |
| 0.0.14 | | 시스템 로그인(AM-Tray) 확정값(sid `AIMEETINGdev`/`AIMEETING`, systemID `AIMEETING`, ssoKey `_NF`, 설치 페이지) — 이제 [시스템 로그인]이 DLL 을 부름, 매뉴얼 응답코드 표대로 팝업(설치 안내·접근 불가·SSO 실패), 로그인 뒤 AM-Tray 확인(창 활성화·녹음 전 IsLoginIT, 다른 사용자 CheckLoginUserIT), DLL version 버퍼 64·Init 201011 수정, 인가토큰을 사용자 토큰으로 바로 사용(`AMTRAY_TOKEN_MODE: direct`, `/me` 확인)·토큰 모양 로그, 시작 로그 `appEnvSource`·`packaged`, 빌드 exe 이름 바꾸기 재시도 | 0.4.3 | `docs/update_20261117.md` |
| 0.0.15 | | 메인 창 제목 `SKHynix AIMM` 고정, AM-Tray DLL 을 본체 프로세스에서 부르는 시험 스위치(`AMTRAY_DLL_PROCESS`, 기본 꺼짐), 예전 로그인(사번·MyAccess) 삭제 — 로그인은 시스템 로그인·테스트 로그인만 | 0.4.3 | `docs/update_20261118.md` |
| 0.0.16 | | 시스템 로그인 접근 불가(503031~503034·503036) 때 앱을 끄지 않음(팝업 뒤 로그인 화면), AM 로그인 창 뒤 앱으로 돌아오면 토큰 다시 요청, 녹음 전 사용자 확인(CheckLoginUserIT), 502052 [다시 시도], DLL 로드 실패(500001·500003) 설치 안내, `app.config.json` 회사 실제 값(개발 aimeetingdev / 운영 aimeeting, 운영 설치 주소 install.do, 로그인 화면 ver2) | 0.4.3 | `docs/update_20261119.md` |
| 0.0.17 | | 인증 API 인계문서(11-24) 반영 — 요청 헤더 `timblo-App-OS` 만(모바일 판정 방지, HMP 약관 확인은 4개 그대로), 토큰 헤더 `Authorization: Bearer` + `X-Timblo-Token` 함께, 서버 로그아웃(`DELETE /api/auth/logout`, 옵션 `LOGOUT_PATH`·`LOGOUT_METHOD`), 갱신 거절(529·530·531) 시 AM-Tray 로 조용히 재로그인 → 실패 시 만료 팝업(녹음 중엔 화면 유지), 시스템 로그인 뒤 HMP 약관 재확인 제거(로그인 API 가 확인), `AMTRAY_LOGIN_PATH` `/api/auth/sso/amtray`, 녹음 대상 "내 목소리 + 회의 소리" 제거(기본 "회의 소리만"), 마이크 테스트 창 아래 잘림 수정, 일본어·중국어 문구 파일 채움 | 0.4.3 | `docs/update_20261128.md` |
| 0.0.18 | | 일반 API 헤더를 0.0.16 으로 되돌림(Bearer 만 + 앱 헤더 4개, 스위치 `API_TOKEN_HEADER`·`API_APP_HEADERS` — 인증서버 로그인·갱신·로그아웃은 인계문서대로), 시스템 로그인 뒤 일반 API 주소 = `DEFAULT_API_BASE_URL`(갱신·로그아웃은 로그인 주소), 백엔드 토큰 전체·JWT 확인 로그(`LOG_FULL_TOKEN`, dev 만 true), 설정 메뉴 로그아웃 뒤 자동 로그인 한 번 건너뜀("로그아웃되었습니다" + [로그인]), API 실패 로그에 주소·헤더 이름·응답 앞부분, AM-Tray 로그인 창 뒤 5초마다 토큰 확인(최대 5분, `AMTRAY_LOGIN_POLL_MS`) | 0.4.3 | `docs/update_20261130.md` |
| 0.0.19 | | 시스템 로그인 DLL 을 설치본 `resources\amtray` 에 넣음(`extraResources`, app.asar 안 경로는 안 씀) + Windows 빌드 때 DLL 없으면 빌드 멈춤, 마이크 테스트 화면에 설정(톱니바퀴) 메뉴(언어·항상 위·로그아웃·버전 정보·앱 종료) — 아래쪽 언어 상자 없앰 | 0.4.3 | `docs/update_20261201.md` |
| 0.0.20 | | 녹음 대상 "내 목소리 + 회의 소리" 다시 추가하고 **기본값**으로(나+상대방 같이 녹음), 예전에 "회의 소리만"을 저장한 PC 도 한 번만 새 기본값으로 옮김 | 0.4.3 | `docs/update_20261204.md` |
| 0.0.21 | | 완료 알림 제목에 앱 이름(SKHynixRecApp) 나오게(레지스트리 등록), 장치 변경 뒤 첫 화면 스크롤 없앰(창을 위로), 저장 공간 정책 — 녹음 폴더 드라이브 5GB 미만이면 녹음 시작 불가·녹음 중 5GB 아래면 안내 1회(옵션 `DISK_MIN_FREE_GB`), 500MB 경고 5초마다 뜨던 것 없앰, 50MB 미만 종료 문구 수정, **헬퍼** 마이크 자동 음량(작은 목소리 키움, 소음 보호)·에코 제거 기본 끔(옵션 `AEC_ENABLED`, `MIC_AGC_*`), 마이크 막대 기준 낮춤, 시험용 원본 저장(`HELPER_DEBUG_FILES`) | **0.4.4** | `docs/update_20261206.md` |
| 0.0.22 | | 로그인 차단·이용 제한 안내 — 로그인 응답 `data` 에 `redirectUrl`·`errorMessage` 가 오면(바깥 httpCode 200 이어도) 로그인하지 않고 서버 문구를 그대로 팝업(영어 화면도) → [확인] 시 `redirectUrl` 을 브라우저로 열고 로그인 화면에 남음(앱 종료 안 함), 녹음 중 재로그인 때는 팝업 없이 만료 처리, 응답 httpCode 가 문자열이어도 비교 | 0.4.4 | `docs/update_20261209.md` |
| 0.0.23 | | 별도파일 업로드 — "회의 소리만" 녹음일 때 업로드 창에서 [앱 녹음 파일] / [별도 파일](Zoom·Webex 등 녹화 파일) 선택, 별도 파일은 웹 파일 업로드와 같은 `/api/contents/upload` 로(권한 상관없음, 템플릿 id), 3GB 초과·저장 중 파일 막음, 우리 녹음은 PC 에 남고 업로드 목록에 "별도파일로 올림" + [올리기] (옵션 `SEPARATE_UPLOAD_*`) | 0.4.4 | `docs/update_20261212.md` |
| 0.0.24 | | 웹에서 앱 열 때 브라우저 확인 창 이름을 SKHynixRecApp 으로 — exe 파일 이름 SKHynixRecApp.exe(`win.executableName`, 새 설치만 폴더 SKHynixRecApp·업데이트는 예전 폴더 그대로), 앱 켤 때 Windows 가 기억한 예전 이름(MuiCache) 지우고 앱 주소 등록에 FriendlyAppName 적음(HKCU) | 0.4.4 | `docs/update_20261216.md` |
| 0.0.25 | | 녹음이 끝난 뒤(업로드 성공·실패 상관없이) 녹음 화면 [녹음] 버튼이 무반응이던 것 수정 — 0.0.21(12-06) 저장 공간 확인을 넣을 때 시작 함수가 다른 함수 안에 잘못 들어가 있었음 | 0.4.4 | `docs/update_20261217.md` |
| 0.0.26 | | 녹음 화면 오른쪽 위 종료 [X](녹음 중이 아닐 때만), 숨기기 [-] 버튼 끄기(옵션 `MINIMIZE_BUTTON_ENABLED`, 기본 숨김), Windows 마이크 접근이 꺼져 있으면 녹음 시작 막고 [Windows 설정 열기] 안내, 녹음 끝에 마이크 소리 들어왔는지 로그(`mic_signal_summary`), 녹음 뒤 업로드 성공하면 마이크 테스트 화면으로 이동 | 0.4.4 | `docs/update_20261218.md` |
| 0.0.27 | | 마이크 테스트 화면 [녹음] 빠르게(마이크 접근은 화면 열 때·창으로 돌아올 때 미리 확인, 꺼져 있으면 동의 체크 막음, 테스트 멈춤과 AM-Tray 확인 동시), [X] 누르면 "종료할까요?" 확인 창, 제목줄 "항상 위" 아이콘, 녹음 버튼 손 모양 커서, 업로드 완료 문구 "이동했습니다", 로그 정리(헬퍼 켜지기 전 버전 질문 에러 없앰·문서 폴더 못 얻은 이유·템플릿 빈 목록 때 언제·응답 모양) | 0.4.4 | `docs/update_20261219.md` |
