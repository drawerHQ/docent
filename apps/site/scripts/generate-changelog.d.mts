export function generateChangelog(root: string): {
  released: number;
  pending: number;
};

export function nestChangelog(text: string): {
  title: string | undefined;
  body: string;
};
