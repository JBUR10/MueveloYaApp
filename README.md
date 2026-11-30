# Muévelo Ya

Aplicación móvil para solicitar y gestionar servicios de envío, acarreo, trasteo y mudanza, conectando clientes con conductores. Proyecto del programa Tecnología en Análisis y Desarrollo de Software (SENA, ficha 3169892).

## Tecnologías

Expo SDK ~57, React Native 0.86, React 19, Expo Router, TypeScript (modo estricto), Supabase (PostgreSQL, Auth, Realtime, Storage y funciones Edge) y Stripe para pagos con tarjeta.

## Requisitos

- Node.js 22
- Un proyecto de Supabase con las migraciones aplicadas
- Dispositivo Android (o Expo Go; las notificaciones push solo funcionan en el APK)

## Instalación

```bash
npm ci
cp .env.example .env     # en Windows: copy .env.example .env
```

Completa `.env` con las claves públicas:

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=
```

Nunca subas `.env` al repositorio. La clave secreta de Stripe y el secreto del webhook se guardan como secretos de Supabase, no en la aplicación.

## Base de datos

1. En el editor SQL de Supabase, ejecuta en orden las migraciones de `supabase/migraciones` (001 a la última). Están escritas para poder repetirse sin duplicar datos.
2. Ojo: la migración 020 elimina registros de pago sin PaymentIntent de Stripe; pruébala primero en una copia.
3. Despliega las funciones Edge: `npx supabase functions deploy crear-pago reembolsar-servicio stripe-webhook`
4. Detalle de cada migración en `supabase/LEEME.md`.

## Ejecución

```bash
npm start          # Expo en el puerto 8000
npm run android
npm run web
```

## Calidad

```bash
npm run lint
npx tsc --noEmit
npm test           # pruebas unitarias (Jest)
```

## Compilar el APK

El flujo `.github/workflows/android-apk.yml` genera el APK con el perfil `preview` de EAS. Se activa de forma manual o al subir una etiqueta `apk-*` (por ejemplo `git tag apk-0.8.1 && git push --tags`). Requiere el secreto `EXPO_TOKEN` y las variables `EXPO_PUBLIC_*` como secretos del repositorio.

## Antes de publicar

- Eliminar la cuenta de administrador temporal creada por la migración 006 y el archivo `supabase/cuentas_de_prueba.md`.
- Cambiar las claves de prueba de Stripe (`sk_test_...`) por las reales, si el Product Owner lo aprueba.

## Documentación

- `supabase/LEEME.md`: migraciones, autenticación, notificaciones push y pagos.
- Plan de calidad, pruebas y aceptación (documento del equipo).
