<template>
  <q-page class="q-pa-md">
    <div class="q-mx-auto" style="max-width: 920px">
      <div class="text-h5 q-mb-md">Настройка расписания</div>

      <q-inner-loading :showing="loading">
        <q-spinner size="36px" color="primary" />
      </q-inner-loading>

      <template v-if="!loading">
        <q-card flat bordered>
          <q-card-section class="q-gutter-md">
            <div>
              <div class="text-subtitle2 q-mb-sm">Формат записи</div>
              <q-option-group
                v-model="form.format"
                :options="[
                  { label: 'Индивидуальный — один клиент на время', value: 'individual' },
                  { label: 'Групповой — несколько клиентов на время', value: 'group' },
                ]"
                type="radio"
                color="primary"
              />
              <q-input
                v-if="form.format === 'group'"
                v-model.number="form.maxParticipants"
                label="Максимальное количество участников"
                type="number"
                min="1"
                max="100"
                outlined
                dense
                style="max-width: 320px"
                class="q-mt-sm"
              />
            </div>
            <div class="text-caption text-grey-7">
              Длительность записи фиксирована — 60 минут. Часы задаются отдельно для каждой календарной даты;
              даты без настроек считаются выходными.
            </div>
          </q-card-section>
        </q-card>

        <q-card flat bordered class="q-mt-md">
          <q-card-section>
            <div class="text-subtitle1">Рабочие календарные даты и часы</div>
            <div class="text-caption text-grey-7 q-mt-xs">
              Добавьте нужные даты вручную или диапазоном, затем при необходимости измените часы отдельной даты
              или удалите её (выходной).
            </div>
          </q-card-section>

          <q-separator />

          <q-card-section class="q-gutter-md">
            <div class="text-subtitle2">Добавить одну дату</div>
            <div class="row items-center q-gutter-sm">
              <q-input v-model="single.date" type="date" label="Дата" outlined dense style="width: 180px" />
              <q-input v-model="single.startTime" type="time" label="Начало" outlined dense style="width: 140px" />
              <q-input v-model="single.endTime" type="time" label="Окончание" outlined dense style="width: 140px" />
              <q-btn unelevated color="primary" icon="add" label="Добавить" no-caps @click="addSingle" />
            </div>

            <q-separator />

            <div class="text-subtitle2">Добавить диапазон дат</div>
            <div class="row items-center q-gutter-sm">
              <q-input v-model="range.from" type="date" label="С" outlined dense style="width: 180px" />
              <q-input v-model="range.to" type="date" label="По" outlined dense style="width: 180px" />
              <q-input v-model="range.startTime" type="time" label="Начало" outlined dense style="width: 140px" />
              <q-input v-model="range.endTime" type="time" label="Окончание" outlined dense style="width: 140px" />
            </div>
            <div class="row items-center q-gutter-md q-mt-sm">
              <div>
                <div class="text-caption text-grey-7 q-mb-xs">Дни недели в диапазоне</div>
                <q-btn-group push>
                  <q-btn
                    v-for="day in dayOptions"
                    :key="day.value"
                    :label="day.label"
                    push
                    no-caps
                    :color="range.weekdays.includes(day.value) ? 'primary' : 'grey-5'"
                    :text-color="range.weekdays.includes(day.value) ? 'white' : 'grey-8'"
                    @click="toggleRangeWeekday(day.value)"
                  />
                </q-btn-group>
              </div>
              <q-checkbox
                v-model="range.overwrite"
                label="Перезаписать часы уже добавленных дат"
                dense
              />
              <q-btn unelevated color="teal" icon="date_range" label="Сформировать даты" no-caps @click="addRange" />
            </div>
          </q-card-section>

          <q-separator />

          <q-card-section>
            <div class="row items-center q-mb-sm">
              <div class="text-subtitle2">Настроенные даты: {{ days.length }}</div>
              <q-space />
              <q-btn
                v-if="days.length"
                flat
                dense
                color="negative"
                icon="delete_sweep"
                label="Очистить все"
                @click="clearDays"
              />
            </div>

            <div v-if="!days.length" class="text-grey-7 text-body2 q-py-sm">
              Пока нет ни одной рабочей даты. Добавьте дату или диапазон выше.
            </div>

            <q-list v-else bordered separator class="rounded-borders">
              <q-item v-for="day in days" :key="day.date" dense>
                <q-item-section avatar style="min-width: 150px">
                  <q-icon name="event_available" color="primary" size="18px" class="q-mr-xs" />
                  {{ day.date }}
                </q-item-section>
                <q-item-section>
                  <div class="row items-center q-gutter-sm">
                    <q-input
                      v-model="day.startTime"
                      type="time"
                      outlined
                      dense
                      hide-bottom-space
                      style="width: 115px"
                      aria-label="Начало"
                    />
                    <span>—</span>
                    <q-input
                      v-model="day.endTime"
                      type="time"
                      outlined
                      dense
                      hide-bottom-space
                      style="width: 115px"
                      aria-label="Окончание"
                    />
                  </div>
                </q-item-section>
                <q-item-section side>
                  <q-btn flat dense color="negative" icon="delete_outline" @click="removeDay(day.date)">
                    <q-tooltip>Сделать выходной</q-tooltip>
                  </q-btn>
                </q-item-section>
              </q-item>
            </q-list>
          </q-card-section>

          <q-card-actions align="right">
            <q-btn
              unelevated
              color="primary"
              label="Сохранить расписание"
              :loading="saving"
              :disable="!days.length"
              @click="save"
            />
          </q-card-actions>
        </q-card>

        <q-card v-if="adminProfile" flat bordered class="q-mt-md bg-blue-1">
          <q-card-section>
            <div class="text-subtitle1">Ссылка на ваш календарь</div>
            <div class="row items-center q-gutter-sm q-mt-sm">
              <q-input :model-value="adminProfile.calendarUrl" readonly outlined dense class="col" />
              <q-btn color="primary" icon="content_copy" label="Копировать" @click="copyLink" />
              <q-btn flat color="primary" icon="open_in_new" label="Открыть" :href="adminProfile.calendarUrl" target="_blank" />
            </div>
          </q-card-section>
        </q-card>

        <q-card v-if="preview.length" flat bordered class="q-mt-md">
          <q-card-section>
            <div class="text-subtitle1 q-mb-sm">Доступные слоты (ближайшие дни)</div>
            <div v-for="day in preview" :key="day.date" class="q-mb-sm">
              <div class="text-caption text-weight-medium">{{ day.date }}</div>
              <div v-if="!day.workingDay" class="text-caption text-grey-6">Выходной</div>
              <div v-else class="row q-gutter-xs q-mt-xs">
                <q-chip
                  v-for="slot in day.slots"
                  :key="slot.start"
                  dense
                  :color="slot.available > 0 ? 'positive' : 'grey-5'"
                  text-color="white"
                >
                  {{ slot.start }} · {{ slot.available > 0 ? `свободно ${slot.available}` : 'занято' }}
                </q-chip>
              </div>
            </div>
          </q-card-section>
        </q-card>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, withAuth } from '@/stores/auth';
import { datesInRange, isoWeekday } from '@/utils/date';
import type { AdminProfile, DaySlots, Schedule, ScheduleDay } from '@/types';

const loading = ref(true);
const saving = ref(false);
const adminProfile = ref<AdminProfile | null>(null);
const preview = ref<DaySlots[]>([]);
const days = ref<ScheduleDay[]>([]);

const dayOptions = [
  { label: 'Пн', value: 1 },
  { label: 'Вт', value: 2 },
  { label: 'Ср', value: 3 },
  { label: 'Чт', value: 4 },
  { label: 'Пт', value: 5 },
  { label: 'Сб', value: 6 },
  { label: 'Вс', value: 7 },
];

const form = reactive({
  format: 'individual' as 'individual' | 'group',
  maxParticipants: 1 as number,
});

const single = reactive({ date: '', startTime: '09:00', endTime: '18:00' });
const range = reactive({
  from: '',
  to: '',
  startTime: '09:00',
  endTime: '18:00',
  weekdays: [1, 2, 3, 4, 5] as number[],
  overwrite: true,
});

function toggleRangeWeekday(value: number) {
  range.weekdays = range.weekdays.includes(value)
    ? range.weekdays.filter((d) => d !== value)
    : [...range.weekdays, value].sort((a, b) => a - b);
}

function sortDays() {
  days.value.sort((a, b) => a.date.localeCompare(b.date));
}

function addSingle() {
  if (!single.date) {
    Notify.create({ type: 'warning', message: 'Выберите дату' });
    return;
  }
  const entry: ScheduleDay = {
    date: single.date,
    startTime: single.startTime,
    endTime: single.endTime,
  };
  mergeDays([entry], true);
}

function addRange() {
  const dates = datesInRange(range.from, range.to).filter((d) =>
    range.weekdays.includes(isoWeekday(d)),
  );
  if (!dates.length) {
    Notify.create({ type: 'warning', message: 'В диапазоне нет дат с выбранными днями недели' });
    return;
  }
  mergeDays(
    dates.map((date) => ({ date, startTime: range.startTime, endTime: range.endTime })),
    range.overwrite,
  );
  Notify.create({ type: 'positive', message: `Добавлено дат: ${dates.length}` });
}

function mergeDays(incoming: ScheduleDay[], overwrite: boolean) {
  const byDate = new Map(days.value.map((d) => [d.date, { ...d }]));
  for (const day of incoming) {
    if (overwrite || !byDate.has(day.date)) {
      byDate.set(day.date, { ...day });
    }
  }
  days.value = [...byDate.values()];
  sortDays();
}

function removeDay(date: string) {
  days.value = days.value.filter((d) => d.date !== date);
}

function clearDays() {
  days.value = [];
}

function applySchedule(s: Schedule) {
  form.format = s.format;
  form.maxParticipants = s.maxParticipants ?? 1;
  days.value = s.days.map((d) => ({ ...d }));
  sortDays();
}

async function load() {
  loading.value = true;
  applyToken('admin');
  try {
    const { data } = await api.adminMe();
    adminProfile.value = data.adminProfile;
    applySchedule(data.schedule);
    await loadPreview();
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

async function loadPreview() {
  if (!adminProfile.value) return;
  const { data } = await api.publicSlots(adminProfile.value.slug, {});
  preview.value = data.days.slice(0, 7);
}

async function save() {
  saving.value = true;
  try {
    const data = await withAuth(
      'admin',
      async () => {
        applyToken('admin');
        const { data } = await api.updateSchedule({
          format: form.format,
          maxParticipants: form.format === 'group' ? form.maxParticipants : undefined,
          days: days.value.map((d) => ({ date: d.date, startTime: d.startTime, endTime: d.endTime })),
        });
        return data;
      },
      {
        title: 'Вход для сохранения',
        message: 'Войдите по номеру телефона, чтобы сохранить расписание',
      },
    );
    if (!data) return;
    applySchedule(data);
    await loadPreview();
    Notify.create({ type: 'positive', message: 'Расписание сохранено' });
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    saving.value = false;
  }
}

async function copyLink() {
  if (!adminProfile.value) return;
  try {
    await navigator.clipboard.writeText(adminProfile.value.calendarUrl);
    Notify.create({ type: 'positive', message: 'Ссылка скопирована' });
  } catch {
    Notify.create({ message: 'Скопируйте ссылку вручную из поля выше' });
  }
}

onMounted(load);
</script>
