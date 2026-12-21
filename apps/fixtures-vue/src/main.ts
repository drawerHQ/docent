import { createDocent } from "@drawerhq/docent-vue";
import { vueRouterAdapter } from "@drawerhq/docent-vue/router";
import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import { articles, content, initialState } from "./fixture-help";
import AriaDialog from "./pages/AriaDialog.vue";
import NativeDialog from "./pages/NativeDialog.vue";
import PageRoute from "./pages/PageRoute.vue";
import { mountProbeFromSearch } from "./probe";
import "@drawerhq/docent-theme/theme.css";
import "./fixture.css";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/dom-matrix", component: PageRoute },
    { path: "/modal/native-transform", component: NativeDialog },
    { path: "/modal/radix-latest", component: AriaDialog },
  ],
});

const app = createApp(App);
app.use(router);
await router.isReady();
app.use(
  createDocent({
    content,
    articles,
    adapter: vueRouterAdapter(router),
    initial: initialState(),
  }),
);
app.mount("#app");
mountProbeFromSearch(window.location.search);
