<template>
  <div id="app" class="app-root">
    <router-view />
  </div>
</template>

<script>
export default {
  name: 'App'
}
</script>

<style>
:root {
  --color-bg: #eef2ef;
  --color-surface: #ffffff;
  --color-primary: #1a5f4a;
  --color-primary-dark: #143d32;
  --color-text: #1a1d1c;
  --color-text-muted: #5c6560;
  --color-muted: #6b7670;
  --color-border: #d8e0db;
  --radius: 12px;
  --shadow: 0 1px 3px rgba(26, 29, 28, 0.08);
  --safe-bottom: env(safe-area-inset-bottom, 0);
  --app-bar-height: 48px;
  --drawer-width: 320px;
  --z-app-bar: 30;
  --z-scrim: 40;
  --z-drawer: 41;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  -webkit-text-size-adjust: 100%;
}

body {
  margin: 0;
  min-height: 100vh;
  min-height: 100dvh;
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    'Helvetica Neue',
    Arial,
    sans-serif;
  font-size: 16px;
  line-height: 1.45;
  color: var(--color-text);
  background: var(--color-bg);
}

#app.app-root {
  min-height: 100vh;
  min-height: 100dvh;
  padding-bottom: calc(1rem + var(--safe-bottom));
}

.page {
  max-width: 720px;
  margin: 0 auto;
  padding: 1rem 1.1rem 2rem;
}

.topbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.topbar__title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-primary);
}

.topbar__meta {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: var(--color-muted);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 0.85rem;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  border: none;
  background: transparent;
  text-decoration: none;
  font-family: inherit;
}

.btn--ghost {
  color: var(--color-primary);
  background: rgba(26, 95, 74, 0.08);
}

.btn--ghost:hover {
  background: rgba(26, 95, 74, 0.14);
}
</style>
