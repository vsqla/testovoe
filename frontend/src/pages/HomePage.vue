<template>
  <q-page class="q-pa-md row items-center justify-center q-gutter-md">
    <p>Привет, ты кто?</p>
    <q-card class="account-card col-12 col-md-5" clickable to="/admin/login">
      <q-card-section class="row items-center q-gutter-md">
        <q-icon name="storefront" size="48px" color="primary" />
        <div class="text-h5">Препод</div>
      </q-card-section>
    </q-card>

    <q-card class="account-card col-12 col-md-5" clickable to="/client/login">
      <q-card-section class="row items-center q-gutter-md">
        <q-icon name="person_pin_circle" size="48px" color="teal" />
        <div class="text-h5">Ученик</div>
      </q-card-section>
    </q-card>
  </q-page>
</template>

<style scoped>
.account-card {
  min-height: 120px;
  display: flex;
  align-items: center;
}
</style>
