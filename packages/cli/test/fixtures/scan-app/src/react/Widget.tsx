export function Widget(props: { id: string }): JSX.Element {
  const element = {
    setAttribute(name: string, value: string): void {
      void `${name}:${value}`;
    },
    dataset: { help: "" },
  };
  element.setAttribute("data-help", "projects.create");
  element.setAttribute("data-help", props.id);
  element.setAttribute("data-help", `projects.create`);
  element.setAttribute("data-help", `projects.${props.id}`);
  element.dataset.help = "projects.export";
  element.dataset.help = props.id;
  element.dataset.help = `projects.export`;
  // biome-ignore lint/complexity/useLiteralKeys: computed dataset["help"] is a scan case
  element.dataset["help"] = "projects.create";
  return (
    <div>
      <button type="button" data-help="projects.create">
        Create
      </button>
      <button type="button" data-help="projects.create">
        Create again
      </button>
      <button type="button" data-help={"projects.export"}>
        Export
      </button>
      <button type="button" data-help={`projects.export`}>
        Export again
      </button>
      <button type="button" data-help={props.id}>
        Dynamic
      </button>
      <button type="button" data-help={`id-${props.id}`}>
        Template
      </button>
      <button type="button" data-help-ignore>
        Ignored
      </button>
      <button type="button" data-help-ignore="projects.ignored">
        Exempt
      </button>
      <button type="button" data-help="missing.control">
        Missing
      </button>
    </div>
  );
}
