<template>
  <button type="button" data-help="projects.create">Create</button>
  <button type="button" :data-help="'projects.create'">Bound</button>
  <button type="button" v-bind:data-help="id">Dynamic</button>
  <button type="button" data-help-ignore>Skip</button>
</template>
<script>
export default {
  data() {
    return { id: "dynamic" };
  },
  mounted() {
    this.$el.setAttribute("data-help", "projects.export");
  },
};
</script>
<style>
button {
  content: 'data-help="not-real"';
}
</style>
