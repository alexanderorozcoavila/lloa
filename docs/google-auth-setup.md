# Configurar registro e inicio de sesión con Google

LLOA usa OAuth de Supabase con flujo PKCE. En web, Google vuelve a la ruta `/auth/callback`; en Android e iOS, el navegador del sistema vuelve al esquema `lloaapp://auth/callback`. No se necesita una clave de Google en la aplicación: el Client Secret se guarda únicamente en la configuración del proveedor de Supabase.

## 1. Crear las credenciales OAuth de Google

1. Abre [Google Cloud Console](https://console.cloud.google.com/) y crea o selecciona un proyecto.
2. En **Google Auth Platform**, configura la pantalla de consentimiento:
   - Completa nombre de la aplicación, correo de soporte y datos de contacto.
   - Añade los scopes `openid`, `email` y `profile`.
   - Si la audiencia está en modo **Testing**, añade las cuentas de Google que usarás para probar. Para permitir el acceso público, completa la publicación/verificación que solicite Google.
3. En **Clients**, crea un OAuth Client ID de tipo **Web application**.
4. Añade los orígenes web autorizados que correspondan:
   - Local: `http://localhost:8081`
   - Staging/producción: el origen HTTPS de Vercel, por ejemplo `https://lloa-staging.vercel.app`
5. En **Authorized redirect URIs**, añade la URL de callback que muestra Supabase:
   - Supabase local: `http://127.0.0.1:54321/auth/v1/callback`
   - Supabase Cloud: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`

   Esta URL es el callback de Google hacia Supabase. No uses aquí `lloaapp://auth/callback` ni `/auth/callback`; esas son las URLs de retorno de Supabase hacia LLOA.
6. Guarda el **Client ID** y el **Client Secret**. No los incluyas en el código de la app ni en Git.

Esta integración usa el flujo OAuth en navegador. No requiere crear credenciales nativas Android/iOS ni configurar huellas SHA-1 de Google. Las builds móviles sí necesitan el esquema `lloaapp`, ya definido en `app.json`.

## 2. Activar Google en Supabase Cloud (Staging/producción)

1. Abre **Supabase Dashboard → Authentication → Sign In / Providers → Google**.
2. Activa Google y pega el Client ID y Client Secret creados en Google Cloud.
3. En **Authentication → URL Configuration**, configura:
   - **Site URL** con la URL web canónica del entorno.
   - **Redirect URLs** con los callbacks de la aplicación que usarás:
     - `https://<DOMINIO_WEB>/auth/callback`
     - `lloaapp://auth/callback`
4. Guarda los cambios y comprueba que la URL de callback mostrada en la sección Google del Dashboard coincide exactamente con la URI autorizada en Google Cloud.
5. Configura las variables públicas de Supabase de la aplicación (`EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`) en Vercel y en los entornos EAS correspondientes. El Client Secret de Google **no** es una variable `EXPO_PUBLIC_*`.

Añade el callback HTTPS real de Vercel a la lista de Redirect URLs. No permitas comodines amplios en producción.

## 3. Activar Google en Supabase local (opcional)

La configuración local mantiene Google desactivado por defecto para que `pnpm supabase start` funcione sin credenciales externas. El bloque `[auth.external.google]` equivalente ya está en `supabase/config.jsonc`.

En PowerShell, define las credenciales en la misma terminal que usarás para iniciar Supabase:

```powershell
$env:SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID = "tu-client-id.apps.googleusercontent.com"
$env:SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET = "tu-client-secret"
```

En `supabase/config.jsonc`, cambia únicamente `"enabled": false` a `"enabled": true` dentro de `"auth.external.google"`. No reemplaces las referencias `env(...)` por el secreto literal. Luego inicia o reinicia el stack:

```powershell
pnpm supabase stop
pnpm supabase start
```

Si prefieres no modificar la configuración rastreada, deja Google desactivado en local y prueba el flujo en un proyecto Supabase de Staging configurado desde el Dashboard. No añadas credenciales a `.env.local`, porque esa configuración es para la app y no debe contener el Client Secret.

La configuración local ya permite los retornos de `http://localhost:8081/**`, `http://127.0.0.1:8081/**` y `lloaapp://auth/callback`.

## 4. Ejecutar y probar el flujo

### Web

1. Inicia Supabase con Google habilitado o usa el proyecto de Staging.
2. Arranca Expo Web:

   ```bash
   pnpm expo start --web
   ```

3. Desde `/login`, pulsa **Iniciar sesión con Google**. Desde `/register`, pulsa **Continuar con Google**, acepta previamente los términos y selecciona el rol inicial.
4. Comprueba que tras aprobar el consentimiento se vuelve a LLOA y se abre la pantalla de inicio.

### Android/iOS

La autenticación móvil necesita que la aplicación instalada pueda recibir el esquema `lloaapp`. Usa una development build o una build EAS; Expo Go no registra de forma estable este esquema de aplicación:

```bash
pnpm dlx eas-cli@latest build --profile development --platform android
pnpm dlx eas-cli@latest build --profile development --platform ios
```

Instala la build, inicia OAuth desde la app y confirma que el navegador vuelve a LLOA al terminar. Las URLs de retorno dinámicas de los servidores de desarrollo no sustituyen al esquema `lloaapp` de una build.

## Resolución de problemas

- **`redirect_uri_mismatch` de Google:** la URI autorizada en Google Cloud debe ser la callback de Supabase (`.../auth/v1/callback`), no la callback de la aplicación.
- **`redirect URL is not allowed` de Supabase:** añade el callback de aplicación exacto a **Authentication → URL Configuration → Redirect URLs**.
- **La cuenta de Google no puede continuar en modo Testing:** añade el correo a los usuarios de prueba o publica/verifica la pantalla de consentimiento.
- **La app móvil no vuelve desde el navegador:** instala una build creada con el esquema `lloaapp` y confirma que `lloaapp://auth/callback` está permitido en Supabase.
- **Proveedor no disponible en local:** activa `auth.external.google` y define las dos variables `SUPABASE_AUTH_EXTERNAL_GOOGLE_*` antes de iniciar Supabase.



Client ID
758413730372-im0ruf3gaf75je4e8udhhi6mpg90guri.apps.googleusercontent.com

Client secret
[REDACTED: rotate Google OAuth secret]

Creation date
December 5, 2026, 9:48:17 AM GMT-3
