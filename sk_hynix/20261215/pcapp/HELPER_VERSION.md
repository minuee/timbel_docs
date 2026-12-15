# 녹음 헬퍼(AudioHelper.exe) 버전 이력

녹음 헬퍼 = 마이크·회의 소리를 받아 섞고 녹음 파일로 저장하는 C++ 프로그램(Windows `AudioHelper.exe`).
앱(`package.json` 버전, `VERSION.md`)과 **따로** 버전을 매긴다.

## 규칙

- 버전은 `src/helpers/windows/versioninfo.h` 의 `AUDIOHELPER_VERSION_MAJOR/MINOR/PATCH`.
- **헬퍼 소스(`src/helpers/windows/*.cpp`, `*.h`)를 바꾸면 PATCH 를 1 올리고 여기에 한 줄 추가**한다.
  (버전을 올려야 회사에서 새 exe 가 들어갔는지 화면으로 확인할 수 있다)
- 앱 `VERSION.md` 의 "헬퍼" 칸에는 그 앱 버전에 들어간 헬퍼 버전을 적는다.
- 헬퍼를 바꾼 반입 문서에는 빌드 방법(`docs/update_20261206.md` **부록 A**)을 다시 붙인다.
- 화면 확인: 마이크 테스트 화면 설정(톱니바퀴) → 버전 정보 → `헬퍼 v0.4.4 AEC`
  - `AEC` = 회사 PC `build.bat` 로 WebRTC 에코 제거를 넣어 빌드한 것. 없으면 WebRTC 없는 빌드(집 Mac `build-mingw.sh` 등) → 반입용 아님.
- 헬퍼 로그(`AudioHelper.log`)는 **WARN 이상만** 남는다. 회사에서 확인할 로그 줄은 WARN 으로 남긴다.
- Mac 헬퍼(`AudioHelper.app`, Swift)는 별도 소스다. 이 표는 Windows 헬퍼만 적는다.

## 이력

| 헬퍼 버전 | 날짜 | 바뀐 것 | 함께 나간 앱 버전 | 관련 문서 |
|---|---|---|---|---|
| 0.4.2 | 2025-10-31 (git) | Windows Helper 0.4.2 적용 (그 전 이력은 git 로그 참고). 버전 정보 화면 표시(`AEC` 표시 포함)는 10-15 반입분 | — | `docs/과거참고용/update_20261014.md`, `update_20261015.md` |
| 0.4.3 | 2026-10-19 | "회의 소리만" 모드 무음 판정을 시스템 소리 기준(0.003, 약 -50dBFS)으로 | 0.0.2 ~ 0.0.20 | `docs/과거참고용/update_20261019.md` ① |
| 0.4.4 | 2026-12-06 | 마이크 자동 음량(작은 목소리 최대 +18dB, 말 없을 땐 안 키움·키운 뒤 소음 상한 -40dBFS), 에코 제거 **기본 끔**, start 명령으로 에코 제거·자동 음량 설정 받기(`aec`, `mic_agc*`), 확인용 로그 `Audio options`·`Mic AGC`(WARN) | 0.0.21 | `docs/update_20261206.md` 5장·부록 A |
