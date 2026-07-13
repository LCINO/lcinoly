import { describe, it, expect } from "vitest";
import { normalizeBioPageIds } from "./bio-page-ids";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";
const NO_FOLDER = "__none__";

describe("normalizeBioPageIds", () => {
  it("coerces empty strings, null and sentinel to null", () => {
    const r = normalizeBioPageIds({
      folder_id: "",
      domain_id: null,
      folderSentinel: NO_FOLDER,
    });
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual({});
    expect(r.values).toEqual({ folder_id: null, domain_id: null });
  });

  it("accepts a valid UUID for both fields", () => {
    const r = normalizeBioPageIds({
      folder_id: VALID_UUID,
      domain_id: VALID_UUID,
      folderSentinel: NO_FOLDER,
    });
    expect(r.ok).toBe(true);
    expect(r.values).toEqual({ folder_id: VALID_UUID, domain_id: VALID_UUID });
  });

  it("returns per-field errors for invalid non-empty values", () => {
    const r = normalizeBioPageIds({
      folder_id: "not-a-uuid",
      domain_id: "also bad",
      folderSentinel: NO_FOLDER,
    });
    expect(r.ok).toBe(false);
    expect(r.errors.folder_id).toBeDefined();
    expect(r.errors.domain_id).toBeDefined();
  });

  it("treats the folder sentinel as unset without erroring", () => {
    const r = normalizeBioPageIds({
      folder_id: NO_FOLDER,
      domain_id: null,
      folderSentinel: NO_FOLDER,
    });
    expect(r.ok).toBe(true);
    expect(r.values.folder_id).toBeNull();
  });
});

/**
 * Integration-style check for the avatar-save flow: even when the user has
 * uploaded a new avatar_url and left folder_id / domain_id unset, the
 * payload sent to Supabase must have both UUID fields as `null` and must
 * not carry any validation errors — reproducing the "avatar save fails
 * because folder_id/domain_id are empty strings" regression.
 */
describe("bio_pages avatar save payload", () => {
  function buildPayload(state: {
    avatar_url: string;
    folder_id: string;
    domain_id: string | null;
  }) {
    const ids = normalizeBioPageIds({
      folder_id: state.folder_id,
      domain_id: state.domain_id,
      folderSentinel: NO_FOLDER,
    });
    return {
      ok: ids.ok,
      errors: ids.errors,
      payload: {
        avatar_url: state.avatar_url.trim() || null,
        folder_id: ids.values.folder_id,
        domain_id: ids.values.domain_id,
      },
    };
  }

  it("succeeds with a new avatar and unset folder/domain", () => {
    const result = buildPayload({
      avatar_url: "https://example.com/avatar.png",
      folder_id: NO_FOLDER, // <Select> default
      domain_id: null, // "Default domain" option
    });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({
      avatar_url: "https://example.com/avatar.png",
      folder_id: null,
      domain_id: null,
    });
  });

  it("still succeeds when folder_id arrives as an empty string", () => {
    const result = buildPayload({
      avatar_url: "https://example.com/avatar.png",
      folder_id: "", // regression: was sent as "" and broke uuid cast
      domain_id: "",
    });

    expect(result.ok).toBe(true);
    expect(result.payload.folder_id).toBeNull();
    expect(result.payload.domain_id).toBeNull();
  });
});
