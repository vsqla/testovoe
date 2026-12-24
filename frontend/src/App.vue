<template>
  <q-layout view="lHh Lpr lFf">
    <q-header v-if="!isHome" elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>
          <q-icon name="event_available" class="q-mr-sm" />
          Онлайн-запись
        </q-toolbar-title>

        <template v-if="auth.adminToken">
          <q-btn flat dense label="Расписание" to="/admin/schedule" />
          <q-btn flat dense label="Записи бизнеса" to="/admin/bookings" />
        </template>
        <q-btn v-if="auth.clientToken" flat dense label="Мои записи" to="/client/bookings" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <AuthDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AuthDialog from '@/components/AuthDialog.vue';
import { auth } from '@/stores/auth';

const route = useRoute();
const isHome = computed(() => route.path === '/');
</script>
