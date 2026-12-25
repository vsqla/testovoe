<template>
  <q-page class="schedule-page q-pa-sm">
    <div class="schedule-wrap">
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
              :class="{
                'other-month': date.month !== monthIndex,
                working: !!daysByDate.get(date.key),
                selected: isSelected(date.key),
                cursor: date.key === cursorDate,
                past: date.key < todayKey,
              }"
              :disabled="date.key < todayKey"
              @click="toggleDate(date.key)"
            >
              <span class="day-number">{{ date.day }}</span>
              <span v-if="daysByDate.get(date.key)" class="range-count">
                {{ daysByDate.get(date.key)!.startTime }}–{{ daysByDate.get(date.key)!.endTime }}
              </span>
            </button>
          </div>
        </q-card-section>
      </q-card>

      <q-card flat bordered class="q-mt-sm">
        <q-card-section class="q-gutter-sm">
          <template v-if="!selectedDates.length">
            <div>Ничего не выбрано. Выберите даты в календаре или пресетом:</div>
            <div class="row q-gutter-sm">
              <q-btn outline dense label="5/2 (будни)" @click="applyPreset('5/2')" />
              <q-btn outline dense label="2/2" @click="applyPreset('2/2')" />
              <q-btn outline dense label="1/1" @click="applyPreset('1/1')" />
            </div>
            <div v-if="cursorDate" class="text-caption text-grey-7">
              Курсор: {{ cursorDate }} — пресеты 2/2 и 1/1 строятся от этой даты до конца месяца.
            </div>
          </template>

          <template v-else>
            <div>{{ selectedCountLabel }}</div>
            <div class="row q-gutter-sm">
              <q-btn outline dense label="Добавить занятия" @click="openDayDialog" />
              <q-btn outline dense color="negative" label="Сделать выходными" @click="makeDayOff" />
              <q-btn flat dense label="Сброс выбора" @click="selectedDates = []" />
            </div>
          </template>
        </q-card-section>
      </q-card>
    </div>

    <!-- Модалка добавления занятия на выбранные даты -->
    <q-dialog v-model="dayDialog" maximized>
      <q-card class="day-dialog-card">
        <q-card-section class="row items-center justify-between">
          <div class="text-h6">{{ editDateLabel }}</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" v-close-popup />
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-option-group
            v-model="dialogFormat"
            :options="[
              { label: 'Индивидуальное занятие', value: 'individual' },
              { label: 'Групповое занятие', value: 'group' },
            ]"
            type="radio"
            inline
          />
          <q-input
            v-if="dialogFormat === 'group'"
            v-model.number="form.maxParticipants"
            type="number"
            min="1"
            max="100"
            label="Максимум участников"
            dense
            outlined
            style="max-width: 220px"
          />
          <div class="text-subtitle2">Отметьте часы, в которые пройдёт занятие</div>
          <div class="hour-grid">
            <q-btn
              v-for="hour in 23"
              :key="hour - 1"
              :color="selectedHours[hour - 1] ? 'primary' : 'grey-8'"
              :label="`${String(hour - 1).padStart(2, '0')}:00`"
              :disable="isPastHour(hour - 1)"
              :class="{
                'hour-selected': selectedHours[hour - 1],
                'past-hour': isPastHour(hour - 1),
              }"
              @click="selectedHours[hour - 1] = !selectedHours[hour - 1]"
            />
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn unelevated label="Готово" color="primary" :loading="saving" @click="applyDayDialog" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Подтверждение принудительного удаления занятий с записями -->
    <q-dialog v-model="forceDialog" persistent>
      <q-card class="force-dialog-card">
        <q-card-section class="row items-start justify-between q-pb-none">
          <div class="text-h6">Удаление занятий</div>
          <q-btn icon="close" flat round dense aria-label="Закрыть" @click="cancelForce" />
        </q-card-section>
        <q-card-section class="q-gutter-sm">
          <div class="text-negative">{{ forceError }}</div>
          <div v-for="booking in affectedPendingBookings" :key="booking.id" class="text-caption">
            {{ booking.date }} {{ booking.startTime }} — {{ booking.clientFirstName }} {{ booking.clientLastName }}
          </div>
          <q-checkbox
            v-model="forceAcknowledged"
            dark
            label="Я понимаю, что записи учеников будут отменены"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            unelevated
            color="negative"
            label="Удалить принудительно"
            :disable="!forceAcknowledged"
            :loading="saving"
            @click="confirmForceSave"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-inner-loading :showing="loading">
      <q-spinner size="36px" color="primary" />
    </q-inner-loading>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios';
import { computed, onMounted, reactive, ref } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, withAuth } from '@/stores/auth';
import type { Booking, BookingFormat, Schedule, ScheduleDay } from '@/types';

interface SchedulePayload {
  format: BookingFormat;
  maxParticipants?: number;
  days: ScheduleDay[];
}

type Preset = '5/2' | '2/2' | '1/1';

const loading = ref(true);
const saving = ref(false);
const days = ref<ScheduleDay[]>([]);
const bookings = ref<Booking[]>([]);
const form = reactive({ format: 'individual' as BookingFormat, maxParticipants: 1 });
const today = new Date();
const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const year = ref(today.getFullYear());
const monthIndex = ref(today.getMonth());
const selectedDates = ref<string[]>([]);
const cursorDate = ref<string | null>(dateKey(today));
const weekdayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const dayDialog = ref(false);
const dialogFormat = ref<BookingFormat>('individual');
const selectedHours = ref(Array.from({ length: 23 }, () => false));

const forceDialog = ref(false);
const forceError = ref('');
const forceAcknowledged = ref(false);
let pendingPayload: SchedulePayload | null = null;

const daysByDate = computed(() => new Map(days.value.map((day) => [day.date, day])));
const selectedCountLabel = computed(() => {
  const count = selectedDates.value.length;
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word = mod10 === 1 && mod100 !== 11 ? 'день' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'дня' : 'дней';
  return `выбрано ${count} ${word}`;
});
const editDateLabel = computed(() =>
  selectedDates.value.length === 1 ? selectedDates.value[0] : selectedCountLabel.value,
);

const monthTitle = computed(() =>
  new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(year.value, monthIndex.value, 1)),
);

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

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function changeMonth(delta: number) {
  const next = new Date(year.value, monthIndex.value + delta, 1);
  year.value = next.getFullYear();
  monthIndex.value = next.getMonth();
}

function isSelected(date: string) {
  return selectedDates.value.includes(date);
}

function isPastHour(hour: number): boolean {
  if (!selectedDates.value.length) return false;
  const includesToday = selectedDates.value.includes(todayKey);
  const includesFutureDate = selectedDates.value.some((date) => date > todayKey);
  if (includesToday && includesFutureDate) return false;
  if (!includesToday) return false;
  return hour <= today.getHours();
}

function toggleDate(date: string) {
  if (date < todayKey) return;
  cursorDate.value = date;
  if (isSelected(date)) selectedDates.value = selectedDates.value.filter((d) => d !== date);
  else selectedDates.value = [...selectedDates.value, date];
}

function hoursForSelectedDates(): boolean[] {
  const hours = Array.from({ length: 23 }, () => false);
  for (const day of days.value) {
    if (!isSelected(day.date)) continue;
    const start = Number(day.startTime.slice(0, 2));
    const end = Number(day.endTime.slice(0, 2));
    for (let hour = start; hour < end && hour < 23; hour++) {
      if (day.date === todayKey && hour <= today.getHours()) continue;
      hours[hour] = true;
    }
  }
  return hours;
}

function openDayDialog() {
  dialogFormat.value = form.format;
  selectedHours.value = hoursForSelectedDates();
  dayDialog.value = true;
}

function payloadWithDays(nextDays: ScheduleDay[]): SchedulePayload {
  return {
    format: form.format,
    maxParticipants: form.format === 'group' ? form.maxParticipants : undefined,
    days: nextDays,
  };
}

function sortDays(list: ScheduleDay[]): ScheduleDay[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

function isSlotCovered(booking: Booking, targetDays: ScheduleDay[]): boolean {
  const day = targetDays.find((d) => d.date === booking.date);
  return !!day && booking.startTime >= day.startTime && booking.endTime <= day.endTime;
}

function affectedBookings(targetDays: ScheduleDay[]): Booking[] {
  return bookings.value.filter((booking) => booking.status === 'confirmed' && !isSlotCovered(booking, targetDays));
}

const affectedPendingBookings = computed(() =>
  pendingPayload ? affectedBookings(pendingPayload.days) : [],
);

async function saveSchedule(payload: SchedulePayload, force = false): Promise<boolean> {
  const affected = affectedBookings(payload.days);
  if (affected.length > 0 && !force) {
    pendingPayload = payload;
    forceError.value = `Вы собираетесь отменить занятия, на которые записаны ученики (${affected.length}).`;
    forceAcknowledged.value = false;
    forceDialog.value = true;
    return false;
  }

  saving.value = true;
  try {
    const data = await withAuth('admin', async () => {
      applyToken('admin');
      const { data } = await api.updateSchedule({ ...payload, force });
      return data;
    });
    if (!data) return false;
    applySchedule(data);
    bookings.value = (await api.adminBookings()).data;
    Notify.create({
      type: 'positive',
      message: force && affected.length
        ? `Занятия удалены, отменено записей: ${affected.length}. Уведомления ученикам отправлены.`
        : 'Расписание сохранено',
    });
    return true;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      pendingPayload = payload;
      forceError.value = errorMessage(error);
      forceAcknowledged.value = false;
      forceDialog.value = true;
      return false;
    }
    Notify.create({ type: 'negative', message: errorMessage(error) });
    return false;
  } finally {
    saving.value = false;
  }
}

function applyDayDialog() {
  const chosen: number[] = [];
  selectedHours.value.forEach((on, hour) => {
    if (on) chosen.push(hour);
  });
  if (!chosen.length) {
    Notify.create({ type: 'negative', message: 'Выберите хотя бы один час' });
    return;
  }

  const rangeFor = (hours: number[]) => ({
    startTime: `${pad(hours[0])}:00`,
    endTime: `${pad(hours[hours.length - 1] + 1)}:00`,
  });
  const todayHours = chosen.filter((hour) => hour > today.getHours());
  const selectedDayPayload = selectedDates.value.flatMap((date) => {
    if (date === todayKey) {
      return todayHours.length ? [{ date, ...rangeFor(todayHours) }] : [];
    }
    return [{ date, ...rangeFor(chosen) }];
  });
  const nextDays = sortDays([
    ...days.value.filter((day) => !isSelected(day.date)),
    ...selectedDayPayload,
  ]);
  const payload: SchedulePayload = {
    format: dialogFormat.value,
    maxParticipants: dialogFormat.value === 'group' ? form.maxParticipants : undefined,
    days: nextDays,
  };
  void saveSchedule(payload).then((ok) => {
    if (ok) dayDialog.value = false;
  });
}

function makeDayOff() {
  const nextDays = days.value.filter((day) => !isSelected(day.date));
  void saveSchedule(payloadWithDays(nextDays)).then((ok) => {
    if (ok) selectedDates.value = [];
  });
}

function cancelForce() {
  forceDialog.value = false;
  pendingPayload = null;
  forceAcknowledged.value = false;
}

async function confirmForceSave() {
  if (!pendingPayload || !forceAcknowledged.value) return;
  const ok = await saveSchedule(pendingPayload, true);
  if (ok) {
    forceDialog.value = false;
    pendingPayload = null;
    forceAcknowledged.value = false;
    selectedDates.value = [];
  }
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function presetDates(preset: Preset): string[] {
  const firstOfMonth = new Date(year.value, monthIndex.value, 1);
  const start = cursorDate.value
    ? parseDateKey(cursorDate.value)
    : firstOfMonth.getFullYear() === today.getFullYear() && firstOfMonth.getMonth() === today.getMonth()
      ? today
      : firstOfMonth;
  const end = new Date(year.value, monthIndex.value + 1, 0);
  const startDay = Math.floor(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / 86400000);
  const result: string[] = [];
  for (let date = new Date(firstOfMonth); date <= end; date.setDate(date.getDate() + 1)) {
    const index = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) - startDay;
    if (index < 0) continue;
    const weekday = date.getDay();
    let working = false;
    if (preset === '5/2') working = weekday >= 1 && weekday <= 5;
    else if (preset === '2/2') working = index % 4 < 2;
    else working = index % 2 === 0;
    if (working) result.push(dateKey(date));
  }
  return result;
}

function applyPreset(preset: Preset) {
  const dates = presetDates(preset);
  const sameSelection =
    dates.length === selectedDates.value.length && dates.every((date) => isSelected(date));
  selectedDates.value = sameSelection ? [] : dates;
}

function applySchedule(schedule: Schedule) {
  form.format = schedule.format;
  form.maxParticipants = schedule.maxParticipants ?? 1;
  days.value = schedule.days.map((day) => ({ ...day }));
}

async function load() {
  applyToken('admin');
  loading.value = true;
  try {
    const [{ data: me }, { data: bs }] = await Promise.all([api.adminMe(), api.adminBookings()]);
    applySchedule(me.schedule);
    bookings.value = bs;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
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
  cursor: pointer;
}

.calendar-day.other-month {
  opacity: 0.45;
}

.calendar-day.working {
  background: #18351f;
}

.calendar-day.selected {
  border: 2px solid #ff9800;
  background: #3b2a10;
}

.calendar-day.cursor {
  box-shadow: inset 0 0 0 2px #fff;
}

.calendar-day.past,
.calendar-day:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.past-hour {
  opacity: 0.35;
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

.force-dialog-card {
  width: min(560px, calc(100vw - 24px));
  max-height: 90dvh;
  overflow: auto;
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

.hour-grid .q-btn.hour-selected {
  background: var(--q-primary) !important;
  color: white !important;
  border: 2px solid white !important;
}

.hour-grid .q-btn:not(.hour-selected) {
  background: transparent !important;
  border: 2px solid currentColor !important;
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
}
</style>
