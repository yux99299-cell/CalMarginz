# Phone login setup

The public login entry supports mainland China numbers (+86), six-digit SMS verification, a 60-second resend cooldown, five-minute challenges and seven-day device sessions. Sending and verification are disabled until production SMS configuration is complete. There is no fixed code, fake delivery response, development login bypass or plaintext verification-code endpoint in the production Worker.

The retained ChatGPT login path still opens the visitor's original account. When an already signed-in visitor explicitly leaves “关联当前账户，保留已有资料与记录” selected, a newly verified phone is associated with that account. No phone association occurs before SMS proof. An existing phone account cannot be reassigned to a different account through this flow. New visitors receive their own account after verification.

## Enable real SMS

The initial adapter targets Alibaba Cloud mainland-China SMS. Create the SMS service, a restricted RAM credential with the required SendSms permission, an approved SMS signature, and an approved verification-code template. The template must accept a code variable (default `code`) and describe a five-minute validity period. Nothing in this implementation creates a provider account or sends paid SMS during setup.

Set these values using the Site's production environment settings:

| Key | Value | Secret |
| --- | --- | --- |
| `SMS_PROVIDER` | `aliyun` | No |
| `AUTH_HMAC_KEY` | Cryptographically random key, at least 32 characters; generate securely during activation | Yes |
| `ALIYUN_ACCESS_KEY_ID` | Restricted RAM AccessKey ID | Yes |
| `ALIYUN_ACCESS_KEY_SECRET` | RAM AccessKey secret | Yes |
| `ALIYUN_SMS_SIGN_NAME` | Approved signature | No |
| `ALIYUN_SMS_TEMPLATE_CODE` | Approved verification template | No |
| `SMS_CODE_VARIABLE` | Template variable name, default `code` | No |
| `SMS_DAILY_LIMIT` | Total sends per UTC day, default 100 | No |

Redeploy the saved Site version after changing production environment variables, then send a real verification SMS to a number you control and verify delivery, expiry, login and logout. Provider delivery has not been validated while these credentials are absent. Keep secrets in production secret settings, out of source, screenshots and chat messages. `.env.example` lists the expected keys without credentials. Changing `AUTH_HMAC_KEY` changes phone identity hashes; do not rotate it without planning an account migration.

Official references: [SendSms](https://help.aliyun.com/zh/sms/developer-reference/api-dysmsapi-2017-05-25-sendsms), [ACS3 signing](https://help.aliyun.com/zh/sdk/product-overview/v3-request-structure-and-signature). The adapter uses HTTPS, ACS3-HMAC-SHA256 and a signed form body. It does not expose provider errors or request bodies to clients or logs.

## Account and session boundaries

- The Worker authorizes every profile, journal and avatar request against the current session or the platform-authenticated visitor. No caller-supplied user ID chooses an account.
- Every data mutation includes the account ID returned when loading that account. A stale page cannot write records to a different account after login changes or session expiry.
- Session tokens use 256 bits of random data and are stored only as hashes. The cookie is `__Host-`, Secure, HttpOnly, SameSite=Lax and expires after seven days. Logout deletes the server session and clears the cookie.
- Phone identity keys and OTP proofs use HMAC-SHA256. Transient records contain no complete phone number or plaintext code. The provider receives the number and code solely to deliver the requested SMS.
- R2 conditional writes make verification attempts and code consumption atomic. Each code can succeed only once. Resend limits, per-phone daily limits, per-IP hourly/daily limits and a site-wide daily budget bound SMS requests. Cross-site mutations are rejected.
- Expired transient records are removed in bounded background cleanup during sends. Expiry is checked when reading challenges and sessions; delayed cleanup cannot make an expired code or session usable.

Production requires functioning R2 conditional writes and the platform's trusted identity/IP headers. Tests use injected provider transports and isolated storage; no testing transport is exposed through the deployed app.

## Verification

Run `npm run test:auth` to check the auth flow with a mock SMS transport and real local R2 conditional storage. The suite covers replay, concurrent verification/sends, error limits, expiry, session revocation, account linkage/isolation, cross-site rejection and the daily sending budget. It does not call the provider or deliver real SMS. Browser checks also cover the unavailable-service screen, countdown/login/logout, mobile layouts, both themes and the retained nutrition/profile flows.
