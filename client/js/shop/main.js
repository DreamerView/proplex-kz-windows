// Цех на планшете — отдельное лёгкое приложение (адрес /shop): своё меню, свой вид, только нужные файлы.
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import ShopApp from './ShopApp.js';
import HomeView from './HomeView.js';
import JobScreen from './JobScreen.js';
import MeView from './MeView.js';
import { initLang } from '../i18n.js';

initLang(); // язык планшета (русский или казахский) — запоминается в этом браузере

const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/shop', component: HomeView },
    { path: '/shop/job/:id(\\d+)', component: JobScreen },
    { path: '/shop/me', component: MeView },
    { path: '/shop/:rest(.*)*', redirect: '/shop' },
  ],
  // Страница не прокручивается: экраны во всю высоту, листаются только списки внутри них. Прокрутку списка заданий
  // помнит сам экран заданий, полноэкранный раскрой (?full=1) — только адрес для жеста «назад», ничего не сдвигает
});

document.body.classList.add('sx-body');
createApp(ShopApp).use(router).mount('#app');
