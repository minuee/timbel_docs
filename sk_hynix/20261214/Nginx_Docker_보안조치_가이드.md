# Nginx / Docker 보안 조치 가이드 (초안 v0.1)

## 0. 환경 전제

| 항목 | 내용 |
|---|---|
| 호스트 | VM 서버 (Ubuntu) |
| 구성 | 모든 서비스가 Docker 컨테이너로 운영됨 |
| Nginx | Ubuntu 패키지가 아닌 **Docker 이미지**로 운영 |
| 네트워크 | 내부망 (인터넷 연결 없음 → 이미지/패치는 반입해서 사용) |

> 아직 확인할 것: 실행 방식(`docker run` / `docker compose`), Nginx 이미지 종류·버전, 설정/웹 파일 마운트 방식, TLS 사용 여부, 내부 레지스트리 유무

### 공통 사용 명령
```bash
# 실행 중인 컨테이너 확인
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'

# Nginx 컨테이너 이름을 변수로 (예: nginx)
NGX=nginx

# Nginx 전체 설정 출력 (include된 파일까지 모두 합쳐서 보여줌) ← 점검 시 가장 유용
docker exec $NGX nginx -T

# 설정 문법 검사 후 재적용 (컨테이너 재시작 없이)
docker exec $NGX nginx -t && docker exec $NGX nginx -s reload

# 설정 파일이 호스트 어디에서 마운트되는지 확인
docker inspect $NGX --format '{{range .Mounts}}{{.Source}} -> {{.Destination}} ({{.Mode}}){{"\n"}}{{end}}'
```

> **중요:** 컨테이너 안에서 직접 설정 파일을 고치면 컨테이너를 다시 만들 때 사라집니다.
> 수정은 반드시 **호스트에 마운트된 원본 파일** 또는 **Dockerfile / 이미지**에 반영해야 합니다.

---

## Part 1. Nginx (11개)

### N-01. 웹서비스 링크 사용 금지
- **목적:** 웹 루트 안의 심볼릭 링크로 웹 루트 밖의 파일(예: `/etc/passwd`)이 노출되는 것을 막음
- **확인**
  ```bash
  docker exec $NGX nginx -T | grep -n disable_symlinks
  docker exec $NGX find /usr/share/nginx/html -type l -ls   # 웹 루트 경로는 실제 root 값으로
  ```
- **조치**
  ```nginx
  # http 또는 server 블록
  disable_symlinks on;          # 링크를 쓸 수밖에 없으면: disable_symlinks if_not_owner;
  ```
  불필요한 심볼릭 링크는 삭제합니다 (마운트된 경우 호스트에서 삭제).

### N-02. 웹 서비스 경로 내 파일의 접근 통제
- **목적:** `.git`, `.env`, 백업 파일, 설정 파일 등이 웹으로 다운로드되는 것을 차단
- **확인:** `nginx -T`에서 deny 규칙이 있는지, 웹 루트에 불필요한 파일이 있는지
  ```bash
  docker exec $NGX find /usr/share/nginx/html \( -name '.*' -o -name '*.bak' -o -name '*.old' -o -name '*.swp' -o -name '*.sql' -o -name '*.log' \)
  ```
- **조치**
  ```nginx
  server {
      autoindex off;                                   # 디렉토리 목록 노출 금지

      location ~ /\. { deny all; }                     # 숨김 파일(.git, .env, .htaccess 등)
      location ~* \.(bak|old|orig|swp|tmp|sql|conf|ini|log|sh|env)$ { deny all; }
  }
  ```

### N-03. 홈 디렉토리 쓰기 권한 제거
- **목적:** 웹 루트(Document Root)를 임의로 바꿀 수 없게 쓰기 권한 제거
- **확인**
  ```bash
  docker exec $NGX nginx -T | grep -E '^\s*root '
  docker exec $NGX find /usr/share/nginx/html -perm -o+w      # other 쓰기 권한이 있는 파일
  ```
- **조치**
  ```bash
  # 호스트의 마운트 원본 경로에서 실행
  chmod -R o-w /호스트/웹루트
  ```
  - **컨테이너 권장:** 웹 루트·설정을 **읽기 전용으로 마운트** → `-v /host/html:/usr/share/nginx/html:ro`
  - 가능하면 컨테이너 자체를 `--read-only`로 실행 (쓰기가 필요한 `/var/cache/nginx`, `/var/run`만 tmpfs로)

### N-04. 웹 서비스 가상 디렉토리 삭제
- **목적:** 사용하지 않는 `alias` / `location` (샘플·테스트·관리용 경로) 제거
- **확인**
  ```bash
  docker exec $NGX nginx -T | grep -nE 'location|alias|root'
  ```
- **조치:** 업무상 필요 없는 location/alias 블록 삭제, 공식 이미지 기본 파일(`/etc/nginx/conf.d/default.conf`)을 안 쓰면 제거 또는 교체

### N-05. 웹 서비스 WebDAV 비활성화
- **목적:** PUT/DELETE 등으로 서버에 파일을 올리거나 지우지 못하게 함
- **확인**
  ```bash
  docker exec $NGX nginx -T | grep -nE 'dav_methods|dav_access|create_full_put_path'
  docker exec $NGX nginx -V 2>&1 | tr ' ' '\n' | grep dav    # 모듈 포함 여부(참고용)
  ```
  공식 이미지는 dav 모듈이 포함돼 있지만 `dav_methods`를 설정하지 않으면 동작하지 않습니다. **위 grep 결과가 없으면 양호.**
- **조치:** `dav_methods`, `dav_ext_methods` 등 설정 삭제(또는 `dav_methods off;`)

### N-06. 에러 페이지 관리
- **목적:** 기본 에러 페이지에 표시되는 Nginx 버전 등 서버 정보 노출 방지
- **확인:** 없는 주소로 접속 → 화면 하단에 `nginx/1.x.x`가 보이는지, 응답 헤더 `Server:` 확인
  ```bash
  curl -sI http://<서버IP>/없는페이지 | grep -i server
  ```
- **조치**
  ```nginx
  http {
      server_tokens off;      # 버전 숨김
  }
  server {
      error_page 400 401 403 404 /error.html;
      error_page 500 502 503 504 /error.html;
      location = /error.html { root /usr/share/nginx/error; internal; }
  }
  ```
  `error.html`은 서버 정보가 없는 단순한 안내 문구로 만듭니다.

### N-07. 기본 페이지 변경
- **목적:** "Welcome to nginx!" 기본 페이지로 서버 종류가 드러나는 것을 방지
- **확인:** `curl -s http://<서버IP>/ | grep -i "welcome to nginx"`
- **조치**
  - 기본 `index.html` 삭제/교체, 사용하지 않는 `default.conf` 제거
  - IP로 직접 접근 등 정의되지 않은 호스트 요청은 끊기:
  ```nginx
  server {
      listen 80 default_server;
      server_name _;
      return 444;
  }
  ```

### N-08. 주기적 보안 패치 및 벤더 권고사항 적용
- **목적:** 알려진 취약점이 있는 버전 사용 방지
- **확인**
  ```bash
  docker exec $NGX nginx -v
  docker images | grep nginx        # 이미지 태그·생성일
  ```
  nginx.org 보안 공지(Security Advisories)와 버전을 비교합니다.
- **조치 (컨테이너는 "패치 = 새 이미지로 교체")**
  1. 외부망 PC에서 최신 안정(stable) 이미지 받기 → `docker pull nginx:<버전>` → `docker save -o nginx_<버전>.tar nginx:<버전>`
  2. 내부망으로 반입 → `docker load -i nginx_<버전>.tar` (또는 내부 레지스트리에 push)
  3. 태그를 `latest`가 아닌 **버전 고정**으로 바꿔 컨테이너 재생성
  4. 패치 이력(날짜, 이전/이후 버전)을 기록 → 점검 시 증적으로 사용
  - 호스트 Ubuntu와 Docker 엔진 자체 업데이트도 같은 주기로 관리

### N-09. 로그 디렉토리 및 파일 권한 설정
- **목적:** 로그를 일반 사용자가 읽거나 고치지 못하게 함
- **확인 (먼저 로그가 어디에 쌓이는지 확인)**
  ```bash
  docker exec $NGX ls -l /var/log/nginx/
  ```
  - 공식 이미지는 `access.log → /dev/stdout`, `error.log → /dev/stderr` 링크라서 **로그가 `docker logs`로** 갑니다. 실제 파일은 호스트의 `/var/lib/docker/containers/<ID>/<ID>-json.log`
  ```bash
  sudo ls -l /var/lib/docker/containers/*/*-json.log
  ```
- **조치**
  - 파일로 남기는 경우(호스트에 마운트): 디렉토리 `750`, 파일 `640`, 소유자 root (그룹 adm 등)
    ```bash
    chmod 750 /호스트/로그경로 ; chmod 640 /호스트/로그경로/*.log
    ```
  - docker logs 방식: `/var/lib/docker`는 root 전용(기본 700/600)인지 확인, 로그 회전 설정
    ```json
    // /etc/docker/daemon.json
    { "log-driver": "json-file", "log-opts": { "max-size": "100m", "max-file": "5" } }
    ```

### N-10. 웹서비스 파일 업로드 및 다운로드 용량 제한
- **목적:** 대용량 요청으로 인한 서비스 거부(DoS) 방지
- **확인:** `docker exec $NGX nginx -T | grep -nE 'client_max_body_size|limit_rate|limit_conn'`
- **조치**
  ```nginx
  http {
      client_max_body_size 10m;          # 업로드 최대 크기 (업무에 맞게 조정, 기본값 1m)
      client_body_buffer_size 128k;

      # 다운로드 속도/동시접속 제한 (필요 시)
      limit_conn_zone $binary_remote_addr zone=perip:10m;
  }
  server {
      limit_conn perip 20;
      location /download/ { limit_rate 1m; }
  }
  ```

### N-11. 불필요한 프로토콜 설정 제한
- **목적:** 취약한 SSL/TLS 버전과 암호 사용 금지 (SSLv3, TLS 1.0, 1.1)
- **확인**
  ```bash
  docker exec $NGX nginx -T | grep -nE 'ssl_protocols|ssl_ciphers'
  openssl s_client -connect <서버IP>:443 -tls1_1 </dev/null   # 연결되면 취약
  ```
- **조치**
  ```nginx
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_prefer_server_ciphers on;
  ssl_ciphers HIGH:!aNULL:!MD5:!3DES:!RC4;
  ```
  - (해석에 따라) 불필요한 HTTP 메소드 제한도 함께 적용하면 좋음:
  ```nginx
  if ($request_method !~ ^(GET|HEAD|POST)$) { return 405; }
  ```

---

## Part 2. Docker (9개, 원본 3번 중복 제외)

### 공통: 컨테이너 설정 한 번에 점검
```bash
docker ps -q | xargs docker inspect --format \
'{{.Name}} | User={{.Config.User}} | Privileged={{.HostConfig.Privileged}} | CapAdd={{.HostConfig.CapAdd}} | CapDrop={{.HostConfig.CapDrop}} | Net={{.HostConfig.NetworkMode}} | SecOpt={{.HostConfig.SecurityOpt}}'
```

### D-01. 컨테이너 간 통신 제한
- **목적:** 한 컨테이너가 뚫려도 다른 컨테이너로 확산되지 않게 함
- **확인**
  ```bash
  docker network ls
  docker network inspect bridge --format '{{index .Options "com.docker.network.bridge.enable_icc"}}'
  ```
- **조치**
  - 기본 bridge 네트워크: `/etc/docker/daemon.json`에 `"icc": false` 추가 후 Docker 재시작
  - **주의:** `icc:false`는 *기본 bridge*에만 적용됩니다. 사용자 정의 네트워크는 **서비스별로 네트워크를 나눠서** 통신이 필요한 컨테이너끼리만 같은 네트워크에 둡니다.
    (예: `frontend` 네트워크 = nginx + app / `backend` 네트워크 = app + db → nginx는 db와 통신 불가)
  - 외부 통신이 필요 없는 네트워크는 `docker network create --internal backend`

### D-02. 컨테이너 사용자 명시
- **목적:** 컨테이너 프로세스가 root로 실행되지 않도록 함
- **확인:** 공통 점검에서 `User=` 값이 비어 있으면 root로 실행 중
- **조치**
  - Dockerfile: `USER appuser` / 실행 시: `--user 1000:1000` / compose: `user: "1000:1000"`
  - **Nginx 참고:** 공식 `nginx` 이미지는 master 프로세스가 root입니다. root 없이 운영하려면
    `nginxinc/nginx-unprivileged` 이미지를 쓰거나(포트 8080 사용) 1024 이상 포트로 바꿔야 합니다.

### D-03. 컨테이너 무결성 확인 설정
- **목적:** 변조되지 않은, 신뢰된 이미지만 사용
- **확인:** `echo $DOCKER_CONTENT_TRUST` / `docker images --digests`
- **조치**
  - 인터넷이 되는 환경: `export DOCKER_CONTENT_TRUST=1` (서명된 이미지만 pull 허용)
  - **내부망 현실적 방법:**
    1. 외부에서 받은 이미지의 digest(sha256)와 tar 파일 해시를 기록
    2. 반입 후 `sha256sum`으로 해시 대조 → 일치 시 `docker load`
    3. 실행 시 태그 대신 **digest로 고정** → `image: nginx@sha256:...`
  - 내부 레지스트리(Harbor 등)가 있으면 이미지 서명·취약점 스캔 기능 활용

### D-04. 컨테이너 운영 계정 생성
- **목적:** root 계정으로 Docker를 운영하지 않고 전용 계정을 사용
- **확인:** 누가 어떤 계정으로 docker 명령을 쓰는지, root 직접 로그인 여부
- **조치**
  ```bash
  sudo useradd -m -s /bin/bash dockerops
  sudo passwd dockerops
  # docker 명령 권한 부여 방법 (택1)
  sudo usermod -aG docker dockerops                 # 간편하지만 docker 그룹 = 사실상 root 권한
  # 또는 sudoers에 docker 명령만 허용 (권장)
  ```
  - 컨테이너 **내부**의 운영 계정을 뜻하는 경우: Dockerfile에서 `RUN groupadd -r app && useradd -r -g app app` 후 `USER app` (→ D-02와 연결)

### D-05. 컨테이너 실행 시 docker.sock 파일 마운트 제한
- **목적:** `docker.sock`을 마운트한 컨테이너는 호스트 전체를 장악할 수 있음
- **확인**
  ```bash
  docker ps -q | xargs docker inspect --format '{{.Name}} {{range .Mounts}}{{.Source}} {{end}}' | grep docker.sock
  ```
- **조치:** `-v /var/run/docker.sock:/var/run/docker.sock` 제거. 모니터링 도구(Portainer 등) 때문에 꼭 필요하면 docker-socket-proxy로 허용 API만 노출하고 사유를 문서화

### D-06. 컨테이너 실행 시 추가 권한 제한
- **목적:** `--privileged` 사용 금지, 실행 중 권한 상승 차단
- **확인:** 공통 점검에서 `Privileged=true`인 컨테이너, `SecOpt`에 `no-new-privileges` 있는지
- **조치**
  - `--privileged` 옵션 제거
  - `--security-opt=no-new-privileges:true` 추가 (또는 daemon.json에 `"no-new-privileges": true`로 전체 적용)

### D-07. 컨테이너 실행 시 Linux Kernel 기능 제한
- **목적:** 불필요한 Linux Capability 제거 (최소 권한)
- **확인:** 공통 점검의 `CapAdd`, `CapDrop` 값 (`CapAdd`에 `SYS_ADMIN`, `NET_ADMIN`, `ALL` 등이 있으면 취약)
- **조치:** 전부 빼고 필요한 것만 추가
  ```bash
  --cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add NET_BIND_SERVICE
  ```
  (위 4개는 공식 nginx 이미지 기준 예시. 컨테이너마다 테스트하며 필요한 것만 추가)

### D-08. Docker 호스트의 Network NameSpace 공유 금지
- **목적:** `--network host`를 쓰면 컨테이너가 호스트 네트워크를 그대로 사용 → 격리 무력화
- **확인:** 공통 점검에서 `Net=host`인 컨테이너 (같이 `--pid=host`, `--ipc=host`, `--uts=host`도 확인)
  ```bash
  docker ps -q | xargs docker inspect --format '{{.Name}} Net={{.HostConfig.NetworkMode}} Pid={{.HostConfig.PidMode}} Ipc={{.HostConfig.IpcMode}}'
  ```
- **조치:** `--network host` 제거 → bridge/사용자 정의 네트워크와 `-p 80:80` 포트 매핑으로 변경

### D-09. 도커 그룹에 불필요한 사용자 제거
- **목적:** docker 그룹 = root와 같은 권한이므로 최소 인원만 허용
- **확인:** `getent group docker`
- **조치:** `sudo gpasswd -d <사용자> docker` 로 불필요한 계정 제거, 남기는 계정은 사유 기록

---

## Part 3. 적용 예시 (docker compose, Nginx)

```yaml
services:
  nginx:
    image: nginx:1.27.3@sha256:<반입 시 기록한 digest>     # N-08, D-03
    container_name: nginx
    ports: ["80:80", "443:443"]                             # D-08 (host 네트워크 미사용)
    networks: [frontend]                                    # D-01
    read_only: true                                         # N-03
    tmpfs: [/var/cache/nginx, /var/run, /tmp]
    volumes:
      - ./conf/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./conf/conf.d:/etc/nginx/conf.d:ro
      - ./html:/usr/share/nginx/html:ro                     # N-03
    security_opt: ["no-new-privileges:true"]                # D-06
    cap_drop: [ALL]                                         # D-07
    cap_add: [CHOWN, SETUID, SETGID, NET_BIND_SERVICE]
    # docker.sock 마운트 없음                                  D-05
    restart: unless-stopped

networks:
  frontend:
```

## Part 4. 작업 시 주의사항
1. **daemon.json 변경(D-01 icc, 로그 설정 등)은 Docker 재시작 필요 → 모든 컨테이너가 재시작됩니다.** 작업 전 `"live-restore": true` 설정 여부 확인, 점검 시간에 작업
2. cap_drop, read_only, 사용자 변경은 서비스가 안 뜰 수 있으니 **테스트 환경에서 먼저 확인**
3. 작업 전 백업: 설정 파일, `docker inspect <컨테이너> > 백업.json`, compose 파일
4. 각 항목 조치 전/후 확인 명령 결과를 캡처해 증적으로 보관
