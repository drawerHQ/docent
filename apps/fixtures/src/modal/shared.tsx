import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

export function ModalShell({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [pageClicks, setPageClicks] = useState(0);
  return (
    <div>
      <p data-testid="page-counter">{pageClicks}</p>
      <button
        type="button"
        data-help="page.behind"
        onClick={() => {
          setPageClicks((c) => c + 1);
        }}
      >
        Page control
      </button>
      {children}
    </div>
  );
}

export function DialogInput(): ReactElement {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    el.focus();
    el.setSelectionRange(0, el.value.length);
  }, []);
  return (
    <>
      <label htmlFor="modal-input">Note</label>
      <input
        ref={ref}
        id="modal-input"
        data-testid="modal-input"
        defaultValue="selected text"
        style={{ display: "block", margin: "8px 0" }}
      />
    </>
  );
}

export function DialogTags(): ReactElement {
  return (
    <>
      <button type="button" data-help="modal.primary">
        Primary
      </button>
      <button type="button" data-help="modal.secondary">
        Secondary
      </button>
    </>
  );
}
