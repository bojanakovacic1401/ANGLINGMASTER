import { randomUUID } from "crypto";
import { env } from "../../config/env";
import { IFiscalProvider } from "./IFiscalProvider";

class MockFiscalProvider implements IFiscalProvider {
    public readonly name = "mock";
    public async issue(): Promise<{ externalId: string; fiscalNumber: string; receiptUrl: null }> {
        const id = randomUUID();
        return { externalId: id, fiscalNumber: `DEV-${id.slice(0, 8)}`, receiptUrl: null };
    }
}

class ExternalFiscalProvider implements IFiscalProvider {
    public readonly name = "external";
    public async issue(): Promise<never> { throw new Error("Real eFiscalization adapter is not configured yet."); }
}

export function createFiscalProvider(): IFiscalProvider {
    return env.FISCAL_PROVIDER === "mock" ? new MockFiscalProvider() : new ExternalFiscalProvider();
}
