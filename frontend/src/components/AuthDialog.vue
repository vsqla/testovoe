<template>
  <q-dialog :model-value="authDialog.visible" @hide="onHide">
    <q-card class="auth-dialog-card">
      <q-card-section><div class="text-h4">{{ authDialog.title }}</div></q-card-section>
      <q-form @submit="requestCode" class="q-pa-md">
        <q-input
          v-model="phone"
          label="+7 (___) ___-__-__"
          mask="+7 (###) ###-##-##"
          unmasked-value
          outlined
          :rules="[(v: string) => !!v || 'Укажите телефон']"
        />
        <q-card-actions align="right" class="q-px-none">
          <q-btn unelevated type="submit" label="Получить код" :loading="loading" />
        </q-card-actions>
      </q-form>
      <q-card-actions align="left">
        <q-btn flat label="Регистрация" @click="openRegister" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { authDialog, otpDialog, registerDialog, resolveAuthDialog } from '@/stores/auth';

const phone = ref('');
const loading = ref(false);

watch(
  () => authDialog.visible,
  (visible) => {
    if (visible) phone.value = '';
  },
);

function onHide() {
  resolveAuthDialog(false);
}

function openRegister() {
  registerDialog.role = authDialog.role;
  registerDialog.visible = true;
  resolveAuthDialog(false);
}

async function requestCode() {
  loading.value = true;
  try {
    const { data } = await api.requestCode(phone.value);
    otpDialog.phone = phone.value;
    otpDialog.role = authDialog.role;
    otpDialog.needsName = false;
    otpDialog.registering = false;
    otpDialog.firstName = '';
    otpDialog.lastName = '';
    resolveAuthDialog(false);
    otpDialog.visible = true;
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.auth-dialog-card {
  width: min(440px, calc(100vw - 24px));
  background: rgba(18, 18, 18, 0.96);
  color: white;
  border: 3px solid white;
  border-radius: 0;
}
</style>
