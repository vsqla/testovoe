<template>
  <q-dialog :model-value="registerDialog.visible" @hide="registerDialog.visible = false">
    <q-card class="register-dialog-card">
      <q-card-section>
        <div class="text-h5">Регистрация</div>
      </q-card-section>
      <q-form @submit="submit" class="q-gutter-md q-pa-md">
        <q-input v-model="firstName" label="Имя" outlined :rules="[required]" />
        <q-input v-model="lastName" label="Фамилия" outlined :rules="[required]" />
        <q-input v-model="phone" label="+7 (___) ___-__-__" mask="+7 (###) ###-##-##" unmasked-value outlined :rules="[required]" />
        <q-input v-if="registerDialog.role === 'admin'" v-model="businessName" label="Название бизнеса" outlined />
        <q-card-actions align="right">
          <q-btn flat label="Отмена" @click="registerDialog.visible = false" />
          <q-btn unelevated type="submit" :loading="loading" :label="submitLabel" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { otpDialog, registerDialog, setSession } from '@/stores/auth';

const router = useRouter();
const firstName = ref('');
const lastName = ref('');
const phone = ref('');
const businessName = ref('');
const step = ref(1);
const loading = ref(false);
const required = (value: string) => !!value?.trim() || 'Обязательное поле';

const submitLabel = computed(() =>
  registerDialog.role === 'client' ? 'Получить код' : 'Зарегистрироваться',
);

async function submit() {
  loading.value = true;
  try {
    if (registerDialog.role === 'admin') {
      const { data } = await api.registerAdmin({
        firstName: firstName.value,
        lastName: lastName.value,
        phone: phone.value,
        businessName: businessName.value || undefined,
      });
      setSession('admin', data.accessToken, data.user);
      registerDialog.visible = false;
      await router.push('/admin/schedule');
      return;
    }

    if (step.value === 1) {
      await api.requestCode(phone.value);
      otpDialog.phone = phone.value;
      otpDialog.role = 'client';
      otpDialog.needsName = false;
      otpDialog.registering = true;
      otpDialog.firstName = firstName.value;
      otpDialog.lastName = lastName.value;
      registerDialog.visible = false;
      otpDialog.visible = true;
      return;
    }
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.register-dialog-card {
  width: min(440px, calc(100vw - 24px));
  height: 430px;
  overflow: auto;
  background: rgba(18, 18, 18, 0.96);
  color: white;
  border: 3px solid white;
  border-radius: 0;
}
</style>
