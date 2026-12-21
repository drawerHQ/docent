const record = {
  "app.home": {
    id: "app.home",
    title: "Home",
    summary: "Home screen",
    level: "screen",
    note: "extra",
  },
};

export const registry = {
  locale: "en",
  issues: [
    {
      severity: "warning",
      code: "from-registry",
      id: "app.home",
      message: "Custom registry warning",
    },
  ],
  get(id: string) {
    if (id === "app.home") return record["app.home"];
    return undefined;
  },
  has(id: string) {
    return id === "app.home";
  },
  ids() {
    return ["app.home"];
  },
  entries() {
    return [record["app.home"]];
  },
};
