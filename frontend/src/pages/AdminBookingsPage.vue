<template>
  <q-page class="q-pa-lg">
    <div class="q-mx-auto" style="max-width: 900px">
      <div class="text-h5 q-mb-md">Записи в вашем календаре</div>
      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="primary" />
      </q-inner-loading>
      <div v-if="!loading" class="admin-booking-cards">
        <q-card v-for="b in bookings" :key="b.id" flat bordered class="admin-booking-card">
          <q-card-section>
            <div class="text-h6">{{ b.date }} · {{ b.startTime }}–{{ b.endTime }}</div>
            <div class="q-mt-xs">
              {{ b.clientLastName }} {{ b.clientFirstName }} · {{ b.clientPhone }}
            </div>
          </q-card-section>
          <div class="admin-booking-status">
            <q-badge :color="b.status === 'confirmed' ? 'positive' : 'grey-6'">
              {{ b.status === 'confirmed' ? 'Подтверждена' : 'Отменена' }}
            </q-badge>
          </div>
        </q-card>
        <q-card v-if="!bookings.length" flat bordered class="admin-booking-card">
          <q-card-section>Записей пока нет</q-card-section>
        </q-card>
      </div>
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

<style scoped>
.admin-booking-cards {
  display: grid;
  gap: 16px;
}

.admin-booking-card {
  position: relative;
  background: rgba(18, 18, 18, 0.58);
  color: white;
  border: 2px solid white;
  border-radius: 0;
  min-width: 0;
}

.admin-booking-card :deep(.q-card__section) {
  padding-right: 140px;
}

.admin-booking-status {
  position: absolute;
  top: 8px;
  right: 8px;
}

@media (max-width: 599px) {
  .admin-booking-card :deep(.q-card__section) {
    padding-right: 112px;
  }
}
</style>
