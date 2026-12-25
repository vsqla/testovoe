<template>
  <q-layout view="lHh Lpr lFf">
    <q-header v-if="!isHome" class="text-white bg-transparent">
      <q-toolbar >
        <template v-if="!isHome && auth.adminToken">
          <q-btn class="q-mr-sm" outline label="Расписание" to="/admin/schedule" />
          <q-btn class="q-mr-sm" outline label="Записи" to="/admin/bookings" />
        </template>
        <q-btn class="q-mr-sm" v-if="!isHome && auth.clientToken" flat dense label="Мои записи" to="/client/bookings" />
        <q-space/>
        <div class="row items-center no-wrap" style="flex-shrink: 0">
          <div>{{ displayName || 'Онлайн-запись' }}</div>
          <q-btn class="q-ml-sm"v-if="auth.adminToken || auth.clientToken" icon="logout" outline @click="logout" />
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <AuthDialog />
    <OtpDialog />
    <ProfileDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthDialog from '@/components/AuthDialog.vue';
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
