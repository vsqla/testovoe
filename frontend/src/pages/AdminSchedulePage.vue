<template>
  <q-page class="schedule-page q-pa-sm">
    <div class="schedule-wrap">
      <!-- <div class="row items-center justify-between q-mb-sm">
        <div class="text-h5">Расписание</div>
      </div> -->

      <q-card flat bordered>
        <q-card-section>
          <div class="row items-center justify-center q-mb-sm" style="gap:.5rem">
            <q-btn outline dense icon="chevron_left" @click="changeMonth(-1)" />
            <div class="text-h6">{{ monthTitle }}</div>
            <q-btn outline dense icon="chevron_right" @click="changeMonth(1)" />
          </div>

          <div class="calendar-grid weekdays">
            <div v-for="name in weekdayNames" :key="name">{{ name }}</div>
          </div>
          <div class="calendar-grid">
            <button
              v-for="date in calendarDates"
              :key="date.key"
              type="button"
              class="calendar-day"
              :class="{ 'other-month': date.month !== monthIndex, working: rangesFor(date.key).length }"
              @click="openDay(date.key)"
            >
              <span class="day-number">{{ date.day }}</span>
              <span v-if="rangesFor(date.key).length" class="range-count">
                {{ rangesFor(date.key).length }} {{ rangesFor(date.key).length === 1 ? 'окно' : 'окон' }}
              </span>
            </button>
          </div>
        </q-card-section>
      </q-card>

      <q-card flat bordered class="q-mt-sm">
        <q-card-section class="q-gutter-sm">
          <div class="text-subtitle2">Формат записи</div>
          <q-option-group
            v-model="form.format"
            :options="[
              { label: 'Индивидуальная запись', value: 'individual' },
              { label: 'Групповая запись', value: 'group' },
            ]"
            type="radio"
          />
          <q-input
            v-if="form.format === 'group'"
            v-model.number="form.maxParticipants"
            type="number"
            min="1"
            max="100"
            label="Максимум участников"
            dense
            outlined
            style="max-width: 220px"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn unelevated color="primary" label="Сохранить" :loading="saving" @click="save" />
        </q-card-actions>
      </q-card>

    </div>

    <q-dialog v-model="dayDialog" maximized>
      <q-card class="day-dialog-card">
        <q-card-section class="row items-center justify-between">
          <div class="text-h6">{{ editDate }}</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" v-close-popup />
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <div class="hour-grid">
            <q-btn
              v-for="hour in 23"
              :key="hour - 1"
              :color="selectedHours[hour - 1] ? 'primary' : 'grey-8'"
              :label="`${String(hour - 1).padStart(2, '0')}:00`"
              @click="selectedHours[hour - 1] = !selectedHours[hour - 1]"
            />
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Сделать выходным" color="negative" @click="clearEditDate" />
          <q-btn unelevated label="Готово" color="primary" @click="applyEditDate" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-inner-loading :showing="loading">
      <q-spinner size="36px" color="primary" />
    </q-inner-loading>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, withAuth } from '@/stores/auth';
import type { Schedule, ScheduleDay } from '@/types';

const loading = ref(true);
const saving = ref(false);
const days = ref<ScheduleDay[]>([]);
const form = reactive({ format: 'individual' as 'individual' | 'group', maxParticipants: 1 });
const today = new Date();
const year = ref(today.getFullYear());
const monthIndex = ref(today.getMonth());
const dayDialog = ref(false);
const editDate = ref('');
const editRanges = ref<Array<{ startTime: string; endTime: string }>>([]);
const selectedHours = ref(Array.from({ length: 23 }, () => false));
const weekdayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const monthTitle = computed(() =>
  new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(year.value, monthIndex.value, 1)),
);

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const calendarDates = computed(() => {
  const first = new Date(year.value, monthIndex.value, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(year.value, monthIndex.value, 1 - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { key: dateKey(date), day: date.getDate(), month: date.getMonth(), date };
  });
});

function changeMonth(delta: number) {
  const next = new Date(year.value, monthIndex.value + delta, 1);
  year.value = next.getFullYear();
  monthIndex.value = next.getMonth();
}

function rangesFor(date: string) {
  return days.value.filter((day) => day.date === date).map((day) => ({
    startTime: day.startTime,
    endTime: day.endTime,
  }));
}

function openDay(date: string) {
  editDate.value = date;
  selectedHours.value = Array.from({ length: 23 }, (_, hour) =>
    rangesFor(date).some((range) => {
      const start = Number(range.startTime.slice(0, 2));
      const end = Number(range.endTime.slice(0, 2));
      return hour >= start && hour < end && hour < 23;
    }),
  );
  dayDialog.value = true;
}

function applyEditDate() {
  editRanges.value = [];
  let start: number | null = null;
  for (let hour = 0; hour <= 23; hour++) {
    if (hour < 23 && selectedHours.value[hour] && start === null) start = hour;
    if (start !== null && (hour === 23 || !selectedHours.value[hour])) {
      editRanges.value.push({
        startTime: `${String(start).padStart(2, '0')}:00`,
        endTime: `${String(hour).padStart(2, '0')}:00`,
      });
      start = null;
    }
  }
  days.value = days.value.filter((day) => day.date !== editDate.value);
  for (const range of editRanges.value) {
    if (range.startTime && range.endTime) {
      days.value.push({ date: editDate.value, startTime: range.startTime, endTime: range.endTime });
    }
  }
  days.value.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  dayDialog.value = false;
}

function clearEditDate() {
  selectedHours.value = Array.from({ length: 23 }, () => false);
  applyEditDate();
}

function applySchedule(schedule: Schedule) {
  form.format = schedule.format;
  form.maxParticipants = schedule.maxParticipants ?? 1;
  days.value = schedule.days.map((day) => ({ ...day }));
}

async function load() {
  applyToken('admin');
  try {
    const { data } = await api.adminMe();
    applySchedule(data.schedule);
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

async function save() {
  saving.value = true;
  try {
    const data = await withAuth('admin', async () => {
      applyToken('admin');
      const { data } = await api.updateSchedule({
        format: form.format,
        maxParticipants: form.format === 'group' ? form.maxParticipants : undefined,
        days: days.value,
      });
      return data;
    });
    if (!data) return;
    applySchedule(data);
    Notify.create({ type: 'positive', message: 'Расписание сохранено' });
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.schedule-page,
.schedule-wrap {
  width: 100%;
  min-width: 0;
}

.schedule-wrap {
  max-width: 980px;
  margin: 0 auto;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.weekdays {
  text-align: center;
  font-size: 0.75rem;
  margin-bottom: 4px;
}

.calendar-day {
  min-width: 0;
  min-height: clamp(52px, 10vw, 96px);
  border: 1px solid white;
  border-radius: 0;
  background: #111;
  color: white;
  padding: 4px;
  text-align: center;
  overflow: hidden;
}

.calendar-day.other-month {
  opacity: 0.45;
}

.calendar-day.working {
  background: #18351f;
}

.day-number {
  font-weight: 700;
  opacity: .7;
  font-size: clamp(.75rem, 4vw, 3rem);
}

.range-count {
  display: block;
  font-size: clamp(0.55rem, 1.5vw, 0.72rem);
  margin-top: 8px;
}

.day-dialog-card {
  width: min(560px, 100%);
  max-height: 100dvh;
  overflow: auto;
}

.range-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8px;
  align-items: center;
}

.hour-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}

.hour-grid .q-btn {
  min-width: 0;
  padding: 4px 2px;
  font-size: 0.75rem;
}

@media (max-width: 600px) {
  .hour-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 600px), (orientation: landscape) and (max-height: 500px) {
  .schedule-page {
    padding: 4px !important;
  }

  .calendar-card :deep(.q-card__section) {
    padding: 6px;
  }

  .calendar-day {
    min-height: clamp(42px, 13vh, 70px);
  }

  .range-count {
    margin-top: 2px;
  }

  .range-row {
    grid-template-columns: 1fr;
  }
}
</style>
