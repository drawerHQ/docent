/** Present in Node and in bundled dev builds. Absent in some browsers, where the hint hides itself. */
declare const process: {
  env: {
    NODE_ENV?: string;
  };
};
