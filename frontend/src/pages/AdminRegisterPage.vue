<template>
  <q-page class="q-pa-md flex flex-center">
    <q-card style="max-width: 480px; width: 100%" flat bordered>
      <q-card-section>
        <div class="text-h5">Регистрация администратора</div>
        <div class="text-caption text-grey-7 q-mt-xs">
          После регистрации сразу откроется настройка расписания
        </div>
      </q-card-section>

      <q-form @submit="submit" class="q-gutter-md q-px-md">
        <q-input v-model="form.firstName" label="Имя" outlined dense :rules="[required]" />
        <q-input v-model="form.lastName" label="Фамилия" outlined dense :rules="[required]" />
        <q-input
          v-model="form.phone"
          label="Телефон"
          mask="+7 (###) ###-##-##"
          unmasked-value
          outlined
          dense
          :rules="[required]"
        />
        <q-input v-model="form.businessName" label="Название бизнеса (необязательно)" outlined dense />

        <div class="text-caption text-grey-7">
          Авторизация по номеру телефона, тестовый код подтверждения: <b>0000</b>
        </div>

        <q-btn unelevated color="primary" type="submit" label="Зарегистрироваться" :loading="loading" class="full-width" />
      </q-form>
      <q-card-actions align="center">
        <q-btn flat color="primary" label="Уже есть аккаунт? Войти" to="/admin/login" />
      </q-card-actions>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { setSession } from '@/stores/auth';

const router = useRouter();
const loading = ref(false);
const form = reactive({ firstName: '', lastName: '', phone: '', businessName: '' });

const required = (v: string) => !!v?.trim() || 'Обязательное поле';

async function submit() {
  loading.value = true;
  try {
    const { data } = await api.registerAdmin({ ...form });
    setSession('admin', data.accessToken, data.user);
    Notify.create({ type: 'positive', message: `Календарь создан: ${data.slug}` });
    await router.push('/admin/schedule');
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>
