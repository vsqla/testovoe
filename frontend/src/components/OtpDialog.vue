<template>
  <q-dialog :model-value="otpDialog.visible" @hide="otpDialog.visible = false">
    <q-card class="otp-dialog-card">
      <q-card-section>
        <div class="text-h5">Код подтверждения</div>
        <div class="text-caption">Введите код из SMS</div>
      </q-card-section>
      <q-card-section>
        <div class="otp-input-row">
          <input
            v-for="index in 4"
            :key="index"
            ref="inputs"
            class="otp-input"
            :value="digits[index - 1]"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="1"
            @input="onInput(index - 1, $event)"
            @keydown="onKeydown(index - 1, $event)"
            @paste="onPaste"
          />
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="Отмена" @click="otpDialog.visible = false" />
        <q-btn unelevated :loading="loading" label="Войти" @click="verify" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { api, errorMessage } from '@/services/api';
import { applyToken, otpDialog, profileDialog, setSession } from '@/stores/auth';

const router = useRouter();
const digits = ref(['', '', '', '']);
const inputs = ref<HTMLInputElement[]>([]);
const loading = ref(false);

watch(
  () => otpDialog.visible,
  async (visible) => {
    if (visible) {
      digits.value = ['', '', '', ''];
      await nextTick();
      inputs.value[0]?.focus();
    }
  },
);

function onInput(index: number, event: Event) {
  const value = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(-1);
  digits.value[index] = value;
  if (value && index < 3) inputs.value[index + 1]?.focus();
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    inputs.value[index - 1]?.focus();
  }
  if (event.key === 'ArrowLeft' && index > 0) inputs.value[index - 1]?.focus();
  if (event.key === 'ArrowRight' && index < 3) inputs.value[index + 1]?.focus();
}

async function onPaste(event: ClipboardEvent) {
  event.preventDefault();
  const pasted = event.clipboardData?.getData('text').replace(/\D/g, '').slice(0, 4) ?? '';
  digits.value = Array.from({ length: 4 }, (_, index) => pasted[index] ?? '');
  await nextTick();
  inputs.value[Math.min(pasted.length, 3)]?.focus();
}

async function verify() {
  const code = digits.value.join('');
  if (code.length !== 4) {
    Notify.create({ type: 'negative', message: 'Введите 4 цифры' });
    return;
  }
  loading.value = true;
  try {
    const { data } = await api.verifyCode({
      phone: otpDialog.phone,
      code,
    });
    setSession(otpDialog.role, data.accessToken, data.user);
    applyToken(otpDialog.role);
    otpDialog.visible = false;
    const status = (await api.authStatus()).data;
    if (!status.profileComplete || (otpDialog.role === 'admin' && !status.hasAdminProfile)) {
      profileDialog.role = otpDialog.role;
      profileDialog.firstName = otpDialog.registering ? otpDialog.firstName : status.user.firstName === 'Клиент' ? '' : status.user.firstName;
      profileDialog.lastName = otpDialog.registering ? otpDialog.lastName : status.user.lastName;
      profileDialog.businessName = '';
      profileDialog.visible = true;
    } else {
      await router.push(otpDialog.role === 'admin' ? '/admin/schedule' : '/client/bookings');
    }
  } catch (error) {
    Notify.create({ type: 'negative', message: errorMessage(error) });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.otp-dialog-card {
  width: min(440px, calc(100vw - 24px));
  background: rgba(18, 18, 18, 0.96);
  color: white;
  border: 3px solid white;
  border-radius: 0;
}

.otp-input-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(48px, 72px));
  gap: 10px;
  justify-content: center;
}

.otp-input {
  width: 100%;
  height: 64px;
  border: 3px solid white;
  background: #111;
  color: white;
  border-radius: 0;
  text-align: center;
  font-size: 28px;
}
</style>
