<template>
  <q-dialog :model-value="profileDialog.visible" persistent>
    <q-card class="profile-dialog-card">
      <q-card-section class="row items-start justify-between q-pb-none">
        <div class="text-h5">{{ profileDialog.role === 'admin' ? 'Создание бизнеса' : 'Заполните профиль' }}</div>
        <q-btn icon="close" flat round dense aria-label="Закрыть" @click="profileDialog.visible = false" />
      </q-card-section>
      <q-form @submit="save" class="q-gutter-md q-pa-md">
        <q-input v-model="profileDialog.firstName" label="Имя" outlined :rules="[required]" />
        <q-input v-model="profileDialog.lastName" label="Фамилия" outlined :rules="[required]" />
        <q-input v-if="profileDialog.role === 'admin'" v-model="profileDialog.businessName" label="Название бизнеса" outlined :rules="[required]" />
        <q-card-actions align="right">
          <q-btn unelevated type="submit" label="Продолжить" :loading="loading" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { profileDialog, setSession, applyToken } from '@/stores/auth';

const router = useRouter();
const loading = ref(false);
const required = (value: string) => !!value?.trim() || 'Обязательное поле';

async function save() {
  loading.value = true;
  try {
    const { data } = await api.updateProfile({
      firstName: profileDialog.firstName,
      lastName: profileDialog.lastName,
    });
    setSession(profileDialog.role, data.accessToken, data.user);
    applyToken(profileDialog.role);
    if (profileDialog.role === 'admin') {
      const created = await api.registerCurrentAdmin(profileDialog.businessName);
      setSession('admin', created.data.accessToken, created.data.user);
      applyToken('admin');
    }
    profileDialog.visible = false;
    await router.push(profileDialog.role === 'admin' ? '/admin/schedule' : '/client/bookings');
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.profile-dialog-card {
  width: min(440px, calc(100vw - 24px));
  background: rgba(18, 18, 18, 0.96);
  color: white;
  border-radius: 0;
}
</style>
