<template>
  <q-dialog persistent :model-value="authDialog.visible" @hide="onHide">
    <q-card class="auth-dialog-card">
      <q-card-section class="row items-start justify-between q-pa-xs">
        <div class="text-h4 q-pl-none">{{ authDialog.title }}</div>
        <q-btn icon="close" outline dense aria-label="Закрыть" @click="closeDialog" />
      </q-card-section>
      <q-form @submit="requestCode" class="q-px-sm q-pt-md">
        <q-input
          v-model="phone"
          class="phone-field"
          label="Телефон"
          standout
          mask="+7 (###) ###-##-##"
          unmasked-value
          outlined
          :rules="[(v: string) => !!v || 'Укажите телефон']"
        />
        <q-card-actions class="q-px-none justify-center">
          <!-- <q-btn outline label="Регистрация" @click="openRegister" /> -->
          <q-btn outline type="submit" label="Получить код" :loading="loading" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { authDialog, otpDialog, resolveAuthDialog } from '@/stores/auth';

const phone = ref('');
const loading = ref(false);

watch(
  () => authDialog.visible,
  (visible) => {
    if (visible) {
      phone.value = '';
      otpDialog.registering = false;
    }
  },
);

function onHide() {
  resolveAuthDialog(false);
}

function closeDialog() {
  resolveAuthDialog(false);
}

function openRegister() {
  otpDialog.registering = true;
  void requestCode();
}

async function requestCode() {
  loading.value = true;
  try {
    const { data } = await api.requestCode(phone.value);
    otpDialog.phone = phone.value;
    otpDialog.role = authDialog.role;
    otpDialog.needsName = false;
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
  border: 2px solid white;
  border-radius: 0;
}
</style>
