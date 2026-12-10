import { useState } from "react";
import type { CoreErrorDto } from "./bindings";
import { Modal } from "./Modal";
import { blockedNameReason, isUsableName, joinPath } from "./names";
import { chooseFolder } from "./native";

type Props = {
  parentDir: string;
  /** Makes the Project. Rejects with the core's error when it cannot. */
  onCreate: (parentDir: string, name: string) => Promise<void>;
  onCancel: () => void;
};

function createFailure(error: unknown, name: string): string {
  const kind = (error as Partial<CoreErrorDto> | null)?.kind;
  if (kind === "NameTaken") {
    return `A folder named ${name} already exists here so choose another name.`;
  }
  if (kind === "NameBlocked") {
    return blockedNameReason(name) ?? "That name can't be used so choose another.";
  }
  if (kind === "Io") {
    return `The folder could not be made: ${(error as { message: string }).message}`;
  }
  return "The project could not be made. Nothing was changed.";
}

/** The New project dialog. Create stays disabled until the name passes the blocked-name rules. */
export function NewProjectDialog({ parentDir, onCreate, onCancel }: Props) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState(parentDir);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reason = blockedNameReason(name);
  const message = reason ?? failure;
  const usable = isUsableName(name);

  async function submit() {
    if (!usable || busy) return;
    setBusy(true);
    try {
      await onCreate(location, name);
    } catch (error) {
      setFailure(createFailure(error, name));
      setBusy(false);
    }
  }

  async function chooseLocation() {
    const picked = await chooseFolder("Choose where to make the Project");
    if (picked) {
      setLocation(picked);
      setFailure(null);
    }
  }

  return (
    <Modal title="New project" onCancel={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="fld">
          <span>Name</span>
          <input
            className="inp"
            value={name}
            aria-invalid={message ? "true" : "false"}
            aria-describedby={message ? "np-error" : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setFailure(null);
            }}
          />
          {message ? (
            <div id="np-error" className="err" role="alert">
              {message}
            </div>
          ) : null}
        </label>
        <div className="fld">
          <span id="np-location">Location</span>
          <div className="row">
            <input className="inp" value={location} readOnly aria-labelledby="np-location" />
            <button type="button" className="btn secondary" onClick={() => void chooseLocation()}>
              Choose…
            </button>
          </div>
        </div>
        <div className="fld">
          <span>Template</span>
          <div className="inp ro">Blank</div>
        </div>
        <p className="preview">
          {usable ? (
            <>
              Creates <code>{joinPath(location, name)}</code>
            </>
          ) : (
            " "
          )}
        </p>
        <div className="btns">
          <button type="button" className="btn secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!usable || busy}>
            Create
          </button>
        </div>
      </form>
    </Modal>
  );
}
