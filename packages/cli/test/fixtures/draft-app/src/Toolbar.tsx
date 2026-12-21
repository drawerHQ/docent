const url = "/somewhere";
const inputType = "text";
const label = "computed";

export function Toolbar() {
  function Nested() {
    return <button>Nested action</button>;
  }

  return (
    <div>
      <button>Export</button>
      <button>Cancel</button>
      <button>close</button>
      <button aria-label="Back">Go</button>
      <button>OK</button>
      <button>Next</button>
      <button>Previous</button>
      <button>Cancel dialog</button>
      <button data-help="projects.export">Tagged</button>
      <button data-help-ignore>Ignored</button>
      <button data-help={"projects.dynamic"}>Dynamic tag</button>
      <a href="/invoices">Invoices</a>
      <a href={"/docs"}>Docs link</a>
      <a href={url}>Dynamic href</a>
      <a>Plain anchor</a>
      <input type="text" aria-label="Name" />
      <input aria-label="Untitled field" />
      <input type="hidden" value="hidden-secret" />
      <input type="HIDDEN" aria-label="Also hidden" />
      <input type={"hidden"} aria-label="Expr hidden" />
      <input type={inputType} aria-label="Dynamic type" />
      <select aria-label="Status">
        <option>Open</option>
      </select>
      <textarea aria-label="Notes" />
      <details>
        <summary>Details</summary>
      </details>
      <div role="button">Refresh</div>
      <div role="link">Docs</div>
      <div role="menuitem">Rename</div>
      <div role="tab">History</div>
      <div role="switch">Alerts</div>
      <div role="checkbox">Include</div>
      <div role="presentation">Nope</div>
      <div role={"button"}>Role expr</div>
      <IconButton>Add</IconButton>
      <PrimaryLink href="/more">More</PrimaryLink>
      <MenuItem>Duplicate</MenuItem>
      <SettingsTab>Settings</SettingsTab>
      <ThemeSwitch />
      <BoldToggle>Bold</BoldToggle>
      <CountrySelect />
      <SearchInput />
      <AgreeCheckbox />
      <Pagination />
      <TablePagination>1</TablePagination>
      <PaginationLink>Older</PaginationLink>
      <span>Hello</span>
      <button title="OK">Save</button>
      <button>{label}</button>
      {Nested()}
    </div>
  );
}

export const Panel = () => <button>Panel action</button>;

export class Screen {
  render() {
    return <button>Class action</button>;
  }
}
