export default {
  name: 'NotFoundView',
  template: `
    <section class="card center">
      <h1 class="title">404</h1>
      <p class="muted">Такой страницы нет.</p>
      <router-link to="/" class="btn">На главную</router-link>
    </section>
  `,
};
