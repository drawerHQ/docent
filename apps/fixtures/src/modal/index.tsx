import { Dialog as ArkDialog } from "@ark-ui/react/dialog";
import {
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Dialog as HDialog,
} from "@headlessui/react";
import { Modal as MantineModal, MantineProvider } from "@mantine/core";
import {
  Dialog,
  DialogContent,
  DialogTitle as MuiDialogTitle,
} from "@mui/material";
import * as Radix from "@radix-ui/react-dialog";
import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import * as RadixOld from "radix-dialog-1-1-16";
import {
  type DialogHTMLAttributes,
  type ReactElement,
  useRef,
  useState,
} from "react";
import {
  Dialog as AriaDialog,
  Modal as AriaModal,
  ModalOverlay,
} from "react-aria-components";
import { DialogInput, DialogTags, ModalShell } from "./shared";

function OpenButton({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <button type="button" data-testid="open-modal" onClick={onClick}>
      Open
    </button>
  );
}

function RadixLatestModal(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <Radix.Root open={open} onOpenChange={setOpen}>
        <Radix.Portal>
          <Radix.Overlay />
          <Radix.Content role="dialog">
            <Radix.Title>Radix latest</Radix.Title>
            <DialogInput />
            <DialogTags />
            <Radix.Close type="button">Close</Radix.Close>
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </ModalShell>
  );
}

function Radix1116Modal(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <RadixOld.Root open={open} onOpenChange={setOpen}>
        <RadixOld.Portal>
          <RadixOld.Overlay />
          <RadixOld.Content role="dialog">
            <RadixOld.Title>Radix 1.1.16</RadixOld.Title>
            <DialogInput />
            <DialogTags />
            <RadixOld.Close type="button">Close</RadixOld.Close>
          </RadixOld.Content>
        </RadixOld.Portal>
      </RadixOld.Root>
    </ModalShell>
  );
}

function RadixNestedModal(): ReactElement {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOuter(true);
        }}
      />
      <Radix.Root open={outer} onOpenChange={setOuter}>
        <Radix.Portal>
          <Radix.Overlay />
          <Radix.Content role="dialog">
            <Radix.Title>Outer</Radix.Title>
            <DialogInput />
            <button type="button" data-help="modal.outer">
              Outer tag
            </button>
            <button
              type="button"
              data-testid="open-inner"
              onClick={() => {
                setInner(true);
              }}
            >
              Inner
            </button>
            <Radix.Root open={inner} onOpenChange={setInner}>
              <Radix.Portal>
                <Radix.Overlay />
                <Radix.Content role="dialog" data-testid="inner-dialog">
                  <Radix.Title>Inner</Radix.Title>
                  <button type="button" data-help="modal.inner">
                    Inner tag
                  </button>
                  <Radix.Close type="button">Close inner</Radix.Close>
                </Radix.Content>
              </Radix.Portal>
            </Radix.Root>
            <Radix.Close type="button">Close outer</Radix.Close>
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </ModalShell>
  );
}

function RadixMenuModal(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <Radix.Root open={open} onOpenChange={setOpen}>
        <Radix.Portal>
          <Radix.Overlay />
          <Radix.Content role="dialog">
            <Radix.Title>Menu in dialog</Radix.Title>
            <DialogInput />
            <RadixMenu.Root>
              <RadixMenu.Trigger asChild>
                <button type="button" data-testid="open-menu">
                  Menu
                </button>
              </RadixMenu.Trigger>
              <RadixMenu.Portal>
                <RadixMenu.Content role="menu">
                  <RadixMenu.Item data-help="menu.one">One</RadixMenu.Item>
                  <RadixMenu.Item data-help="menu.two">Two</RadixMenu.Item>
                </RadixMenu.Content>
              </RadixMenu.Portal>
            </RadixMenu.Root>
            <DialogTags />
            <Radix.Close type="button">Close</Radix.Close>
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </ModalShell>
  );
}

function RadixUntaggedModal(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <Radix.Root open={open} onOpenChange={setOpen}>
        <Radix.Portal>
          <Radix.Overlay />
          <Radix.Content role="dialog">
            <Radix.Title>Untagged</Radix.Title>
            <DialogInput />
            <button type="button">No help id</button>
            <Radix.Close type="button">Close</Radix.Close>
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </ModalShell>
  );
}

function RadixNonModalPanel(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <Radix.Root open={open} onOpenChange={setOpen} modal={false}>
        <Radix.Content role="dialog">
          <Radix.Title>Non-modal</Radix.Title>
          <DialogInput />
          <DialogTags />
          <Radix.Close type="button">Close</Radix.Close>
        </Radix.Content>
      </Radix.Root>
    </ModalShell>
  );
}

function HeadlessUiModal(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <HDialog open={open} onClose={setOpen} role="dialog">
        <DialogBackdrop />
        <DialogPanel>
          <DialogTitle>Headless</DialogTitle>
          <DialogInput />
          <DialogTags />
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </DialogPanel>
      </HDialog>
    </ModalShell>
  );
}

function MuiModalRoute(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <Dialog open={open} onClose={() => setOpen(false)}>
        <MuiDialogTitle>MUI</MuiDialogTitle>
        <DialogContent>
          <DialogInput />
          <DialogTags />
        </DialogContent>
      </Dialog>
    </ModalShell>
  );
}

function ReactAriaModalRoute(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <AriaModal isOpen={open} onOpenChange={setOpen} isDismissable>
        <ModalOverlay />
        <AriaDialog role="dialog" aria-label="Dialog">
          <DialogInput />
          <DialogTags />
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </AriaDialog>
      </AriaModal>
    </ModalShell>
  );
}

function ArkModalRoute(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          setOpen(true);
        }}
      />
      <ArkDialog.Root
        open={open}
        onOpenChange={(details: { open: boolean }) => {
          setOpen(details.open);
        }}
      >
        <ArkDialog.Backdrop />
        <ArkDialog.Positioner>
          <ArkDialog.Content role="dialog">
            <ArkDialog.Title>Ark</ArkDialog.Title>
            <DialogInput />
            <DialogTags />
            <ArkDialog.CloseTrigger>Close</ArkDialog.CloseTrigger>
          </ArkDialog.Content>
        </ArkDialog.Positioner>
      </ArkDialog.Root>
    </ModalShell>
  );
}

function MantineModalRoute(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <MantineProvider>
      <ModalShell>
        <OpenButton
          onClick={() => {
            setOpen(true);
          }}
        />
        <MantineModal
          opened={open}
          onClose={() => setOpen(false)}
          title="Mantine"
          closeButtonProps={{ "aria-label": "Close" }}
        >
          <DialogInput />
          <DialogTags />
        </MantineModal>
      </ModalShell>
    </MantineProvider>
  );
}

function NativeTransformModal(): ReactElement {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          ref.current?.showModal();
        }}
      />
      <style>{`#native-transform-dlg[open]{animation:nx .3s ease}@keyframes nx{from{transform:scale(.9)}to{transform:scale(1)}}`}</style>
      <dialog
        ref={ref}
        id="native-transform-dlg"
        aria-label="Transformed dialog"
        style={{ transformOrigin: "center" }}
      >
        <DialogInput />
        <DialogTags />
        <button type="button" onClick={() => ref.current?.close()}>
          Close
        </button>
      </dialog>
    </ModalShell>
  );
}

function NativeClosedbyModal(): ReactElement {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <ModalShell>
      <OpenButton
        onClick={() => {
          ref.current?.showModal();
        }}
      />
      <dialog
        ref={ref}
        id="native-closedby-dlg"
        aria-label="Dismissible dialog"
        {...({ closedby: "any" } as DialogHTMLAttributes<HTMLDialogElement>)}
      >
        <DialogInput />
        <DialogTags />
        <button type="button" onClick={() => ref.current?.close()}>
          Close
        </button>
      </dialog>
    </ModalShell>
  );
}

export const MODAL_ROUTES: Record<string, () => ReactElement> = {
  "radix-latest": RadixLatestModal,
  "radix-1-1-16": Radix1116Modal,
  "radix-nested": RadixNestedModal,
  "radix-menu": RadixMenuModal,
  "radix-untagged": RadixUntaggedModal,
  "radix-non-modal": RadixNonModalPanel,
  "headless-ui": HeadlessUiModal,
  mui: MuiModalRoute,
  "react-aria": ReactAriaModalRoute,
  ark: ArkModalRoute,
  mantine: MantineModalRoute,
  "native-transform": NativeTransformModal,
  "native-closedby": NativeClosedbyModal,
};
