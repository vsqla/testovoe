<template>
  <q-page class="q-py-md">
    <div class="q-mx-auto" style="max-width: 900px">
      <div class="row items-center q-mb-md">
        <div class="text-h5">Мои записи</div>
        <q-space />
        <q-btn flat dense icon="refresh" label="Обновить" @click="load" />
      </div>

      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="teal" />
      </q-inner-loading>

      <q-list v-if="!loading" bordered separator class="rounded-borders">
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

    <q-dialog v-model="cancelDialog" persistent>
      <q-card class="cancel-dialog-card">
        <q-card-section class="row items-start justify-between q-pb-none">
          <div class="text-h6">Отменить запись?</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" :disable="cancelling" @click="cancelDialog = false" />
        </q-card-section>
        <q-card-section>
          <template v-if="cancelTarget">
            {{ cancelTarget.date }} в {{ cancelTarget.startTime }} ·
            {{ cancelTarget.businessName || cancelTarget.adminName }}. Место снова станет доступным.
          </template>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Отмена" color="primary" :disable="cancelling" @click="cancelDialog = false" />
          <q-btn flat label="Отменить запись" color="negative" :loading="cancelling" @click="cancelBooking" />
        </q-card-actions>
      </q-card>
    </q-dialog>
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
const cancelDialog = ref(false);
const cancelTarget = ref<Booking | null>(null);
const cancelling = ref(false);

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
  cancelTarget.value = booking;
  cancelDialog.value = true;
}

async function cancelBooking() {
  if (!cancelTarget.value) return;
  cancelling.value = true;
  try {
    applyToken('client');
    await api.cancelBooking(cancelTarget.value.id);
    Notify.create({ type: 'positive', message: 'Запись отменена' });
    cancelDialog.value = false;
    await load();
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    cancelling.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.cancel-dialog-card {
  width: min(440px, calc(100vw - 24px));
}
</style>
