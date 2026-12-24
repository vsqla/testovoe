<template>
  <q-page class="home-page q-pa-md row items-stretch justify-center" style="gap: 2rem">
    <q-card class="account-card" clickable @click="openLogin('admin')">
      <q-card-section class="row items-center">
        <q-icon name="storefront" size="48px" />
        <div class="text-h5">Я преподаватель</div>
      </q-card-section>
    </q-card>

    <q-card class="account-card" clickable @click="openLogin('client')">
      <q-card-section class="row items-center ">
        <q-icon name="person_pin_circle" size="48px" />
        <div class="text-h5">Я ученик</div>
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { requireAuth, type Role } from '@/stores/auth';

const router = useRouter();

async function openLogin(role: Role) {
  if (await requireAuth(role)) {
    await router.push(role === 'admin' ? '/admin/schedule' : '/client/bookings');
  }
}
</script>

<style scoped>
.account-card {
  flex: 1 1 0;
  min-width: 280px;
  min-height: 120px;
  display: flex;
  align-items: center;
}

.home-page {
  height: calc(100dvh - 16px);
}

@media (orientation: landscape) and (max-height: 500px) {
  .home-page {
    height: 100dvh;
  }
}
</style>
