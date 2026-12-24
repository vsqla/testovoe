<template>
  <q-layout view="lHh Lpr lFf">
    <q-header v-if="!isHome" class="text-white bg-transparent">
      <q-toolbar >
        <q-toolbar-title>
          {{ displayName || 'Онлайн-запись' }}
        </q-toolbar-title>

        <template v-if="!isHome && auth.adminToken">
          <q-btn flat dense label="Расписание" to="/admin/schedule" />
          <q-btn flat dense label="Записи бизнеса" to="/admin/bookings" />
        </template>
        <q-btn v-if="!isHome && auth.clientToken" flat dense label="Мои записи" to="/client/bookings" />
        <q-btn v-if="auth.adminToken || auth.clientToken" flat dense label="Выйти" @click="logout" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <AuthDialog />
    <RegisterDialog />
    <OtpDialog />
    <ProfileDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthDialog from '@/components/AuthDialog.vue';
import RegisterDialog from '@/components/RegisterDialog.vue';
import OtpDialog from '@/components/OtpDialog.vue';
import ProfileDialog from '@/components/ProfileDialog.vue';
import { api } from '@/services/api';
import { applyToken, auth, clearSession, setSession } from '@/stores/auth';
import { onMounted } from 'vue';

const route = useRoute();
const router = useRouter();
const isHome = computed(() => route.path === '/');
const displayName = computed(() => {
  const user = auth.adminToken ? auth.adminUser : auth.clientUser;
  if (!user) return '';
  return `${user.firstName} ${user.lastName ? `${user.lastName[0].toUpperCase()}.` : ''}`.trim();
});

onMounted(async () => {
  if (auth.adminToken) {
    applyToken('admin');
  } else if (auth.clientToken) {
    applyToken('client');
  }
  if (auth.adminToken || auth.clientToken) {
    try {
      const { data } = await api.me();
      if (auth.adminToken) setSession('admin', auth.adminToken, data);
      if (auth.clientToken) setSession('client', auth.clientToken, data);
    } catch {
      // Token validation is handled by protected-route requests.
    }
  }
});

function logout() {
  if (auth.adminToken) clearSession('admin');
  if (auth.clientToken) clearSession('client');
  void router.replace('/');
}
</script>
