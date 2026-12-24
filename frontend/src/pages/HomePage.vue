<template>
  <q-page class="q-pa-md row items-start justify-center q-gutter-md">
    <q-card class="col-12 col-md-5" flat bordered>
      <q-card-section>
        <q-icon name="storefront" size="36px" color="primary" />
        <div class="text-h5 q-mt-sm">Я владелец бизнеса</div>
        <div class="text-body2 text-grey-7 q-mt-xs">
          Зарегистрируйтесь по номеру телефона, задайте рабочие дни и формат записи —
          получите персональную ссылку на календарь.
        </div>
      </q-card-section>
      <q-card-actions>
        <q-btn color="primary" label="Зарегистрироваться" to="/admin/register" />
        <q-btn flat color="primary" label="Войти" to="/admin/login" />
      </q-card-actions>
    </q-card>

    <q-card class="col-12 col-md-5" flat bordered>
      <q-card-section>
        <q-icon name="person_pin_circle" size="36px" color="teal" />
        <div class="text-h5 q-mt-sm">Я клиент</div>
        <div class="text-body2 text-grey-7 q-mt-xs">
          Перейдите по ссылке от мастера, выберите время и подтвердите номер телефона
          тестовым кодом 0000. Все записи будут в личном кабинете.
        </div>
      </q-card-section>
      <q-card-actions>
        <q-btn color="teal" label="Мои записи" to="/client/login" />
      </q-card-actions>
    </q-card>

    <div class="col-12 text-center text-caption text-grey-6">
      Документация API: <a href="/api/docs" target="_blank">Swagger UI</a>
      &nbsp;·&nbsp; Тестовый код подтверждения: <b>0000</b>
    </div>
  </q-page>
</template>
