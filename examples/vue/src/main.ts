import { createDocent } from "@drawerhq/docent-vue";
import { vueRouterAdapter } from "@drawerhq/docent-vue/router";
import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import articles from "./help/articles";
import registry from "./help/registry";
import Strip from "./Strip.vue";
import "@drawerhq/docent-theme/theme.css";
import "./app.css";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Strip },
    { path: "/archive", component: Strip },
  ],
});

const app = createApp(App);
app.use(router);
await router.isReady();
app.use(
  createDocent({
    content: registry,
    articles,
    adapter: vueRouterAdapter(router),
  }),
);

app.mount("#app");
