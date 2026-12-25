<template>
  <q-layout view="lHh Lpr lFf">
    <q-header class="text-white bg-transparent">
      <q-toolbar v-if="auth.adminToken || auth.clientToken">
        <template v-if="auth.adminToken">
          <q-btn
            class="q-mr-sm"
            :color="isActive('/admin/schedule') ? 'orange' : 'white'"
            outline
            label="Расписание"
            to="/admin/schedule"
          />
          <q-btn
            class="q-mr-sm"
            :color="isActive('/admin/bookings') ? 'orange' : 'white'"
            outline
            label="Записи"
            to="/admin/bookings"
          />
        </template>
        <q-btn
          v-if="auth.clientToken"
          class="q-mr-sm"
          :color="isActive('/client/bookings') ? 'orange' : 'white'"
          outline
          label="Мои записи"
          to="/client/bookings"
        />
        <q-space/>
        <div v-if="displayName" class="row items-center no-wrap" style="flex-shrink: 0">
          <div>{{ displayName }}</div>
          <q-btn class="q-ml-sm"v-if="auth.adminToken || auth.clientToken" icon="logout" outline @click="logout" />
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer v-if="isActive('/admin/bookings') || isActive('/admin/schedule')" class="bg-transparent text-white">
      <q-toolbar class="justify-center q-pa-xs">
        <q-btn
          outline
          dense
          icon="content_copy"
          label="Скопировать ссылку на запись"
          :loading="copying"
          @click="copyCalendarLink"
        />
      </q-toolbar>
    </q-footer>

    <AuthDialog />
    <OtpDialog />
    <ProfileDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Notify } from 'quasar';
import AuthDialog from '@/components/AuthDialog.vue';
import OtpDialog from '@/components/OtpDialog.vue';
import ProfileDialog from '@/components/ProfileDialog.vue';
import { api, errorMessage } from '@/services/api';
import { applyToken, auth, clearSession, setSession } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const isHome = computed(() => route.path === '/');
const isActive = (path: string) => route.path === path;
const calendarUrl = ref('');
const copying = ref(false);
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

watch(
  () => auth.adminToken,
  () => {
    calendarUrl.value = '';
  },
);

async function loadCalendarUrl(): Promise<string> {
  if (!calendarUrl.value) {
    applyToken('admin');
    const { data } = await api.adminMe();
    calendarUrl.value = data.adminProfile.calendarUrl;
  }
  return calendarUrl.value;
}

async function copyCalendarLink() {
  copying.value = true;
  try {
    const url = await loadCalendarUrl();
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand('copy');
      input.remove();
      if (!ok) throw new Error('Не удалось скопировать ссылку');
    }
    Notify.create({ type: 'positive', message: 'Ссылка на запись скопирована' });
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    copying.value = false;
  }
}

function logout() {
  if (auth.adminToken) clearSession('admin');
  if (auth.clientToken) clearSession('client');
  void router.replace('/');
}
</script>
