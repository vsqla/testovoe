<template>
  <q-page class="q-pa-md">
    <div class="q-mx-auto" style="max-width: 900px">
      <div class="row items-center q-mb-md">
        <div class="text-h5">Пользователи</div>
        <q-space />
        <q-btn outline dense icon="refresh" label="Обновить" @click="load" />
      </div>

      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="primary" />
      </q-inner-loading>

      <q-list v-if="!loading" bordered separator class="rounded-borders">
        <q-item v-for="user in users" :key="user.id">
          <q-item-section>
            <q-item-label>
              {{ user.firstName }} {{ user.lastName }}
              <q-badge v-if="user.isAdmin" color="orange" class="q-ml-sm">преподаватель</q-badge>
            </q-item-label>
            <q-item-label caption>
              {{ user.phone }} · #{{ user.id }} · {{ formatDate(user.createdAt) }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-btn
              flat
              dense
              round
              color="negative"
              icon="delete"
              :aria-label="`Удалить ${user.firstName} ${user.lastName}`"
              @click="askDelete(user)"
            />
          </q-item-section>
        </q-item>
        <q-item v-if="!users.length">
          <q-item-section class="text-grey-7">Пользователей пока нет</q-item-section>
        </q-item>
      </q-list>
    </div>

    <q-dialog v-model="confirmDialog">
      <q-card class="confirm-dialog-card">
        <q-card-section class="row items-start justify-between q-pb-none">
          <div class="text-h6">Удалить пользователя?</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" v-close-popup />
        </q-card-section>
        <q-card-section v-if="target">
          {{ target.firstName }} {{ target.lastName }} ({{ target.phone }}) и все связанные записи будут удалены.
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Отмена" :disable="deleting" v-close-popup />
          <q-btn unelevated color="negative" label="Удалить" :loading="deleting" @click="confirmDelete" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import type { UserListItem } from '@/types';

const loading = ref(true);
const deleting = ref(false);
const users = ref<UserListItem[]>([]);
const confirmDialog = ref(false);
const target = ref<UserListItem | null>(null);

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ru-RU');
}

async function load() {
  loading.value = true;
  try {
    users.value = (await api.users()).data;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

function askDelete(user: UserListItem) {
  target.value = user;
  confirmDialog.value = true;
}

async function confirmDelete() {
  if (!target.value) return;
  deleting.value = true;
  try {
    await api.deleteUser(target.value.id);
    Notify.create({ type: 'positive', message: 'Пользователь удалён' });
    confirmDialog.value = false;
    target.value = null;
    await load();
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    deleting.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.confirm-dialog-card {
  width: min(440px, calc(100vw - 24px));
}
</style>
