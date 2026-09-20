import { createHash, randomUUID } from "crypto";
import { env } from "../../config/env";
import {
    FiscalIssueInput,
    FiscalIssueResult,
    IFiscalProvider
} from "./IFiscalProvider";

class MockFiscalProvider implements IFiscalProvider {
    public readonly name = "mock";

    public async issueSale(input: FiscalIssueInput): Promise<FiscalIssueResult> {
        return this.issue("SALE", input);
    }

    public async issueRefund(input: FiscalIssueInput): Promise<FiscalIssueResult> {
        return this.issue("REFUND", input);
    }

    private async issue(
        prefix: "SALE" | "REFUND",
        input: FiscalIssueInput
    ): Promise<FiscalIssueResult> {
        const stable = createHash("sha256")
            .update(`${prefix}:${input.idempotencyKey}`)
            .digest("hex")
            .slice(0, 16)
            .toUpperCase();

        return {
            externalId: `mock-${randomUUID()}`,
            fiscalNumber: `DEV-${prefix}-${stable}`,
            receiptUrl: null
        };
    }
}

class ExternalFiscalProvider implements IFiscalProvider {
    public readonly name = "external";

    public async issueSale(_input: FiscalIssueInput): Promise<never> {
        throw new Error(
            "Real Serbian eFiscalization adapter is not configured yet. " +
            "Connect the merchant's approved ESIR/PFR provider before production."
        );
    }

    public async issueRefund(_input: FiscalIssueInput): Promise<never> {
        throw new Error(
            "Real Serbian eFiscalization refund adapter is not configured yet."
        );
    }
}

export function createFiscalProvider(): IFiscalProvider {
    if (env.FISCAL_PROVIDER === "mock") {
        return new MockFiscalProvider();
    }

    return new ExternalFiscalProvider();
}
