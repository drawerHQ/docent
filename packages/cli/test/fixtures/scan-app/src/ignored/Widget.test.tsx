export function Ignored(): JSX.Element {
  return (
    <button type="button" data-help="should.not.scan">
      Hidden from the scan
    </button>
  );
}
