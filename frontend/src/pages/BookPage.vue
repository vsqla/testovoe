<template>
  <q-page class="q-pa-lg">
    <div class="q-mx-auto" style="max-width: 860px">
      <q-inner-loading :showing="loading">
        <q-spinner size="36px" color="primary" />
      </q-inner-loading>

      <template v-if="!loading && publicAdmin">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-h5">{{ publicAdmin.businessName || publicAdmin.adminName }}</div>
            <div class="text-caption text-grey-7 q-mt-xs">
              Мастер: {{ publicAdmin.adminName }} ·
              {{ publicAdmin.schedule.format === 'group' ? `групповая запись, до ${publicAdmin.schedule.maxParticipants} чел.` : 'индивидуальная запись' }}
              · слот 60 минут
            </div>
          </q-card-section>
        </q-card>

        <div class="row q-col-gutter-md q-mt-md">
          <div class="col-12 col-md-5">
            <q-card flat bordered>
              <q-card-section>
                <div class="text-subtitle1 q-mb-sm">Выберите дату</div>
                <q-date
                  v-model="selectedDate"
                  mask="YYYY-MM-DD"
                  :options="dateOptions"
                  :locale="ruLocale"
                  minimal
                  landscape
                  class="full-width"
                  @update:model-value="onSelectDate"
                />
                <div class="text-caption text-grey-6 q-mt-sm">
                  <template v-if="selectedScheduleDay">
                    Рабочие часы {{ selectedDate }}: {{ selectedScheduleDay.startTime }}–{{ selectedScheduleDay.endTime }}
                  </template>
                  <template v-else>
                    Даты и часы записи задаёт мастер
                  </template>
                </div>
              </q-card-section>
            </q-card>
          </div>

          <div class="col-12 col-md-7">
            <q-card flat bordered>
              <q-card-section>
                <div class="text-subtitle1 q-mb-sm">Свободное время · {{ selectedDate }}</div>
                <div v-if="!selectedDay?.slots.length" class="text-grey-7">
                  На этот день доступных слотов нет
                </div>
                <div class="row q-gutter-sm">
                  <q-btn
                    v-for="slot in selectedDay?.slots || []"
                    :key="slot.start"
                    :disable="slot.available === 0"
                    :color="slot.available === 0 ? 'grey-6' : 'primary'"
                    :outline="slot.available > 0"
                    no-caps
                    @click="openBooking(slot.start)"
                  >
                    {{ slot.start }}–{{ slot.end }}
                    <q-badge v-if="slot.available > 0" color="positive" class="q-ml-sm">
                      {{ slot.available > 1 ? `осталось ${slot.available}` : 'свободно' }}
                    </q-badge>
                    <q-badge v-else color="grey-7" class="q-ml-sm">занято</q-badge>
                  </q-btn>
                </div>
              </q-card-section>
            </q-card>
          </div>
        </div>
      </template>

      <q-dialog v-model="dialog" persistent>
        <q-card style="min-width: 360px; max-width: 440px">
          <q-card-section class="row items-start justify-between q-pb-none">
            <div>
              <div class="text-h6">Запись на {{ selectedDate }}, {{ selectedTime }}</div>
              <div class="text-caption text-grey-7 q-mt-xs">
                {{ publicAdmin?.businessName || publicAdmin?.adminName }}
              </div>
            </div>
            <q-btn icon="close" flat round dense aria-label="Закрыть" :disable="submitting" @click="closeDialog" />
          </q-card-section>

          <q-form @submit="dialogStep === 1 ? requestCode() : confirmBooking()">
            <q-card-section class="q-gutter-md">
              <template v-if="dialogStep === 1">
                <q-input v-model="bookingForm.firstName" label="Имя" outlined dense :rules="[required]" />
                <q-input v-model="bookingForm.lastName" label="Фамилия" outlined dense :rules="[required]" />
                <q-input
                  v-model="bookingForm.phone"
                  label="Телефон"
                  mask="+7 (###) ###-##-##"
                  unmasked-value
                  outlined
                  dense
                  :rules="[required]"
                />
              </template>
              <template v-else>
                <q-banner rounded class="bg-blue-1 text-primary">
                  Введите тестовый код подтверждения: <b>0000</b>
                </q-banner>
                <q-input
                  v-model="code"
                  label="Код из SMS"
                  outlined
                  dense
                  maxlength="4"
                  autofocus
                  :rules="[(v: string) => v.length === 4 || 'Введите 4 цифры']"
                />
              </template>
            </q-card-section>

            <q-card-actions align="right">
              <q-btn flat label="Отмена" color="grey-7" @click="closeDialog" :disable="submitting" />
              <q-btn
                unelevated
                color="primary"
                type="submit"
                :label="dialogStep === 1 ? 'Получить код' : 'Подтвердить запись'"
                :loading="submitting"
              />
            </q-card-actions>
          </q-form>
        </q-card>
      </q-dialog>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, setSession } from '@/stores/auth';
import type { DaySlots, PublicAdmin } from '@/types';

const route = useRoute();
const slug = String(route.params.slug);
const loading = ref(true);
const publicAdmin = ref<PublicAdmin | null>(null);
const days = ref<DaySlots[]>([]);
const selectedDate = ref('');
const selectedTime = ref('');

const dialog = ref(false);
const dialogStep = ref<1 | 2>(1);
const submitting = ref(false);
const code = ref('');
const bookingForm = reactive({ firstName: '', lastName: '', phone: '' });

const ruLocale = {
  days: 'Воскресенье_Понедельник_Вторник_Среда_Четверг_Пятница_Суббота'.split('_'),
  daysShort: 'Вс_Пн_Вт_Ср_Чт_Пт_Сб'.split('_'),
  months: 'Январь_Февраль_Март_Апрель_Май_Июнь_Июль_Август_Сентябрь_Октябрь_Ноябрь_Декабрь'.split('_'),
  monthsShort: 'Янв_Фев_Мар_Апр_Май_Июн_Июл_Авг_Сен_Окт_Ноя_Дек'.split('_'),
};

const selectedDay = computed(() => days.value.find((d) => d.date === selectedDate.value));
const selectedScheduleDay = computed(() =>
  publicAdmin.value?.schedule.days.find((d) => d.date === selectedDate.value),
);

const required = (v: string) => !!v?.trim() || 'Обязательное поле';

function dateOptions(date: string): boolean {
  const iso = date.replace(/\//g, '-'); // QDate передаёт options в формате YYYY/MM/DD
  const today = new Date().toISOString().slice(0, 10);
  if (iso < today) return false;
  return !!publicAdmin.value?.schedule.days.some((d) => d.date === iso);
}

async function onSelectDate(date: string) {
  selectedDate.value = date;
  try {
    const { data } = await api.publicSlots(slug, { date });
    const day = data.days[0];
    const idx = days.value.findIndex((d) => d.date === date);
    if (idx >= 0) days.value[idx] = day;
    else days.value.push(day);
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  }
}

async function loadSlots() {
  const { data } = await api.publicSlots(slug, {});
  days.value = data.days;
  if (!days.value.some((d) => d.date === selectedDate.value)) {
    selectedDate.value = days.value.find((d) => d.workingDay)?.date || days.value[0]?.date || '';
  }
}

async function load() {
  loading.value = true;
  try {
    const { data } = await api.publicAdmin(slug);
    publicAdmin.value = data;
    await loadSlots();
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

function openBooking(start: string) {
  selectedTime.value = start;
  dialogStep.value = 1;
  code.value = '';
  dialog.value = true;
}

function closeDialog() {
  dialog.value = false;
}

async function requestCode() {
  submitting.value = true;
  try {
    await api.requestCode(bookingForm.phone);
    dialogStep.value = 2;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    submitting.value = false;
  }
}

async function confirmBooking() {
  submitting.value = true;
  try {
    const verified = await api.verifyCode({
      phone: bookingForm.phone,
      code: code.value,
      firstName: bookingForm.firstName,
      lastName: bookingForm.lastName,
    });
    setSession('client', verified.data.accessToken, verified.data.user);
    applyToken('client');
    await api.createBooking({
      slug,
      date: selectedDate.value,
      startTime: selectedTime.value,
      ...bookingForm,
    });
    Notify.create({ type: 'positive', message: 'Вы успешно записаны!' });
    closeDialog();
    await loadSlots();
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
    if (errorMessage(error).includes('занят')) await loadSlots();
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>
