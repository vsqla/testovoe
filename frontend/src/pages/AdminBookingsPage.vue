<template>
  <q-page class="q-pa-lg">
    <div class="q-mx-auto" style="max-width: 900px">
      <div class="text-h5 q-mb-md">Записи в вашем календаре</div>
      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="primary" />
      </q-inner-loading>
      <q-list v-if="!loading" bordered separator class="bg-white rounded-borders">
        <q-item v-for="b in bookings" :key="b.id">
          <q-item-section>
            <q-item-label>{{ b.date }} · {{ b.startTime }}–{{ b.endTime }}</q-item-label>
            <q-item-label caption>
              {{ b.clientLastName }} {{ b.clientFirstName }} · {{ b.clientPhone }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="b.status === 'confirmed' ? 'positive' : 'grey-6'">
              {{ b.status === 'confirmed' ? 'Подтверждена' : 'Отменена' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item v-if="!bookings.length">
          <q-item-section class="text-grey-7">Записей пока нет</q-item-section>
        </q-item>
      </q-list>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken } from '@/stores/auth';
import type { Booking } from '@/types';

const loading = ref(true);
const bookings = ref<Booking[]>([]);

async function load() {
  loading.value = true;
  applyToken('admin');
  try {
    const { data } = await api.adminBookings();
    bookings.value = data;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>
