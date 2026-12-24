<template>
  <q-page class="q-pa-md flex flex-center">
    <q-card style="max-width: 440px; width: 100%" flat bordered>
      <q-card-section>
        <div class="text-h5">Вход администратора</div>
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
          color="primary"
          :type="'submit'"
          :label="step === 1 ? 'Получить код' : 'Войти'"
          :loading="loading"
          class="full-width"
        />
        <q-btn v-if="step === 2" flat dense label="Изменить телефон" @click="step = 1" />
      </q-form>

      <q-card-actions align="center">
        <q-btn flat color="primary" label="Зарегистрировать бизнес" to="/admin/register" />
      </q-card-actions>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, auth, clearSession, setSession } from '@/stores/auth';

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
    setSession('admin', data.accessToken, data.user);
    applyToken('admin');
    await api.adminMe();
    await router.push(safeRedirect(route.query.redirect, '/admin/schedule'));
  } catch (error) {
    clearSession('admin');
    applyToken(auth.clientToken ? 'client' : null);
    Notify.create({
      type: 'negative',
      message: errorMessage(error).includes('бизнес')
        ? 'Бизнес для этого номера не найден. Зарегистрируйте бизнес'
        : 'Этот номер не зарегистрирован как администратор',
    });
  } finally {
    loading.value = false;
  }
}
</script>
