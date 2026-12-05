# LLOA

LLOA es una aplicación móvil y web para conectar a estudiantes de Alcoy con alojamientos, comunidad y recursos de apoyo local. Esta versión beta incluye autenticación, anuncios, búsqueda, favoritos, mensajería, visitas, reportes, moderación y solicitudes de interés en el programa de padrinos.

## Stack

- Expo SDK 58, React Native y React Native Web
- Expo Router para navegación multiplataforma
- TypeScript, NativeWind v4 y Zod
- Supabase: PostgreSQL, Auth, Storage y políticas RLS
- Vitest para esquemas y seguridad RLS; Playwright para E2E web

## Requisitos

- Node.js 20 o posterior
- pnpm
- Docker Desktop instalado y en ejecución

## Instalación y arranque local

Desde la raíz del repositorio:

```bash
pnpm install
pnpm supabase start
pnpm supabase status
```

La primera ejecución de `supabase start` descarga los contenedores locales. Copia `.env.example` a `.env.local` y configura únicamente la URL y la clave pública `anon` que muestra `pnpm supabase status`:

```bash
Copy-Item .env.example .env.local
```

No uses ni copies la clave `service_role` a variables `EXPO_PUBLIC_*`, al cliente móvil ni al repositorio. Después crea la base local desde cero (incluye migraciones y seed):

```bash
pnpm supabase db reset
pnpm expo start --web
```

La aplicación web estará en `http://localhost:8081`.

### Servicios locales

- Supabase API: `http://127.0.0.1:54321`
- Supabase Studio: `http://127.0.0.1:54323`
- Mailpit (captura local de correos): `http://127.0.0.1:54324`
- PostgreSQL: `127.0.0.1:54322`

### Cuenta administradora local

El seed crea una cuenta de desarrollo para probar `/admin`:

- Correo: `admin@lloa.local`
- Contraseña: `LloaAdmin123!`

Estas credenciales son solo para la base local; no las reutilices en ningún entorno publicado. El reset vuelve a cargar esta cuenta y los seis anuncios de prueba de Alcoy.

## Comandos de calidad y pruebas

```bash
pnpm exec tsc --noEmit
pnpm exec expo lint
pnpm test:unit
pnpm test:rls
pnpm test:e2e
pnpm test
```

Las pruebas RLS requieren Supabase local en ejecución y leen `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` de `.env.local` o del entorno. Crean usuarios temporales y los limpian al terminar. Las pruebas E2E levantan Expo Web automáticamente en el puerto 8081; instala Chromium una vez si Playwright lo solicita:

```bash
pnpm exec playwright install chromium
```

## Migraciones, backup y reset

Cada cambio de esquema debe tener una migración nueva; no edites migraciones ya aplicadas:

```bash
pnpm supabase migration new nombre_descriptivo
```

Edita el SQL generado y valida el conjunto completo en local:

```bash
pnpm supabase db reset
```

`db reset` es destructivo para los datos locales: recrea la base, aplica todas las migraciones y ejecuta `supabase/seed.sql`. Para guardar los datos antes de resetear:

```bash
pnpm supabase db dump --data-only --file backup-local.sql
```

Mantén los backups fuera del control de versiones; pueden contener datos personales. Para restaurar datos, revisa el SQL y aplícalo únicamente a la instancia local correspondiente.

## Despliegue a Staging

1. Crea el proyecto Supabase Cloud en la región de la UE y vincula el CLI al proyecto de staging:

   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <STAGING_PROJECT_REF>
   pnpm supabase db push
   ```

2. En Vercel, importa el repositorio y configura `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` como variables del entorno **Preview**. El build está definido en `vercel.json`; las rutas de Expo Router se reescriben a la SPA web.
3. En Expo/EAS, configura esas mismas variables para el entorno **preview** y genera los builds internos:

   ```bash
   pnpm dlx eas-cli@latest build --profile preview --platform android
   pnpm dlx eas-cli@latest build --profile preview --platform ios
   ```

   El perfil `preview` genera un APK para Android y una build iOS de distribución interna (Ad Hoc; registra los dispositivos de prueba). Los perfiles `development` y `production` usan sus entornos EAS correspondientes. No guardes claves en Git; configura las variables en Vercel y EAS.

## Acceso con Google

El registro e inicio de sesión con Google usan Supabase Auth y están disponibles en web y en las aplicaciones nativas. Para crear las credenciales de Google, habilitar el proveedor en Supabase y configurar las URLs de retorno, sigue la [guía paso a paso](./docs/google-auth-setup.md).