<template>
  <q-dialog :model-value="authDialog.visible" persistent @hide="onHide">
    <q-card style="min-width: 340px; max-width: 440px">
      <q-card-section>
        <div class="text-h6">{{ authDialog.title }}</div>
        <div class="text-caption text-grey-7 q-mt-xs">{{ authDialog.message }}</div>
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

        <q-card-actions align="right" class="q-px-none">
          <q-btn
            v-if="step === 2"
            flat
            dense
            color="grey-7"
            label="Изменить телефон"
            :disable="loading"
            @click="step = 1"
          />
          <q-space />
          <q-btn flat label="Отмена" color="grey-7" :disable="loading" @click="close" />
          <q-btn
            unelevated
            :color="authDialog.role === 'admin' ? 'primary' : 'teal'"
            type="submit"
            :label="step === 1 ? 'Получить код' : 'Войти'"
            :loading="loading"
          />
        </q-card-actions>
      </q-form>

      <q-card-actions v-if="authDialog.role === 'admin'" align="left" class="q-pt-none">
        <q-btn
          flat
          dense
          color="primary"
          label="Зарегистрировать бизнес"
          @click="goRegister"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, authDialog, clearSession, resolveAuthDialog, setSession } from '@/stores/auth';

const router = useRouter();
const phone = ref('');
const code = ref('');
const step = ref<1 | 2>(1);
const loading = ref(false);

watch(
  () => authDialog.visible,
  (visible) => {
    if (visible) {
      phone.value = '';
      code.value = '';
      step.value = 1;
    }
  },
);

function close() {
  resolveAuthDialog(false);
}

function onHide() {
  resolveAuthDialog(false);
}

function goRegister() {
  close();
  void router.push('/admin/register');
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
    setSession(authDialog.role, data.accessToken, data.user);
    applyToken(authDialog.role);
    if (authDialog.role === 'admin') {
      try {
        await api.adminMe();
      } catch (error) {
        // Откатываем сессию, если номер не принадлежит администратору
        clearSession('admin');
        applyToken(null);
        throw new Error(
          errorMessage(error).includes('бизнес')
            ? errorMessage(error)
            : 'Этот номер не зарегистрирован как администратор',
        );
      }
    }
    Notify.create({ type: 'positive', message: 'Вы вошли в систему' });
    resolveAuthDialog(true);
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : errorMessage(error),
    });
  } finally {
    loading.value = false;
  }
}
</script>
