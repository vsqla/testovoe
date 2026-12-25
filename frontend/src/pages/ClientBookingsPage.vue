<template>
  <q-page class="client-bookings-page q-py-md">
    <div class="q-mx-auto bookings-container" style="max-width: 900px">
      <div class="row items-center q-mb-md">
        <q-checkbox v-model="showPast" dark label="Показывать прошедшие" />
      </div>

      <q-inner-loading :showing="loading">
        <q-spinner size="32px" color="teal" />
      </q-inner-loading>

      <div v-if="!loading" class="booking-cards">
        <q-card v-for="b in visibleBookings" :key="b.id" flat bordered class="booking-card">
          <div class="booking-card-actions">
            <q-badge outline :color="b.status === 'confirmed' ? 'positive' : 'grey-6'">
              {{ b.status === 'confirmed' ? 'Подтверждена' : 'Отменена' }}
            </q-badge>
            <q-btn
              v-if="isFutureBooking(b) && b.status === 'confirmed'"
              class="q-ml-sm"
              style="min-width: 1.5rem"
              outline
              square
              dense
              color="negative"
              label="x"
              aria-label="Отменить запись"
              @click="confirmCancel(b)"
            />
          </div>
          <q-card-section>
            <div class="text-h6">
              {{ b.date }} · {{ b.startTime }}
            </div>
            <div class="row items-center no-wrap q-mt-xs">
              <span>{{ b.businessName || b.adminName }} ({{ b.adminName }})</span>
              <q-btn
                dense
                round
                size="sm"
                icon="open_in_new"
                outline
                class="q-ml-sm"
                aria-label="Перейти на страницу записи к преподавателю"
                @click="openCalendar(b.slug)"
              />
            </div>
          </q-card-section>
        </q-card>

        <q-card v-if="!visibleBookings.length" flat bordered class="booking-card">
          <q-card-section class="text-grey-7">
            У вас пока нет записей. Перейдите по ссылке от мастера, чтобы записаться.
          </q-card-section>
        </q-card>
      </div>
    </div>

    <div class="refresh-footer">
      <q-btn outline icon="refresh" label="Обновить" class="full-width" @click="load" />
    </div>

    <q-dialog v-model="cancelDialog" persistent>
      <q-card class="cancel-dialog-card">
        <q-card-section class="row items-start justify-between q-pb-none">
          <div class="text-h6">Отменить запись?</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" :disable="cancelling" @click="cancelDialog = false" />
        </q-card-section>
        <q-card-section>
          <template v-if="cancelTarget">
            {{ cancelTarget.date }} в {{ cancelTarget.startTime }}<br />
            {{ cancelTarget.businessName || cancelTarget.adminName }}
          </template>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn outline label="Отменить запись" color="negative" :loading="cancelling" @click="cancelBooking" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Notify } from 'quasar';
import { useRouter } from 'vue-router';
import { api, errorMessage } from '@/services/api';
import { applyToken } from '@/stores/auth';
import type { Booking } from '@/types';

const loading = ref(true);
const bookings = ref<Booking[]>([]);
const showPast = ref(false);
const cancelDialog = ref(false);
const cancelTarget = ref<Booking | null>(null);
const cancelling = ref(false);
const router = useRouter();

const visibleBookings = computed(() =>
  showPast.value ? bookings.value : bookings.value.filter(isFutureBooking),
);

function isFutureBooking(booking: Booking): boolean {
  const end = new Date(`${booking.date}T${booking.endTime}:00`);
  return end.getTime() >= Date.now();
}

function openCalendar(slug: string) {
  void router.push(`/book/${slug}`);
}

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

.bookings-container {
  padding: 0 16px 72px;
}

.booking-cards {
  display: grid;
  gap: 16px;
}

.booking-card {
  position: relative;
  background: rgba(18, 18, 18, 0.58);
  color: white;
  border: 2px solid white;
  border-radius: 0;
  min-width: 0;
}

.booking-card-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  z-index: 1;
}

.booking-card :deep(.q-card__section) {
  padding-right: 120px;
}

.refresh-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  padding: 8px 16px;
}

@media (max-width: 599px) {
  .bookings-container {
    padding-inline: 8px;
  }

  .refresh-footer {
    padding-inline: 8px;
  }

  .booking-card :deep(.q-card__section) {
    padding-right: 108px;
  }
}
</style>
