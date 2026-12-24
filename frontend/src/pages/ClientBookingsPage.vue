<template>
  <q-page class="q-pa-md">
    <div class="q-mx-auto" style="max-width: 900px">
      <div class="row items-center q-mb-md">
        <div class="text-h5">Мои записи</div>
        <q-space />
        <q-btn flat dense color="primary" icon="refresh" label="Обновить" @click="load" />
      </div>

      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="teal" />
      </q-inner-loading>

      <q-list v-if="!loading" bordered separator class="bg-white rounded-borders">
        <q-item v-for="b in bookings" :key="b.id">
          <q-item-section>
            <q-item-label class="text-weight-medium">
              {{ b.date }} · {{ b.startTime }}–{{ b.endTime }}
            </q-item-label>
            <q-item-label caption>
              {{ b.businessName || b.adminName }} ({{ b.adminName }})
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <div class="row items-center q-gutter-sm">
              <q-badge :color="b.status === 'confirmed' ? 'positive' : 'grey-6'">
                {{ b.status === 'confirmed' ? 'Подтверждена' : 'Отменена' }}
              </q-badge>
              <q-btn
                v-if="b.status === 'confirmed'"
                flat
                dense
                color="negative"
                label="Отменить"
                @click="confirmCancel(b)"
              />
            </div>
          </q-item-section>
        </q-item>

        <q-item v-if="!bookings.length">
          <q-item-section class="text-grey-7">
            У вас пока нет записей. Перейдите по ссылке от мастера, чтобы записаться.
          </q-item-section>
        </q-item>
      </q-list>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Dialog, Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken } from '@/stores/auth';
import type { Booking } from '@/types';

const loading = ref(true);
const bookings = ref<Booking[]>([]);

async function load() {
  loading.value = true;
  applyToken('client');
  try {
    const { data } = await api.clientBookings();
    bookings.value = data;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

function confirmCancel(booking: Booking) {
  Dialog.create({
    title: 'Отменить запись?',
    message: `${booking.date} в ${booking.startTime} · ${booking.businessName || booking.adminName}. Место снова станет доступным.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Отменить запись', color: 'negative', flat: true },
  }).onOk(async () => {
    try {
      applyToken('client');
      await api.cancelBooking(booking.id);
      Notify.create({ type: 'positive', message: 'Запись отменена' });
      await load();
    } catch (error) {
      Notify.create({ type: 'negative', message: errorMessage(error) });
    }
  });
}

onMounted(load);
</script>
