<template>
  <q-page class="q-pa-md flex flex-center">
    <q-card style="max-width: 440px; width: 100%" flat bordered>
      <q-card-section>
        <div class="text-h5">Вход клиента</div>
        <div class="text-caption text-grey-7 q-mt-xs">
          После входа будут доступны все ваши записи и отмена
        </div>
      </q-card-section>

      <q-form @submit="step === 1 ? requestCode() : verify()" class="q-gutter-md q-px-md">
        <q-input
          v-model="phone"
          label="Телефон"
          mask="+7 (###) ###-##-##"
          unmasked-value
          outlined
          dense
          :disable="step === 2"
          :rules="[(v: string) => !!v || 'Укажите телефон']"
        />

        <template v-if="step === 2">
          <q-banner rounded class="bg-blue-1 text-primary">
            Тестовый код подтверждения: <b>0000</b>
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

        <q-btn
          unelevated
          color="teal"
          :label="step === 1 ? 'Получить код' : 'Подтвердить'"
          type="submit"
          :loading="loading"
          class="full-width"
        />
        <q-btn v-if="step === 2" flat dense label="Изменить телефон" @click="step = 1" />
      </q-form>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { setSession } from '@/stores/auth';

const router = useRouter();
const route = useRoute();
const phone = ref('');
const code = ref('');
const step = ref<1 | 2>(1);
const loading = ref(false);

function safeRedirect(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : fallback;
}

async function requestCode() {
  loading.value = true;
  try {
    await api.requestCode(phone.value);
    step.value = 2;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}

async function verify() {
  loading.value = true;
  try {
    const { data } = await api.verifyCode({ phone: phone.value, code: code.value });
    setSession('client', data.accessToken, data.user);
    await router.push(safeRedirect(route.query.redirect, '/client/bookings'));
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>
