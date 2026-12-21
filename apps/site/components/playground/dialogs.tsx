"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { type ReactElement, useRef } from "react";

export function DialogsScenario(): ReactElement {
  const nativeRef = useRef<HTMLDialogElement>(null);
  return (
    <div className="play-panel">
      <h2>Dialogs</h2>
      <div className="cluster">
        <button
          type="button"
          data-help="play.dialogs.native-open"
          onClick={() => {
            nativeRef.current?.showModal();
          }}
        >
          Open native dialog
        </button>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button type="button" data-help="play.dialogs.radix-open">
              Open panel dialog
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="dialog-content">
              <Dialog.Title>Field note</Dialog.Title>
              <Dialog.Description>
                Keep this note with the kit.
              </Dialog.Description>
              <div className="cluster">
                <button type="button" data-help="play.dialogs.radix-confirm">
                  Confirm panel dialog
                </button>
                <Dialog.Close asChild>
                  <button type="button" data-help="play.dialogs.radix-close">
                    Close panel dialog
                  </button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button type="button" data-help="play.dialogs.outer-open">
              Open outer dialog
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="dialog-content">
              <Dialog.Title>Outer layer</Dialog.Title>
              <Dialog.Description>
                The outer layer of the nest.
              </Dialog.Description>
              <label>
                Outer note
                <input data-help="play.dialogs.outer-note" />
              </label>
              <Dialog.Root>
                <Dialog.Trigger asChild>
                  <button type="button" data-help="play.dialogs.inner-open">
                    Open inner dialog
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="dialog-overlay" />
                  <Dialog.Content className="dialog-content">
                    <Dialog.Title>Inner layer</Dialog.Title>
                    <Dialog.Description>
                      The inner layer of the nest.
                    </Dialog.Description>
                    <label>
                      Inner note
                      <input data-help="play.dialogs.inner-note" />
                    </label>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        data-help="play.dialogs.inner-close"
                      >
                        Close inner dialog
                      </button>
                    </Dialog.Close>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
              <Dialog.Close asChild>
                <button type="button" data-help="play.dialogs.outer-close">
                  Close outer dialog
                </button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <button type="button" data-help="play.dialogs.behind">
          Page note
        </button>
      </div>
      <dialog ref={nativeRef} aria-labelledby="native-dialog-title">
        <h3 id="native-dialog-title">Native dialog</h3>
        <p>Confirm the field note.</p>
        <div className="cluster">
          <button
            type="button"
            data-help="play.dialogs.native-confirm"
            onClick={() => {
              nativeRef.current?.close();
            }}
          >
            Confirm native dialog
          </button>
          <button
            type="button"
            data-help="play.dialogs.native-close"
            onClick={() => {
              nativeRef.current?.close();
            }}
          >
            Close native dialog
          </button>
        </div>
      </dialog>
    </div>
  );
}
