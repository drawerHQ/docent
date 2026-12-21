<button type="button" data-help="projects.create">Create</button>
<button type="button" data-help={"projects.export"}>Export</button>
<button type="button" data-help={id}>Dynamic</button>
<button type="button" data-help-ignore>Skip</button>
<script>
const id = "dynamic";
void id;
const element = {
  dataset: { help: "" },
};
element.dataset.help = "projects.create";
</script>
<style>
  button {
    content: 'data-help="not-real"';
  }
</style>
