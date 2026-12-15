# Nginx 점검 결과 분석 및 조치 (v1.4: 이미지 원본 비교 STEP 2-1 추가)

> **내일 순서:** ① 1-1장 STEP 1 → ② STEP 2-1 → 두 결과로 원인 판정(STEP 6) → ③ 3장 수정 적용

> 점검 도구: SolidStep / 기준: SK하이닉스_2026개정(260514)
> 미해결 9건: 링크 사용 금지, 경로 내 파일 접근 통제, 홈 디렉터리 쓰기 권한, 가상 디렉터리 삭제, WebDAV 비활성화, 에러 페이지 관리, 기본 페이지 변경, 보안 패치, 로그 디렉터리 권한
> 사진에 없던 항목(업로드/다운로드 용량 제한, 불필요한 프로토콜 제한)은 예외 또는 양호로 보고 제외

---

## 1. 가장 먼저 확인할 것: 점검한 대상이 우리 설정과 다릅니다

점검 결과에 나온 값과 사진의 `docker-compose` / `nginx-dev.conf`를 비교하면 맞지 않는 곳이 많습니다.

| 점검 결과에 나온 값 | 우리 설정(timblo-nginx) | 판단 |
|---|---|---|
| `/etc/nginx/nginx.conf` 크기 **644바이트**, 11월 19일 | `nginx-dev.conf`가 마운트됨 (SSL·헤더 설정 등으로 644바이트보다 훨씬 큼) | **다른 파일** (이미지에 들어 있는 기본 nginx.conf 크기와 비슷) |
| `/etc/nginx` 권한 **755** | compose `command`에서 시작할 때마다 `chmod 750 /etc/nginx` 실행 | 우리 컨테이너라면 750이어야 함 |
| `server_name _`, `listen 80`, `location /Z8qK0rLmW2/ { alias /usr/share/nginx/html/; }` | `server_name aimeetingdev.skhynix.com` (80은 301 리다이렉트만 함) | 사진의 conf에는 없는 서버 블록 |
| `/etc/nginx/conf.d/default.conf` 293바이트, 권한 664, **12월 15일 07:26** 수정 | compose에서 conf.d를 마운트하지 않음 | 점검 당일 아침에 만들어진 파일 |

**추가로 확인된 사실 (12/15 저녁)**
- 호스트(VM)에는 `/etc/nginx/nginx.conf`가 없고, nginx는 컨테이너로만 운영됨
- `/Z8qK0rLmW2/` location은 실제로 nginx-dev.conf 안에 있음 (단, alias는 없음)
- 아침에 9건을 모두 적용했고, `docker compose up -d`로 다시 올렸으며, 일부러 에러를 내서 nginx-dev.conf가 실제로 읽히는 것도 확인함

**결론(수정):** 처음에는 "다른 컨테이너를 점검했다"고 추정했지만, `/Z8qK0rLmW2/`가 우리 파일에 있으니 점검 도구가 nginx-dev.conf 내용을 읽은 것은 맞아 보입니다. 그런데 권한(755)·파일 크기(644바이트)·alias 유무가 지금 서버와 다르므로, **점검 도구가 가져간 정보가 현재 서버 상태와 다를 가능성**이 가장 큽니다 (수정 전 시점에 수집했거나, 수집 방식이 다름). 아래 **1-1. 검증 절차**로 확정하세요.

## 1-1. 검증 절차: 점검 결과와 실제 서버 상태 비교

> 목적: "설정을 잘못한 것"인지 "점검 도구가 옛날/다른 정보를 본 것"인지 가르기

### STEP 1. 지금 실제 값 확인
```bash
docker exec timblo-nginx sh -c '
  ls -ld /etc/nginx /var/log/nginx
  ls -l /etc/nginx/nginx.conf /etc/nginx/conf.d/
  grep -c disable_symlinks /etc/nginx/nginx.conf'
```

### STEP 2. 점검 결과의 [시스템현황]과 비교
| 점검 결과에 나온 값 | 지금 실제 값이 이렇게 나오면 → 점검 결과가 현재와 다름 |
|---|---|
| `/etc/nginx` = `drwxr-xr-x` (755), 11월 24일 | `drwxr-x---` (750) |
| `/var/log/nginx` = `drwxr-xr-x` (755) | 750 (조치를 했다면) |
| `nginx.conf` = `-rw-r--r--`, **644바이트, 11월 19일 19:17** | 크기·날짜가 다름 (nginx-dev.conf는 훨씬 큼) |
| `conf.d/default.conf` = `-rw-rw-r--`, 293바이트, 12월 15일 07:26 | 파일이 없거나 크기·날짜가 다름 |
| `disable_symlinks` 미발견 | 결과 숫자가 1 이상 |

### STEP 2-1. 점검 도구가 "이미지 원본"을 보고 있는지 확인
점검 결과의 `nginx.conf` 644바이트(11월 19일)·`/etc/nginx` 755는 nginx **이미지에 원래 들어 있던 파일** 값과 비슷합니다. 마운트·command 없이 이미지 원본만 띄워 비교합니다 (운영 컨테이너 영향 없음, 끝나면 자동 삭제).
```bash
docker run --rm --entrypoint sh nexus.skhynix.com:5000/library/nginx -c \
  'ls -ld /etc/nginx /var/log/nginx; ls -l /etc/nginx/nginx.conf /etc/nginx/conf.d/'
```
| 결과 | 의미 |
|---|---|
| 점검 결과와 **똑같음** (644바이트, 11월 19일, 755, default.conf 동일) | 점검 도구가 **실행 중인 컨테이너가 아니라 이미지 원본**의 권한·파일 정보를 보고 있음 → compose로 고친 내용(마운트·command)은 점검에 안 보임 |
| 점검 결과와 **다름** | 이미지 원본 문제 아님 → STEP 3부터 계속 |

**똑같이 나온 경우의 해결 방법 (택1)**
1. 보안 담당자에게 "실행 중인 컨테이너 기준으로 점검" 요청 (STEP 1·2-1 결과를 근거로 제출)
2. 설정과 권한을 **이미지 자체에 넣기**: 직접 만든 이미지를 nexus에 올리고 compose는 그 이미지를 사용
   ```dockerfile
   FROM nexus.skhynix.com:5000/library/nginx:<버전>
   COPY nginx-dev.conf /etc/nginx/nginx.conf
   COPY error/ /usr/share/nginx/html/
   RUN chmod 640 /etc/nginx/nginx.conf /etc/nginx/conf.d/*.conf \
    && chgrp nginx /etc/nginx && chmod 750 /etc/nginx \
    && chmod 750 /var/log/nginx
   ```
   ```bash
   docker build -t nexus.skhynix.com:5000/<프로젝트>/timblo-nginx:<날짜> .
   docker push nexus.skhynix.com:5000/<프로젝트>/timblo-nginx:<날짜>
   ```
   → compose의 `image`를 이 이미지로 바꾸고, `nginx-dev.conf`·`error/` 마운트 줄과 `command`의 chmod는 빼도 됨 (SSL 인증서·images·downpcapp 마운트는 유지)
   → 설정을 바꿀 때마다 이미지를 다시 빌드해야 하므로, 가능하면 1번(점검 방식 확인)을 먼저 시도

### STEP 3. 점검 수집 시점과 컨테이너 생성 시점 비교
```bash
docker inspect timblo-nginx --format 'Created={{.Created}}  Started={{.State.StartedAt}}'
```
- 시간은 UTC로 나옵니다 (**한국 시간 = +9시간**)
- 점검 데이터 수집 시각이 이 시각보다 **앞이면** → 수정 전 상태를 점검한 것

### STEP 4. 호스트 파일과 컨테이너가 보는 파일이 같은지
```bash
# compose 파일이 있는 폴더에서
ls -l nginx-dev.conf ; md5sum nginx-dev.conf
docker exec timblo-nginx sh -c 'ls -l /etc/nginx/nginx.conf; md5sum /etc/nginx/nginx.conf'
```
- 크기·md5가 같으면 정상
- 다르면 → 파일 하나만 마운트한 상태에서 vi 등으로 수정해 컨테이너가 예전 파일을 보는 상태 → `docker compose up -d --force-recreate nginx`

### STEP 5. 설정 블록 구조 확인
점검 결과의 `(1)SERVER(_)`에는 `error_page`가 없다고 나오지만, aimeetingdev 서버 2개에는 `error_page 404`가 있습니다. **server_name이 없는(또는 `_`인) 서버 블록이 따로 있는지** 확인합니다.
```bash
grep -nE 'server \{|server_name|listen|location|alias|root|include|error_page|index|disable_symlinks|dav_' nginx-dev.conf
docker exec timblo-nginx nginx -T 2>/dev/null | grep -n 'include'
```
- 결과에 `include /etc/nginx/conf.d/*.conf;`가 있으면 → 이미지 기본 `conf.d/default.conf`도 함께 읽히는 상태. include 줄을 지우거나 conf.d를 정리해야 함

### STEP 6. 판정과 다음 행동
| 비교 결과 | 의미 | 할 일 |
|---|---|---|
| 실제 값 ≠ 점검 결과 | 설정은 적용됐는데 점검이 옛날/다른 정보를 봄 | ① STEP 1~4 결과를 캡처해 증적으로 준비 ② 보안 담당자에게 **수집 시점**과 **수집 방식**(컨테이너 내부 / 이미지 / 다른 경로) 문의 ③ 재점검 요청 |
| 실제 값 = 점검 결과 | 적용이 덜 됨 | 2장의 항목별 조치를 해당 블록(STEP 5에서 찾은 서버/location)에 적용 → `nginx -t` → `docker compose up -d` → STEP 1 다시 확인 |
| STEP 2-1에서 이미지 원본 = 점검 결과 | 점검 도구가 이미지 원본을 봄 | STEP 2-1의 해결 방법 (점검 방식 확인 요청 또는 이미지에 설정 넣기) |
| STEP 4에서 md5 다름 | 컨테이너가 예전 파일을 봄 | `--force-recreate`로 컨테이너 재생성 후 STEP 1부터 다시 |

### 보안 담당자 문의 예시
> WEB 항목 9건을 12/15 오전에 조치하고 컨테이너를 재기동했습니다. 그런데 점검 결과의 시스템현황(/etc/nginx 755, nginx.conf 644바이트 등)이 현재 서버 상태(첨부 캡처)와 다릅니다. 점검 데이터의 수집 시각과 수집 방식(컨테이너 내부 파일 / 이미지 / 호스트 경로 중 어디를 보는지)을 알려주시고, 현재 상태 기준으로 재점검 부탁드립니다.

### (참고) 다른 컨테이너를 봤을 가능성 확인 명령
```bash
# 1) 실행 중인 모든 컨테이너
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'

# 2) 컨테이너마다 점검 결과와 같은 파일이 있는지 확인
for c in $(docker ps --format '{{.Names}}'); do
  echo "===== $c"
  docker exec "$c" sh -c '
    ls -ld /etc/nginx /var/log/nginx 2>/dev/null
    ls -l /etc/nginx/nginx.conf /etc/nginx/conf.d/ 2>/dev/null
    grep -rn "Z8qK0rLmW2" /etc/nginx 2>/dev/null' 
done

# 3) 호스트(VM)에도 nginx 설정이 남아 있는지
ls -ld /etc/nginx /var/log/nginx 2>/dev/null
sudo grep -rn "Z8qK0rLmW2" /etc/nginx 2>/dev/null
```
`Z8qK0rLmW2`가 timblo-nginx 외의 컨테이너에서도 나오면 그 컨테이너도 점검 대상일 수 있습니다. 보안 담당자에게 "점검 대상 컨테이너/경로가 무엇인지"도 같이 물어보는 게 가장 확실합니다.

> **Dockerfile은 만들 필요 없습니다.** 지금 구조(nexus nginx 이미지 + docker-compose + 호스트 파일 마운트) 그대로 아래 세 곳만 고칩니다.
> - **nginx-dev.conf**: ①④⑤⑥⑦
> - **docker-compose의 `command` / `image`**: ②③⑨ 권한, ⑧ 버전 태그
> - **호스트 파일 권한**: ② (`chmod 640 nginx-dev.conf`)
>
> **컨테이너 안에서 직접 chmod·vi로 고치면 컨테이너를 다시 만들 때 원래대로 돌아갑니다.** 반드시 compose 파일이나 호스트에서 마운트한 파일에 반영하세요.

---

## 2. 항목별 원인과 조치

### ① 웹 서비스 링크 사용 금지 (WEB-11)
- **원인:** `disable_symlinks` 설정이 없음 (기본값 off)
- **조치:** **http 블록에 한 번만** 넣으면 모든 server·location에 상속됨 (3-2 참고)
  ```nginx
  disable_symlinks on;
  ```
- 주의: 웹 루트 안에서 심볼릭 링크를 쓰고 있으면 해당 파일은 403이 됩니다. 적용 전에 `find <웹루트> -type l`로 확인

### ② 웹 서비스 경로 내 파일의 접근 통제
- **원인:** 설정 파일 권한
  - `conf.d/default.conf` = `664` (group 쓰기, other 읽기)
  - `nginx.conf` = `644` (other 읽기)
- **조치:** 두 파일 모두 **640** (other 권한 없음, group 쓰기 없음)
  - `nginx.conf` = 호스트의 `nginx-dev.conf`를 마운트한 것이므로 **호스트에서** 권한 변경 (마운트하면 호스트 파일 권한이 그대로 보임)
    ```bash
    chmod 640 nginx-dev.conf
    ```
  - `conf.d/default.conf` = 이미지에 원래 들어 있는 파일이므로 **compose의 command**에서 처리 (3-1 참고)
    ```sh
    chmod 640 /etc/nginx/conf.d/default.conf
    # 이 파일을 안 쓰는 게 확실하면 대신: rm -f /etc/nginx/conf.d/default.conf
    ```
    → 지우기 전에 nginx-dev.conf에 `include /etc/nginx/conf.d/*.conf;`가 있는지 확인 (있으면 실제로 읽히는 파일이니 내용부터 확인)
  - nginx는 root(master)가 설정을 읽으므로 640이어도 동작에 문제없음
  - 참고: 조치 방법의 `web.xml`은 Tomcat 가이드를 옮겨 적은 오타로 보입니다. nginx에서는 위 설정 파일이 대상입니다.

### ③ 홈 디렉터리 쓰기 권한 제거
- **원인:** `/etc/nginx` 디렉터리 = `755` (other 읽기·실행)
- **조치:** **750**. 지금 compose command에 이미 `chgrp nginx /etc/nginx && chmod 750 /etc/nginx`가 있으므로 **그대로 유지** (1-1장 STEP 1로 실제 750인지 확인)
  - timblo-nginx는 `/etc/nginx/images`, `/etc/nginx/downpcapp` 파일을 웹으로 제공하므로 지금처럼 `chgrp nginx /etc/nginx`를 같이 해야 worker(nginx 계정)가 접근할 수 있습니다. 현재 compose의 command 방식이 맞습니다.
  - 조치 방법의 `chown daemon:daemon`은 일반 가이드 예시입니다. 컨테이너에서는 **root:nginx + 750**이면 됩니다.

### ④ 웹 서비스 가상 디렉터리 삭제
- **원인:** `location /Z8qK0rLmW2/ { alias /usr/share/nginx/html/; }` → 점검 도구는 **`alias` 지시자 자체**를 불필요한 가상 디렉터리로 봅니다.
- **조치:** `alias`를 없애고 `root`로 바꿉니다. 실제 파일을 URL과 같은 경로에 둡니다.
  ```nginx
  # 수정 전
  location /Z8qK0rLmW2/ { alias /usr/share/nginx/html/; }

  # 수정 후: 파일을 /usr/share/nginx/html/Z8qK0rLmW2/ 아래로 옮기고
  location /Z8qK0rLmW2/ { root /usr/share/nginx/html; }
  ```
  - 경로가 더는 필요 없으면 location 블록 자체를 삭제 (가장 깔끔)
  - `(2)LOCATION(/Z8qK0rLmW2)` (끝에 `/` 없는 것)도 함께 정리
  - timblo-nginx의 `images`, `downpcapp` 경로도 `alias`로 되어 있다면 같은 방식으로 바꿔야 합니다 (사진에 해당 부분이 없어 확인 필요)

### ⑤ 웹 서비스 WebDAV 비활성화
- **원인:** "제한 설정 없음". WebDAV를 쓰고 있다는 뜻이 아니라 **끈다는 설정이 명시적으로 없다**는 의미입니다.
- **조치:** 명시적으로 끄고, 불필요한 HTTP 메소드도 막습니다.
  ```nginx
  http {
      dav_methods off;
  }
  server {
      if ($request_method !~ ^(GET|HEAD|POST)$) { return 405; }
  }
  ```
  - 적용 전에 dav 모듈 포함 여부 확인: `docker exec <컨테이너> sh -c "nginx -V 2>&1 | grep -o with-http_dav_module"`
    (안 나오면 `dav_methods` 줄은 `unknown directive` 오류가 나므로 빼고 메소드 제한만 적용)
  - PUT/DELETE 등을 쓰는 API를 nginx가 프록시하고 있다면 메소드 제한은 해당 location에서 빼야 합니다

### ⑥ 에러 페이지 관리
- **원인:** 점검 대상 설정의 HTTP, SERVER(_), 두 LOCATION 어디에도 `error_page`가 없음
- **조치:** `error_page`는 **http 블록에 한 번만** 적고, 하나의 공통 에러 페이지(`error.html`)를 사용. server·location 안에 따로 적힌 `error_page`는 삭제 (하나라도 있으면 상속이 끊김). `location = /error.html` 블록만 server마다 1개씩 필요 (3-2 참고)
  ```nginx
  error_page 400 401 403 404 405 500 502 503 504 /error.html;
  location = /error.html {
      root /usr/share/nginx/html;
      internal;
  }
  ```
- **timblo-nginx 쪽 문제:** `location = /404.html { root html; }`의 `root html`은 상대 경로라서 **`/etc/nginx/html`** 을 가리킵니다 (nginx 설치 경로 기준). 이 폴더가 없으면 에러 페이지가 실제로는 나오지 않습니다. `./error/`가 `/usr/share/nginx/html`에 마운트되어 있으니 `root /usr/share/nginx/html;`로 바꾸세요.

### ⑦ 기본 페이지 변경
- **원인:** `index`가 기본값(`index.html`) 그대로이거나 상속됨 (http 블록, 두 location, mime.types)
- **조치:** 메인 파일 이름을 기본값이 아닌 이름으로 바꾸고 `index`를 명시
  ```nginx
  http {
      index main.html;
  }
  # server·location 안에 따로 적힌 index 줄은 삭제 (상속으로 main.html 적용)
  ```
  - nginx가 직접 파일을 보여주는 경로라면 **호스트 쪽** 실제 파일 이름도 변경: `index.html` → `main.html` (예: `./error/` 폴더 안의 파일). 모든 요청을 백엔드로 넘기는(`proxy_pass`) location이면 `index` 줄만 바꾸면 됨
  - React 같은 SPA라면 `try_files $uri $uri/ /main.html;`로 함께 바꿀 것
  - nginx 기본 "Welcome to nginx!" 파일은 `./error/`를 `/usr/share/nginx/html`에 마운트하면서 이미 가려져 있음 (`./error/` 안에 index.html이 없는지만 확인)
  - **mime.types가 지적된 건 점검 도구의 오판일 가능성이 큽니다** (mime.types에는 `types {}`만 있고 http 블록 안에서 include됨). http 블록에 `index`를 명시한 뒤에도 계속 지적되면 오탐으로 소명하는 것을 권장합니다.

### ⑧ 주기적 보안 패치 및 벤더 권고사항 적용
- **원인:** "진단 기준 버전 미존재". 현재 버전 **1.31.10**(사진이 흐려 확인 필요)이 점검 기준표(2026년 5월 개정)에 아직 없어서 판정을 못 한 것입니다. **오래된 버전이라 취약하다는 뜻이 아닙니다.**
- **조치 (택1)**
  1. **소명:** `nginx -v` 결과와 nginx.org 공지를 근거로 "최신 mainline 버전 사용 중"임을 제출하고 판정 보정을 요청
  2. **안정 버전으로 교체:** 기준표가 인식하는 stable 계열(1.30.x 최신)로 이미지를 바꾸면 기준표 안에 있을 가능성이 높음
- 공통: compose의 `image: nexus.skhynix.com:5000/library/nginx`에 **태그가 없어** 언제 어떤 버전이 받아질지 모릅니다. `nginx:1.31.10`처럼 **버전 태그를 고정**하세요.

### ⑨ 로그 디렉터리 및 파일 권한 설정
- **원인:** `/var/log/nginx` = `755` (other 읽기·실행). 파일이 0개로 나오는 건 공식 이미지가 로그를 stdout으로 보내는 링크 구조이기 때문이고 정상입니다.
- **조치:** compose command에 추가 (3-1 참고)
  ```sh
  chmod 750 /var/log/nginx
  ```

---

## 3. 적용 예시

### 3-1. docker-compose 수정본 (Dockerfile 불필요)
지금 쓰는 compose 파일에서 **`image` 태그**와 **`command`** 두 군데만 바꿉니다. 나머지는 그대로 둡니다.
```yaml
services:
  nginx:
    container_name: timblo-nginx
    image: nexus.skhynix.com:5000/library/nginx:1.31.10   # ⑧ 버전 태그 고정 (실제 태그로)
    restart: always
    command:
      - sh
      - -c
      - >
        chgrp nginx /etc/nginx && chmod 750 /etc/nginx
        && chmod 750 /var/log/nginx
        && (chmod 640 /etc/nginx/conf.d/*.conf 2>/dev/null || true)
        && exec nginx -g 'daemon off;'
    volumes:
      - ./nginx-dev.conf:/etc/nginx/nginx.conf:ro
      - ./ssl_260310/:/data/timblo/ssl:ro
      - ./error/:/usr/share/nginx/html/:ro
      - ./images/:/etc/nginx/images:ro
      - ./downpcapp/:/etc/nginx/downpcapp:ro
    network_mode: host      # 이번 nginx 9건과 무관. Docker 점검 때 따로 처리
```
| command 줄 | 해당 항목 |
|---|---|
| `chgrp nginx /etc/nginx && chmod 750 /etc/nginx` | ③ (기존 그대로) |
| `chmod 750 /var/log/nginx` | ⑨ |
| `(chmod 640 /etc/nginx/conf.d/*.conf 2>/dev/null \|\| true)` | ② 이미지에 들어 있는 default.conf. 파일이 없어도 nginx 기동이 멈추지 않도록 `\|\| true`를 붙임 |

- `command`는 컨테이너가 **시작될 때마다** 실행되므로 컨테이너를 다시 만들어도 권한이 유지됩니다 (Dockerfile의 `RUN chmod`와 같은 효과).
- `>`는 YAML에서 여러 줄을 한 줄로 이어 주는 표기입니다. 들여쓰기를 위 예시처럼 맞춰 주세요.
- ⑧ 태그 확인 방법:
  ```bash
  docker exec timblo-nginx nginx -v                       # 지금 버전
  docker images nexus.skhynix.com:5000/library/nginx      # nexus에서 받은 태그 목록
  ```
  nexus에 `latest` 태그만 있으면 digest로 고정해도 됩니다:
  ```bash
  docker inspect --format '{{index .RepoDigests 0}}' nexus.skhynix.com:5000/library/nginx
  # 결과를 image: nexus.skhynix.com:5000/library/nginx@sha256:... 형태로 사용
  ```

**호스트에서 할 일 (②)**
```bash
chmod 640 nginx-dev.conf
ls -l nginx-dev.conf      # -rw-r----- 확인
```
nginx는 root로 실행되는 메인 프로세스가 설정을 읽으므로 640이어도 동작에 문제없습니다.

### 3-2. nginx-dev.conf 수정 예시 (공통 설정은 http 블록에 한 번만)
`disable_symlinks`, `index`, `error_page`, `autoindex`, `dav_methods`는 **상위 블록 값을 물려받는(상속) 설정**입니다. http 블록에 한 번만 적으면 모든 server·location에 적용되므로 **location마다 적을 필요가 없습니다.** 점검 도구도 상속을 인식합니다 (점검 결과에 `index.html (상속됨)`으로 표시됨).

> **단, 예외 하나:** server나 location 안에 같은 설정이 **하나라도 직접 적혀 있으면** 상속이 끊기고 그 값만 쓰입니다.
> 예) location에 `error_page 404 /404.html;` 한 줄만 있어도 http의 나머지 에러 코드 설정이 그 location에서는 모두 무시됨
> → 그래서 **http에 한 번 적고, server·location 안에 직접 적힌 같은 줄은 지우는 것**이 핵심입니다.

```nginx
http {
    keepalive_timeout 0;
    keepalive_requests 0;
    server_tokens off;

    # ── 공통 보안 설정: 여기 한 번만 ──
    disable_symlinks on;                                            # ①
    dav_methods off;                                                # ⑤ (dav 모듈 있을 때만)
    index main.html;                                                # ⑦
    autoindex off;
    error_page 400 401 403 404 405 500 502 503 504 /error.html;     # ⑥

    server {
        listen 80;
        server_name aimeetingdev.skhynix.com;
        return 301 https://$host$request_uri;

        # location은 상속되지 않으므로 error.html 위치는 server마다 1개씩 필요
        location = /error.html { root /usr/share/nginx/html; internal; }   # ⑥

        # [삭제] index index.html index.htm;
        # [삭제] autoindex off;                  (http에 있으므로)
        # [삭제] error_page 404 /404.html;
        # [삭제] error_page 500 502 503 504 /50x.html;
        # [삭제] location = /404.html { ... }  /  location = /50x.html { ... }
        # [삭제] 주석 처리된 error.html 블록
    }

    server {
        listen 443 ssl;
        server_name aimeetingdev.skhynix.com;
        # (ssl_* 설정은 기존 그대로)

        add_header Strict-Transport-Security "max-age=300; includeSubDomains" always;   # 세미콜론 1개로 수정
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "SAMEORIGIN" always;

        if ($request_method !~ ^(GET|HEAD|POST)$) { return 405; }  # ⑤ (server에 한 번)
        location = /error.html { root /usr/share/nginx/html; internal; }   # ⑥

        # [삭제] index index.html index.htm;
        # [삭제] autoindex off;
        # [삭제] error_page 404 /404.html;  error_page 500 502 503 504 /50x.html;
        # [삭제] location = /404.html { ... }  /  location = /50x.html { ... }
        # [삭제] 주석 처리된 error_page / error.html 블록

        location /Z8qK0rLmW2/ {
            # 기존 내용(proxy_pass, root 등) 그대로 → 추가할 것 없음
            # 이 안에 index / error_page / disable_symlinks / autoindex 줄이 있으면 삭제
            # alias가 있으면 root로 변경 (④)
        }

        location /Z8qK0rLmW2 {
            # 위와 동일
        }

        # images, downpcapp 등 나머지 location도 동일: 추가 없이, 같은 줄이 있으면 삭제
    }
}
```

**지워야 할 줄 찾기**
```bash
grep -nE '^\s*(index|error_page|disable_symlinks|autoindex|dav_methods)\s' nginx-dev.conf
```
- 결과에서 **http 블록에 있는 줄(위 예시의 공통 설정)만 남기고**, server·location 안에 있는 줄은 삭제
- 줄 번호를 보고 어느 블록 안인지 확인하면서 지우세요

**재점검 후에도 특정 location만 걸리면** 그 location에만 해당 줄을 직접 추가합니다. 처음부터 모든 location에 넣을 필요는 없습니다.
**함께 준비할 것**
- 호스트의 `./error/` 폴더에 `error.html`을 넣기 (어제 만든 파일 사용). 이 폴더가 `/usr/share/nginx/html`에 마운트되어 있습니다.
- `./error/` 안에 `index.html`이 있으면 `main.html`로 이름 변경 (⑦)
- dav 모듈 확인: `docker exec timblo-nginx sh -c "nginx -V 2>&1 | grep -o with-http_dav_module"` → 아무것도 안 나오면 `dav_methods off;` 줄은 빼기
- PUT/DELETE 등을 쓰는 API를 nginx가 넘겨주고 있다면 `if ($request_method ...)` 줄은 빼거나 해당 location에서 제외
- 백엔드에서 나는 에러까지 error.html로 보여주려면 `proxy_pass`가 있는 location에 `proxy_intercept_errors on;` 추가 (선택)

### 3-3. 적용 순서
1. **1-1장 검증 절차**로 점검 결과와 실제 상태를 비교해 원인 확정
2. 백업
   ```bash
   cp nginx-dev.conf nginx-dev.conf.bak_$(date +%Y%m%d)
   cp docker-compose.yml docker-compose.yml.bak_$(date +%Y%m%d)    # 실제 compose 파일 이름으로
   ```
3. 호스트에서 `chmod 640 nginx-dev.conf` (②)
4. nginx-dev.conf 수정 (3-2), `./error/` 폴더 정리
5. **운영 컨테이너를 건드리기 전에 문법 검사**: 같은 이미지로 임시 컨테이너를 띄워 `nginx -t`만 실행합니다 (서비스 영향 없음)
   ```bash
   docker run --rm \
     -v $PWD/nginx-dev.conf:/etc/nginx/nginx.conf:ro \
     -v $PWD/ssl_260310/:/data/timblo/ssl:ro \
     -v $PWD/error/:/usr/share/nginx/html/:ro \
     -v $PWD/images/:/etc/nginx/images:ro \
     -v $PWD/downpcapp/:/etc/nginx/downpcapp:ro \
     nexus.skhynix.com:5000/library/nginx:1.31.10 nginx -t
   ```
   `syntax is ok` / `test is successful`가 나와야 다음 단계로 진행
6. compose 파일 수정 (3-1) 후 컨테이너 재생성
   ```bash
   docker compose up -d --force-recreate nginx
   docker compose logs --tail 50 nginx       # 에러 없는지 확인
   ```
7. 결과 확인
   ```bash
   docker exec timblo-nginx sh -c 'ls -ld /etc/nginx /var/log/nginx; ls -l /etc/nginx/nginx.conf /etc/nginx/conf.d/'
   curl -kI https://aimeetingdev.skhynix.com/없는페이지      # error.html이 나오는지
   ```
8. 위 결과를 캡처해서 재점검 요청. ⑦ mime.types와 ⑧ 버전은 결과에 따라 소명 준비

---

## 4. 그 외 발견한 사항 (timblo-nginx)

| 항목 | 내용 | 권장 |
|---|---|---|
| `network_mode: host` | Docker 점검 항목 "호스트 Network NameSpace 공유 금지"에 해당 (Docker 쪽 점검에서 취약으로 나올 가능성 높음) | `ports: ["80:80", "443:443"]`로 변경. 단, `proxy_pass`가 `localhost`/`127.0.0.1`을 쓰고 있으면 백엔드 주소도 함께 바꿔야 함 |
| 이미지 태그 없음 | `library/nginx`만 지정 → 사실상 latest | 버전 태그 고정 |
| HSTS 헤더 | `"max-age=300;; includeSubDomains"`로 세미콜론이 두 개 (사진 판독상) | `"max-age=300; includeSubDomains"` |
| `root html;` | `/etc/nginx/html`을 가리켜서 404/50x 페이지가 실제로 안 나올 수 있음 | `root /usr/share/nginx/html;` |
| 주석 처리된 블록 | `/data/timblo/nginx/error` 경로는 마운트되지 않은 경로 | 정리 권장 |

---

## 부록. 사진 판독 내용

### docker-compose (파일명이 사진에는 `docker-compse.xml`로 보임)
```yaml
#version: "3.8"
services:
  nginx:
    container_name: timblo-nginx
    image: nexus.skhynix.com:5000/library/nginx
    restart: always
    command: ["sh", "-c", "chgrp nginx /etc/nginx && chmod 750 /etc/nginx && exec nginx -g 'daemon off;'"]
    volumes:
      - ./nginx-dev.conf:/etc/nginx/nginx.conf:ro
      - ./ssl_260310/:/data/timblo/ssl:ro
      - ./error/:/usr/share/nginx/html/:ro
      - ./images/:/etc/nginx/images:ro
      - ./downpcapp/:/etc/nginx/downpcapp:ro
    network_mode: host
```

### nginx-dev.conf (사진에 나온 부분까지)
```nginx
http {
    keepalive_timeout 0;
    keepalive_requests 0;
    server_tokens off;

    server {
        listen 80;
        server_name aimeetingdev.skhynix.com;
        return 301 https://$host$request_uri;

        # error_page 400 401 403 404 /error.html;
        # error_page 500 502 503 504 /error.html;
        # location = /error.html {
        # # root /usr/share/nginx/html;
        # root /data/timblo/nginx/error;
        # internal;
        # }

        error_page 404 /404.html;
        error_page 500 502 503 504 /50x.html;
        location = /404.html { root html; internal; }
        location = /50x.html { root html; internal; }
        index index.html index.htm;
        autoindex off;
    }

    server {
        listen 443 ssl;
        server_name aimeetingdev.skhynix.com;

        ssl_certificate     /data/timblo/ssl/fullchain.pem;
        ssl_certificate_key /data/timblo/ssl/KeyFile_Wildcard.skhynix.com_crt.key;
        ssl_session_cache   shared:SSL:1m;
        ssl_session_timeout 5m;
        ssl_ciphers HIGH:!aNULL:!MD5;
        ssl_prefer_server_ciphers on;
        ssl_protocols TLSv1.2 TLSv1.3;

        add_header Strict-Transport-Security "max-age=300;; includeSubDomains" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "SAMEORIGIN" always;

        # error_page 400 401 403 404 500 502 503 504 /error.html;
        index index.html index.htm;
        autoindex off;

        #location = /error.html { ... (주석) }

        error_page 404 /404.html;
        error_page 500 502 503 504 /50x.html;
        location = /404.html { root html; internal; }
        location = /50x.html {
        ...  ← [사진 끝: 이후 내용(images, downpcapp 등 location, proxy 설정)은 받지 못함]
```
> **확인 필요:** 파일 앞부분(`user`, `events`, `include` 줄)과 443 서버의 나머지 location 부분이 사진에 없습니다. 특히 `include /etc/nginx/conf.d/*.conf;` 줄이 있는지와 `images`/`downpcapp` location이 `alias`를 쓰는지에 따라 timblo-nginx도 같은 항목에 걸릴 수 있습니다.
