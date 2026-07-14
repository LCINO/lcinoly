/**
 * Integration test for the Folder dropdown pre-selection behavior in
 * BioPageCard. Reproduces the exact Select pattern used by the component:
 *
 *   1. Bio page loads, sets state.folder_id to the saved UUID.
 *   2. Folders list loads asynchronously.
 *   3. Once both are present, the Radix Select's trigger MUST display the
 *      saved folder's name — not the "Uncategorized" placeholder.
 *
 * Regression: without the `key` remount fix on the <Select>, Radix keeps
 * showing "Uncategorized" because the matching <SelectItem> mounts after
 * the trigger's initial render.
 */
import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NO_FOLDER = "__none__";
const SAVED_FOLDER_ID = "550e8400-e29b-41d4-a716-446655440000";
const SAVED_FOLDER_NAME = "Marketing";

type Folder = { id: string; name: string };

/**
 * Mirrors the folder-select block in BioPageCard (see
 * src/components/BioPageCard.tsx around the "Folder" label). Kept in sync
 * with that code path — if the component changes, update this too.
 */
function FolderSelectHarness({
  loadPage,
  loadFolders,
}: {
  loadPage: () => Promise<{ folder_id: string }>;
  loadFolders: () => Promise<Folder[]>;
}) {
  const [folderId, setFolderId] = useState<string>(NO_FOLDER);
  const [folders, setFolders] = useState<Folder[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [page, fs] = await Promise.all([loadPage(), loadFolders()]);
      if (cancelled) return;
      setFolderId(page.folder_id ?? NO_FOLDER);
      setFolders(fs);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadPage, loadFolders]);

  const hasMatch =
    folderId === NO_FOLDER || folders.some((f) => f.id === folderId);
  const effectiveValue = hasMatch ? folderId : NO_FOLDER;

  return (
    <Select
      key={`folder-select:${folders.length}:${effectiveValue}`}
      value={effectiveValue}
      onValueChange={setFolderId}
    >
      <SelectTrigger aria-label="Folder">
        <SelectValue placeholder="Uncategorized" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_FOLDER}>Uncategorized</SelectItem>
        {folders.map((f) => (
          <SelectItem key={f.id} value={f.id}>
            {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

describe("BioPageCard Folder dropdown pre-selection", () => {
  it("shows the saved folder name in the trigger after data loads", async () => {
    let resolvePage: (v: { folder_id: string }) => void = () => {};
    let resolveFolders: (v: Folder[]) => void = () => {};
    const pagePromise = new Promise<{ folder_id: string }>((r) => {
      resolvePage = r;
    });
    const foldersPromise = new Promise<Folder[]>((r) => {
      resolveFolders = r;
    });

    render(
      <FolderSelectHarness
        loadPage={() => pagePromise}
        loadFolders={() => foldersPromise}
      />,
    );

    // Before data loads, the trigger shows the placeholder.
    expect(
      screen.getByRole("combobox", { name: /folder/i }),
    ).toHaveTextContent(/uncategorized/i);

    await act(async () => {
      resolvePage({ folder_id: SAVED_FOLDER_ID });
      resolveFolders([
        { id: SAVED_FOLDER_ID, name: SAVED_FOLDER_NAME },
        { id: "660e8400-e29b-41d4-a716-446655440001", name: "Other" },
      ]);
      await pagePromise;
      await foldersPromise;
    });

    // Re-query: the `key` fix intentionally remounts the Select once the
    // folders load, so the trigger element changes identity.
    const trigger = await screen.findByRole("combobox", { name: /folder/i });
    expect(trigger).toHaveTextContent(SAVED_FOLDER_NAME);
    expect(trigger).not.toHaveTextContent(/uncategorized/i);
  });

  it("falls back to Uncategorized when the saved folder_id has no match", async () => {
    render(
      <FolderSelectHarness
        loadPage={async () => ({ folder_id: "deleted-folder-id" })}
        loadFolders={async () => [
          { id: SAVED_FOLDER_ID, name: SAVED_FOLDER_NAME },
        ]}
      />,
    );

    // Flush the effect's microtasks.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const trigger = screen.getByRole("combobox", { name: /folder/i });
    expect(trigger).toHaveTextContent(/uncategorized/i);
  });
});
