export function Toolbar(): JSX.Element {
  return (
    <section>
      <Button variant="primary" />
      <Button variant="primary" data-help="projects.create" />
      <Button variant="primary" data-help-ignore />
      <Button variant={"primary"} data-help="projects.export" />
      <Button variant="ghost" />
      <UI.Button variant="primary" />
    </section>
  );
}

function Button(props: { variant?: string }): JSX.Element {
  return <span>{props.variant}</span>;
}

const UI = { Button };
