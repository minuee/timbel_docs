# iOS HMP AMTOKEN 추출 정리

- **대상:** Hynix 앱 iOS, 브랜치 `fix/hynixHmpTest_2` (커밋 `31cea90` 기준)
- **목적:** HMP 응답의 쿠키에서 `AMTOKEN`을 꺼내고, `/api/auth/sso/hmp`로 보낼 수 있게 한다.
- **상태:** 분석과 예제 코드만 정리함. 앱 소스는 수정하지 않음.

## 1. 결론

1. iOS가 할 일은 **HMPKit의 `JSON` 구조체를 정상 JSON 문자열로 바꿔 Flutter에 넘기는 것**까지다. AMTOKEN 추출은 Flutter의 공통 코드가 이미 한다.
2. 현재 iOS 코드는 `import HMPKit`이 없어, HMPKit이 연결된 빌드에서 컴파일되지 않는다. 가장 먼저 고칠 부분이다.
3. **현재 AMTOKEN은 서버로 전송되지 않는다.** `/api/auth/sso/hmp`에는 `empno`(사번)만 보낸다. 토큰을 어떤 이름과 위치로 받을지는 우리 백엔드와 정해야 한다.

HMPKit 응답을 문자열로 바꾸는 것은 우리 앱에서 처리할 일이므로 하이닉스 측 답변을 기다릴 필요가 없다.

## 2. 전체 흐름

| 단계 | 처리 | 위치 | 현재 상태 |
|---|---|---|---|
| 1 | Flutter가 `getAuthHmpToken` 호출 | `lib/views/intro/intro_controller.dart:621` | 구현됨 |
| 2 | HMP에 토큰 요청 | `ios/Runner/FlutterMethodHandler.swift:106` | import 누락 |
| 3 | `JSON` 구조체 → JSON 문자열 | `ios/Runner/FlutterMethodHandler.swift:130` | 중첩 구조면 실패 |
| 4 | `cookies`에서 `AMTOKEN` 추출 | `lib/views/intro/intro_controller.dart:635` | 구현됨 (OS 공통) |
| 5 | `/api/auth/sso/hmp` 호출 | `lib/services/network/api_service.dart:683` | 사번만 전송 |

## 3. 안드로이드에서 참고할 부분

안드로이드와 iOS는 `getAuthHmpToken`의 반환 형식이 같아야 한다.

| 항목 | 안드로이드 | iOS |
|---|---|---|
| 네이티브가 받는 값 | `JSONObject`, `Map`, `String` 등 | HMPKit의 `JSON` 구조체 |
| 문자열 변환 | `JSONObject.toString()` | `JSON`을 기본 타입으로 푼 뒤 `JSONSerialization` |
| Flutter에 넘기는 값 | JSON 문자열 | JSON 문자열 (동일) |
| AMTOKEN 추출 | Flutter 공통 코드 | Flutter 공통 코드 |

Flutter 코드가 기대하는 형식은 다음과 같다. 값은 예시다.

```json
{
  "result": true,
  "cookies": ["AMTOKEN=토큰값; Path=/; HttpOnly"]
}
```

이 저장소의 `MainActivity.kt:155-160`은 "SDK 미연동, null 반환" 상태다. 따라서 위 비교는 변환 함수(`toJsonString`)와 Flutter 코드를 기준으로 했다. 실제 HMP를 호출하는 안드로이드 소스가 따로 있다면 응답 형식을 한 번 대조한다.

## 4. iOS에서 안 됐던 이유

- **문의 당시 코드:** 변환 함수가 `JSON` 구조체를 몰라 `String(describing:)`으로 처리했다. 결과가 `JSON(value: ...)` 형태의 Swift 디버그 문자열이라 Flutter의 `jsonDecode`가 실패한다. "예제와 형식이 다르다"는 현상과 맞는다.
- **현재 코드:** 변환 함수는 개선됐지만 `import HMPKit`이 없다. 또 `cookies` 같은 내부 값도 `JSON` 구조체면 빈 문자열이 되어 `nil`을 반환한다.
- **`Rule(name: "SKHY_PKGAPP_LOGIN_SSO_AGENTLESS", parameters: nil)`:** 이름으로 보아 응답이 아니라 요청 규칙이다. 토큰은 `value.json`에서 찾아야 한다.

## 5. iOS 예제 코드

대상 파일: `ios/Runner/FlutterMethodHandler.swift`

### 5-1. 파일 상단에 추가

```swift
#if canImport(HMPKit)
import HMPKit
#endif
```

### 5-2. `handleGetAuthHmpToken`, `jsonString`, `serializedString` 교체

```swift
    private func handleGetAuthHmpToken(result: @escaping FlutterResult) {
        #if canImport(HMPKit)
        // FlutterResult 는 메인 스레드에서 1회만 호출
        let reply: (Any?) -> Void = { value in
            DispatchQueue.main.async { result(value) }
        }

        let client = RuleClient<Rule>()
        client.request(.fetchHmpToken()).responseJSON { response in
            switch response {
            case .success(let value):
                guard let jsonString = FlutterMethodHandler.jsonString(from: value.json) else {
                    reply(FlutterError(code: "HMP_JSON_CONVERT_FAILED",
                                       message: "HMP 응답을 JSON 문자열로 변환하지 못함",
                                       details: nil))
                    return
                }
                reply(jsonString)

            case .failure(let error):
                let nsError = error as NSError
                reply(FlutterError(code: "HMP_REQUEST_FAILED",
                                   message: "\(nsError.domain)(\(nsError.code)) \(nsError.localizedDescription)",
                                   details: nil))
            }
        }
        #else
        result(FlutterError(code: "HMP_NOT_LINKED",
                            message: "HMPKit 이 연결되지 않은 빌드",
                            details: nil))
        #endif
    }

    #if canImport(HMPKit)
    /// HMPKit 의 JSON 구조체를 JSON 문자열로 변환한다. 변환할 수 없으면 nil.
    private static func jsonString(from json: JSON) -> String? {
        let object = foundationObject(from: json)

        // 응답 전체가 이미 JSON 문자열이면 그대로 사용
        if let string = object as? String { return string.isEmpty ? nil : string }

        guard JSONSerialization.isValidJSONObject(object),
              let data = try? JSONSerialization.data(withJSONObject: object) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// 안쪽에 JSON 구조체가 중첩되어 있어도 모두 풀어서 기본 타입으로 바꾼다.
    private static func foundationObject(from value: Any) -> Any {
        if let json = value as? JSON {
            switch json.value {
            case .json(let nested):           return foundationObject(from: nested)
            case .dictionary(let dictionary): return foundationObject(from: dictionary as Any)
            case .array(let array):           return foundationObject(from: array as Any)
            case .number(let number):         return number
            case .string(let string):         return string
            case .bool(let bool):             return bool
            case .null:                       return NSNull()
            @unknown default:                 return NSNull()
            }
        }
        if let dictionary = value as? [String: Any] {
            return dictionary.mapValues { foundationObject(from: $0) }
        }
        if let array = value as? [Any] {
            return array.map { foundationObject(from: $0) }
        }
        return value
    }
    #endif
```

`fetchHmpToken()`은 이 저장소에 정의가 없다. HMPKit에도 없어 컴파일 오류가 나면 아래를 파일 맨 아래에 추가한다. 이미 있으면 추가하지 않는다.

```swift
#if canImport(HMPKit)
extension Rule {
    static func fetchHmpToken() -> Rule {
        Rule(name: "SKHY_PKGAPP_LOGIN_SSO_AGENTLESS", parameters: nil)
    }
}
#endif
```

## 6. Flutter 코드

### 6-1. 단말 디버깅 없이 원인 확인

대상: `intro_controller.dart`의 `_getAuthHmpToken`. iOS가 넘긴 에러 코드와 응답의 키 이름만 서버 로그에 남긴다. 필요한 import는 이미 있다.

```dart
Future<Map<String, dynamic>?> _getAuthHmpToken() async {
  try {
    final json = await methodChannel.invokeMethod<String>('getAuthHmpToken') ?? '';
    if (json.isEmpty) {
      AppService.to.appLog('[HMP] 응답 없음');
      return null;
    }

    final decoded = jsonDecode(json);
    if (decoded is! Map) {
      AppService.to.appLog('[HMP] 응답이 Map 이 아님: ${decoded.runtimeType}');
      return null;
    }

    // 값은 남기지 않고 키와 타입만 남긴다
    AppService.to.appLog('[HMP] keys: ${decoded.keys.toList()}, '
        'cookies: ${decoded['cookies'].runtimeType}');
    return Map<String, dynamic>.from(decoded);
  } on PlatformException catch (e) {
    AppService.to.appLog('[HMP] ${e.code}: ${e.message}');
    return null;
  } catch (e) {
    // FormatException 은 원문을 포함할 수 있으므로 타입만 남긴다
    AppService.to.appLog('[HMP] 파싱 실패: ${e.runtimeType}');
    return null;
  }
}
```

### 6-2. 토큰 원문 로그 제거

`intro_controller.dart:510-513`은 응답 전체와 AMTOKEN 원문을 서버 로그로 보낸다. 아래로 바꾼다.

```dart
AppService.to.appLog('[HMP] AMTOKEN: ${amToken.isEmpty ? '없음' : '있음(${amToken.length}자)'}');
```

## 7. `/api/auth/sso/hmp` 전송

| 구분 | 내용 |
|---|---|
| 현재 | `POST /api/auth/sso/hmp`, body `{"empno": "사번"}` |
| 변경안 | `POST /api/auth/sso/hmp`, body `{"empno": "사번", "amToken": "토큰값"}` |

이 API로 보내는 것이 자연스럽다. AMTOKEN을 꺼낸 직후 호출하는 로그인 API이기 때문이다. 다만 저장소에는 서버가 AMTOKEN을 받는다는 근거가 없다. **아래의 `amToken`은 가칭이며, 백엔드 확인 후 적용한다.**

```dart
// api_service.dart
Future<ResponseSsoHmp?> ssoHmp(String empNo, {String amToken = ''}) async {
  try {
    await _setHeaders();
    await _removeHeaders('Authorization');

    var body = <String, String>{
      'empno': empNo,
      if (amToken.isNotEmpty) 'amToken': amToken, // 필드명은 백엔드 확인 필요
    };
    final response = await _dio.post(
      ApiConst.ssoHmp,
      data: body,
      options: Options(headers: await DeviceTimezone.headers()),
    );
    return ResponseSsoHmp.fromJson(response.data);
  } catch (e) {
    debugPrint('Error during termsAgreeCheck: $e');
    return null;
  }
}
```

```dart
// intro_controller.dart: 호출부와 재시도 함수
final result = await _ssoHmpWithRetry(empNo, amToken);

Future<ResponseSsoHmp?> _ssoHmpWithRetry(String empNo, String amToken) async {
  ResponseSsoHmp? result;
  const int maxRetries = 3;
  for (int i = 0; i <= maxRetries; i++) {
    result = await ApiService().ssoHmp(empNo, amToken: amToken);
    if (result != null) break;
    if (i < maxRetries) await Future.delayed(const Duration(seconds: 1));
  }
  return result;
}
```

### 백엔드에 확인할 내용

1. `/api/auth/sso/hmp`가 AMTOKEN을 받는가? 아니면 별도 API인가?
2. 전달 위치와 이름은? (body 필드, 헤더, `Cookie: AMTOKEN=...` 중 하나)
3. AMTOKEN이 없거나 만료됐을 때 로그인을 막는가? 응답 코드는?

## 8. 적용 순서

1. 5번을 적용하고 HMPKit이 연결된 환경에서 빌드한다.
2. 6번을 적용하고 단말에서 실행해 서버 로그를 확인한다.
3. 로그에 `AMTOKEN: 있음`이 나오면 추출은 완료다.
4. 백엔드와 규격을 확정한 뒤 7번을 적용한다.

| 로그 | 의미 |
|---|---|
| `HMP_NOT_LINKED` | HMPKit이 빌드에 연결되지 않음 |
| `HMP_REQUEST_FAILED` | HMP 요청 실패. 로그인 상태나 권한 확인 |
| `HMP_JSON_CONVERT_FAILED` | 응답이 비었거나 예상 밖의 타입 |
| `keys`에 `cookies`가 없음 | 응답 구조가 샘플과 다름 |
| `cookies`는 있는데 `AMTOKEN: 없음` | 쿠키 이름 또는 배열 원소 형식이 다름 |

## 9. 검증 범위

HMPKit SDK가 저장소에 없어 같은 모양의 모의 모듈로 iOS 코드를 컴파일하고 실행했다.

| 경우 | 현재 코드 (import 추가 후) | 예제 코드 |
|---|---|---|
| 일반 Dictionary 응답 | 성공 | 성공 |
| 내부 값까지 `JSON` 구조체 | **실패 (nil)** | 성공 |
| JSON 문자열 응답 | 성공 | 성공 |
| 요청 실패 | nil (원인 알 수 없음) | 에러 코드 반환 |

- import가 없는 현재 코드는 모의 환경에서 `cannot find 'RuleClient' in scope` 오류로 컴파일되지 않았다.
- 실제 HMPKit과 단말에서는 확인하지 못했다. `JSON`의 case 이름은 현재 앱 코드를 따랐다.
- Flutter 예제와 `extension Rule` 예제는 실행하지 않았다.
