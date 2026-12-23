import { createApp } from 'vue';
import { router } from './router.js';
import App from './App.js';
import './dblTap.js';
import { initLang } from './i18n.js';

initLang(); // язык интерфейса (русский или казахский) — до первой отрисовки

createApp(App).use(router).mount('#app');
