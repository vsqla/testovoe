<template>
  <q-page class="q-pa-md">
    <div class="q-mx-auto" style="max-width: 860px">
      <div class="text-h5 q-mb-md">Настройка расписания</div>

      <q-inner-loading :showing="loading">
        <q-spinner size="36px" color="primary" />
      </q-inner-loading>

      <template v-if="!loading">
        <q-card flat bordered>
          <q-card-section class="q-gutter-md">
            <div>
              <div class="text-subtitle2 q-mb-sm">Рабочие дни</div>
              <q-btn-toggle
                v-model="form.workingDays"
                no-caps
                toggle-color="primary"
                multiple
                :options="dayOptions"
              />
            </div>

            <div class="row q-gutter-md">
              <q-time v-model="form.startTime" format24h label="Начало" outlined style="width: 180px" />
              <q-time v-model="form.endTime" format24h label="Окончание" outlined style="width: 180px" />
              <div class="column justify-center">
                <div class="text-caption text-grey-7">Длительность записи фиксирована — 60 минут</div>
              </div>
            </div>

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
          </q-card-section>

          <q-card-actions align="right">
            <q-btn unelevated color="primary" label="Сохранить расписание" :loading="saving" @click="save" />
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
import { applyToken } from '@/stores/auth';
import type { AdminProfile, DaySlots, Schedule } from '@/types';

const loading = ref(true);
const saving = ref(false);
const adminProfile = ref<AdminProfile | null>(null);
const preview = ref<DaySlots[]>([]);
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
  workingDays: [1, 2, 3, 4, 5] as number[],
  startTime: '09:00',
  endTime: '18:00',
  format: 'individual' as 'individual' | 'group',
  maxParticipants: 1 as number,
});

function applySchedule(s: Schedule) {
  form.workingDays = [...s.workingDays];
  form.startTime = s.startTime;
  form.endTime = s.endTime;
  form.format = s.format;
  form.maxParticipants = s.maxParticipants ?? 1;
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
    applyToken('admin');
    const { data } = await api.updateSchedule({
      workingDays: form.workingDays,
      startTime: form.startTime,
      endTime: form.endTime,
      format: form.format,
      maxParticipants: form.format === 'group' ? form.maxParticipants : undefined,
    });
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
