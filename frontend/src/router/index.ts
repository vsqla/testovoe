import { createRouter, createWebHistory } from 'vue-router';
import { auth, applyToken, clearSession, type Role } from '@/stores/auth';
import { setUnauthorizedHandler } from '@/services/api';
import HomePage from '@/pages/HomePage.vue';
import AdminRegisterPage from '@/pages/AdminRegisterPage.vue';
import AdminLoginPage from '@/pages/AdminLoginPage.vue';
import AdminSchedulePage from '@/pages/AdminSchedulePage.vue';
import AdminBookingsPage from '@/pages/AdminBookingsPage.vue';
import BookPage from '@/pages/BookPage.vue';
import ClientLoginPage from '@/pages/ClientLoginPage.vue';
import ClientBookingsPage from '@/pages/ClientBookingsPage.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomePage },
    { path: '/admin/register', component: AdminRegisterPage },
    { path: '/admin/login', component: AdminLoginPage },
    { path: '/admin/schedule', component: AdminSchedulePage, meta: { role: 'admin' } },
    { path: '/admin/bookings', component: AdminBookingsPage, meta: { role: 'admin' } },
    { path: '/book/:slug', component: BookPage },
    { path: '/client/login', component: ClientLoginPage },
    { path: '/client/bookings', component: ClientBookingsPage, meta: { role: 'client' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

export const loginPath = (role: Role): string =>
  role === 'admin' ? '/admin/login' : '/client/login';

export function safeRedirect(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : fallback;
}

router.beforeEach((to) => {
  if (to.path === '/') {
    if (auth.adminToken) return '/admin/schedule';
    if (auth.clientToken) return '/client/bookings';
  }

  if (to.path === '/admin/login' && auth.adminToken) return '/admin/schedule';
  if (to.path === '/client/login' && auth.clientToken) return '/client/bookings';

  const role = to.meta.role as Role | undefined;
  if (role) {
    const loggedIn = role === 'admin' ? !!auth.adminToken : !!auth.clientToken;
    if (!loggedIn) {
      return { path: '/', replace: true };
    }
  }
  return true;
});

// Просроченный/недействительный токен: сбрасываем роль и уводим на главную
setUnauthorizedHandler((role) => {
  if (!role) return;
  clearSession(role);
  applyToken(auth.clientToken ? 'client' : auth.adminToken ? 'admin' : null);
  const current = router.currentRoute.value;
  if (current.meta.role === role) {
    void router.replace({ path: '/', replace: true });
  }
});
