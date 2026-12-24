import { createApp } from 'vue';
import { Quasar, Notify, Dialog } from 'quasar';
import '@quasar/extras/material-icons/material-icons.css';
import '@quasar/extras/roboto-font/roboto-font.css';
import 'quasar/dist/quasar.css';
import './App.css';

import App from './App.vue';
import { router } from './router';

const app = createApp(App);
app.use(Quasar, {
  plugins: { Notify, Dialog },
  config: { notify: { position: 'top', timeout: 3500 } },
});
app.use(router);
app.mount('#app');
