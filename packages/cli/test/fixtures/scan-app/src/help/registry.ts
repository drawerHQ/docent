const help = {
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
  "app.section": {
    title: "Projects",
    summary: "Project tools.",
    level: "section",
    parent: "app.home",
  },
  "projects.create": {
    title: "Create project",
    summary: "Start a project.",
    parent: "app.section",
    owner: "projects",
    since: "1.2.0",
  },
  "projects.export": {
    title: "Export",
    summary: "Export the project.",
    parent: "app.section",
    owner: "projects",
    since: "1.0.0",
    deprecated: { replacedBy: "projects.create" },
  },
  "projects.unused": {
    title: "Unused",
    summary: "No control references this.",
    parent: "app.section",
    note: "author note",
  },
  "projects.ignored": {
    title: "Ignored",
    summary: "Exempt because a control ignores it.",
    parent: "app.section",
  },
};

export default help;
