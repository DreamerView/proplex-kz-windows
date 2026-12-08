// Цех на планшете — отдельное лёгкое приложение (адрес /shop): своё меню, свой вид, только нужные файлы.
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import ShopApp from './ShopApp.js';
import HomeView from './HomeView.js';
import JobScreen from './JobScreen.js';
import MeView from './MeView.js';

const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/shop', component: HomeView },
    { path: '/shop/job/:id(\\d+)', component: JobScreen },
    { path: '/shop/me', component: MeView },
    { path: '/shop/:rest(.*)*', redirect: '/shop' },
  ],
  // Прокрутка — после того как прежний экран растаял (смена экранов out-in, ~140 мс), иначе он дёргается вверх на глазах;
  // назад — на то место списка, где были
  scrollBehavior: (to, from, saved) => new Promise((r) => setTimeout(() => r(saved || { top: 0 }), 160)),
});

document.body.classList.add('sx-body');
createApp(ShopApp).use(router).mount('#app');
