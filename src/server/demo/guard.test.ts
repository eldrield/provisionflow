import { afterEach, describe, expect, it, vi } from "vitest";
import { assertDemoAccountEditable } from "./guard";

function prismaReturning(username: string | null) {
  return {
    userAccount: {
      findUnique: vi.fn().mockResolvedValue(username ? { username } : null),
    },
  };
}

describe("assertDemoAccountEditable", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("ne fait rien hors mode démo (aucune requête)", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    const prisma = prismaReturning("marc.tremblay");
    await expect(assertDemoAccountEditable(prisma, "id")).resolves.toBeUndefined();
    expect(prisma.userAccount.findUnique).not.toHaveBeenCalled();
  });

  it("bloque la modification d'un compte de démo en mode démo", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    await expect(assertDemoAccountEditable(prismaReturning("marc.tremblay"), "id")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("autorise la modification d'un utilisateur créé par un visiteur", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    await expect(assertDemoAccountEditable(prismaReturning("nouvel.utilisateur"), "id")).resolves.toBeUndefined();
  });
});
