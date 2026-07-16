// Deno tests for extractChannelInput + resolveChannelId
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { extractChannelInput, resolveChannelId } from "./index.ts";

const VALID_UC = "UC" + "a".repeat(22);

Deno.test("extractChannelInput: bare channel ID", () => {
  assertEquals(extractChannelInput(VALID_UC), { channelId: VALID_UC });
});

Deno.test("extractChannelInput: bare @handle", () => {
  assertEquals(extractChannelInput("@DigitalMentee"), { handle: "DigitalMentee" });
});

Deno.test("extractChannelInput: @handle with trailing slug", () => {
  assertEquals(extractChannelInput("@DigitalMentee/videos"), { handle: "DigitalMentee" });
});

Deno.test("extractChannelInput: full URL with @handle", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/@DigitalMentee"),
    { handle: "DigitalMentee" },
  );
});

Deno.test("extractChannelInput: full URL with @handle and trailing path", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/@DigitalMentee/videos"),
    { handle: "DigitalMentee" },
  );
});

Deno.test("extractChannelInput: /channel/UC... URL", () => {
  assertEquals(
    extractChannelInput(`https://www.youtube.com/channel/${VALID_UC}`),
    { channelId: VALID_UC },
  );
});

Deno.test("extractChannelInput: /channel/<non-UC> URL treated as name", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/channel/SomethingElse"),
    { name: "SomethingElse" },
  );
});

Deno.test("extractChannelInput: /c/name URL", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/c/SomeCreator"),
    { name: "SomeCreator" },
  );
});

Deno.test("extractChannelInput: /user/name URL", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/user/LegacyUser"),
    { name: "LegacyUser" },
  );
});

Deno.test("extractChannelInput: bare /Something URL falls back to name", () => {
  assertEquals(
    extractChannelInput("https://www.youtube.com/SomeName"),
    { name: "SomeName" },
  );
});

Deno.test("extractChannelInput: plain custom name", () => {
  assertEquals(extractChannelInput("SomeCreator"), { name: "SomeCreator" });
});

Deno.test("extractChannelInput: empty string", () => {
  assertEquals(extractChannelInput(""), {});
  assertEquals(extractChannelInput("   "), {});
});

// ---------- resolveChannelId ----------

function stubFetch(handler: (url: string) => { ok: boolean; body: unknown }) {
  const original = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input.toString();
    const { ok, body } = handler(url);
    return Promise.resolve(
      new Response(JSON.stringify(body), { status: ok ? 200 : 500 }),
    );
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

Deno.test("resolveChannelId: returns channelId directly without network", async () => {
  let called = false;
  const restore = stubFetch(() => {
    called = true;
    return { ok: false, body: {} };
  });
  try {
    const id = await resolveChannelId(VALID_UC, "KEY");
    assertEquals(id, VALID_UC);
    assertEquals(called, false);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: full URL /channel/UC... returns id without network", async () => {
  let called = false;
  const restore = stubFetch(() => {
    called = true;
    return { ok: false, body: {} };
  });
  try {
    const id = await resolveChannelId(
      `https://www.youtube.com/channel/${VALID_UC}`,
      "KEY",
    );
    assertEquals(id, VALID_UC);
    assertEquals(called, false);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: full URL @handle resolved via forHandle", async () => {
  const seen: string[] = [];
  const restore = stubFetch((url) => {
    seen.push(url);
    if (url.includes("forHandle=%40DigitalMentee")) {
      return { ok: true, body: { items: [{ id: VALID_UC }] } };
    }
    return { ok: false, body: {} };
  });
  try {
    const id = await resolveChannelId(
      "https://www.youtube.com/@DigitalMentee",
      "KEY",
    );
    assertEquals(id, VALID_UC);
    assertEquals(seen.length, 1);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: /c/name falls back to search when forHandle empty", async () => {
  const restore = stubFetch((url) => {
    if (url.includes("forHandle=")) {
      return { ok: true, body: { items: [] } };
    }
    if (url.includes("/search?")) {
      return {
        ok: true,
        body: { items: [{ snippet: { channelId: VALID_UC } }] },
      };
    }
    return { ok: false, body: {} };
  });
  try {
    const id = await resolveChannelId(
      "https://www.youtube.com/c/SomeCreator",
      "KEY",
    );
    assertEquals(id, VALID_UC);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: /user/name falls back to search", async () => {
  const restore = stubFetch((url) => {
    if (url.includes("forHandle=")) {
      return { ok: true, body: { items: [] } };
    }
    if (url.includes("/search?") && url.includes("q=LegacyUser")) {
      return {
        ok: true,
        body: { items: [{ id: { channelId: VALID_UC } }] },
      };
    }
    return { ok: false, body: {} };
  });
  try {
    const id = await resolveChannelId(
      "https://www.youtube.com/user/LegacyUser",
      "KEY",
    );
    assertEquals(id, VALID_UC);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: empty input returns null", async () => {
  const restore = stubFetch(() => ({ ok: false, body: {} }));
  try {
    assertEquals(await resolveChannelId("", "KEY"), null);
  } finally {
    restore();
  }
});

Deno.test("resolveChannelId: unresolvable handle returns null", async () => {
  const restore = stubFetch(() => ({ ok: true, body: { items: [] } }));
  try {
    const id = await resolveChannelId("@NoSuchHandle", "KEY");
    assertEquals(id, null);
  } finally {
    restore();
  }
});
