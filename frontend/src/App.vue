<template>
  <q-layout view="hHh Lpr lFf">
    <q-header elevated class="bg-primary text-white">
      <q-toolbar>
        <q-toolbar-title>
          <q-icon name="event_available" class="q-mr-sm" />
          Онлайн-запись
        </q-toolbar-title>

        <q-btn flat dense label="Главная" to="/" />
        <q-btn v-if="auth.adminToken" flat dense label="Расписание" to="/admin/schedule" />
        <q-btn v-if="auth.adminToken" flat dense label="Мои записи" to="/admin/bookings" />
        <q-btn v-if="auth.clientToken" flat dense label="Клиент" to="/client/bookings" />
        <q-btn flat dense icon="more_vert" v-if="auth.adminToken || auth.clientToken">
          <q-menu>
            <q-list style="min-width: 200px">
              <q-item v-if="auth.adminToken" clickable @click="logout('admin')">
                <q-item-section>Выйти админом</q-item-section>
              </q-item>
              <q-item v-if="auth.clientToken" clickable @click="logout('client')">
                <q-item-section>Выйти клиентом</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <AuthDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import AuthDialog from '@/components/AuthDialog.vue';
import { auth, clearSession, type Role } from '@/stores/auth';

const router = useRouter();

function logout(role: Role) {
  clearSession(role);
  router.push('/');
}
</script>
