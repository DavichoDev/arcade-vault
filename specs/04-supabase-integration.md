# SPEC 04 — Integración base de Supabase

> **Status:** Approved
> **Depends on:** SPEC 01
> **Date:** 2026-12-18
> **Objective:** Dejar la app Next.js conectada al proyecto de Supabase, con clientes para navegador y servidor configurados por variables de entorno, sin ningún cambio visible ni en la base de datos.

---

## Por qué existe este spec

Arcade Vault no tiene backend: la sesión es falsa (`av_user` en `localStorage`) y los rankings se generan con `seededScores`. El proyecto de Supabase ya existe (ver `.mcp.json`) y está vacío. Este spec prepara solo la conexión, para que las features que usen Supabase partan de una base ya verificada.

---

## Scope

**In:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` (no versionado).
- `.env.example` versionado con ambas variables sin valores, y la excepción `!.env.example` en `.gitignore` (hoy `.env*` lo ignoraría).
- Cliente de navegador en `lib/supabase/client.ts`.
- Cliente de servidor en `lib/supabase/server.ts`.
- Verificación puntual de la conexión, sin dejar código de prueba en el repo.

**Out of scope (para futuros specs):**

- Tablas, migraciones, políticas RLS, Storage, Realtime y Edge Functions.
- Autenticación: `/auth`, `UserProvider` y `av_user` no cambian.
- `proxy.ts` para refrescar la sesión (irá con el spec de autenticación).
- Puntuaciones y rankings reales: `seededScores` se mantiene.
- Tipos generados de la base de datos (no hay tablas).
- Supabase CLI y stack local con Docker.
- Uso de la secret key o `service_role`.
- Cualquier cambio de UI.

---

## Data model

Esta feature no introduce datos, tablas ni tipos. Solo la configuración:

| Archivo | Export | Uso |
| --- | --- | --- |
| `lib/supabase/client.ts` | `createClient()` | Client Components (`createBrowserClient`) |
| `lib/supabase/server.ts` | `async createClient()` | Server Components, Server Actions y Route Handlers (`createServerClient` + `cookies()`) |

Convenciones:

- Se crea un cliente por llamada en el servidor; no se comparte entre peticiones.
- Si falta una variable de entorno, `createClient()` lanza un error que nombra la variable.
- Las variables se leen con acceso literal (`process.env.NEXT_PUBLIC_...`) para que Next.js pueda incluirlas en el bundle del navegador.

---

## Implementation plan

Antes de empezar: leer en `node_modules/next/dist/docs/` las guías de variables de entorno, `cookies()` y `cacheComponents`, y la documentación actual de Supabase para Next.js con `@supabase/ssr`.

1. **Dependencias.** `npm install @supabase/supabase-js @supabase/ssr`. Verificación: `npm run build` pasa.
2. **Entorno.** Crear `.env.local` con la URL y la publishable key del proyecto, crear `.env.example` y añadir `!.env.example` a `.gitignore`. Verificación: `git status` muestra `.env.example` y no `.env.local`.
3. **Cliente de navegador.** Crear `lib/supabase/client.ts`. Verificación: `npx tsc --noEmit` pasa.
4. **Cliente de servidor.** Crear `lib/supabase/server.ts`, tolerando que `cookies().set` falle cuando se llama desde un Server Component. Verificación: `npx tsc --noEmit` pasa.
5. **Comprobar la conexión.** Hacer una petición a `<URL>/auth/v1/health` con la cabecera `apikey`. Verificación: responde `200`. Terminar con `npm run lint`, `npx tsc --noEmit` y `npm run build`.

---

## Acceptance criteria

- [ ] `@supabase/supabase-js` y `@supabase/ssr` aparecen en `dependencies` de `package.json`.
- [ ] Existen `lib/supabase/client.ts` y `lib/supabase/server.ts`, cada uno exporta `createClient`.
- [ ] `.env.example` está versionado con las dos variables sin valores; `.env.local` está ignorado por git.
- [ ] Ninguna secret key ni `service_role` aparece en el repo ni en `.env.local`.
- [ ] La petición a `<URL>/auth/v1/health` con la publishable key responde `200`.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No hay cambios en `app/` ni en `components/`.
- [ ] El proyecto de Supabase sigue sin tablas ni migraciones.

---

## Decisions

- **Yes:** solo la integración. El usuario pidió explícitamente no crear tablas ni nada más.
- **No:** auth y puntuaciones en este spec. Se marcaron en la primera pregunta, pero las respuestas escritas lo acotan a la integración.
- **Yes:** `@supabase/ssr` además de `supabase-js`. Es la vía de Supabase para Next.js App Router y evita rehacer los clientes al añadir auth.
- **No:** un único cliente con `supabase-js`. No gestiona la sesión por cookies en el servidor.
- **Yes:** publishable key. Es la clave pensada para el cliente.
- **No:** secret key. Nada en este spec requiere privilegios.
- **Yes:** verificar con el endpoint de salud de Auth. No requiere tablas ni código temporal.
- **No:** página o API route de diagnóstico. Añadiría superficie que habría que borrar.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Con `cacheComponents`, `cookies()` es dato de petición y usar el cliente de servidor fuera de `<Suspense>` puede romper el build. | Este spec no lo consume desde ninguna ruta; la spec que lo haga debe leer las guías y aislarlo en `<Suspense>`. |
| Los clientes no se ejercitan en ninguna ruta, así que un fallo de uso no se detecta aún. | La conexión y las claves se verifican en el paso 5; el primer consumidor validará los clientes. |
