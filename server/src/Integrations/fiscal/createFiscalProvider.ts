import { createHash, randomUUID } from "crypto";
import { readFileSync } from "fs";
import { env } from "../../config/env";
import {
    FiscalIssueInput,
    FiscalIssueResult,
    IFiscalProvider
} from "./IFiscalProvider";
import { TaxCoreFiscalProvider } from "./TaxCoreFiscalProvider";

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
            receiptUrl: null,
            providerIssuedAt: new Date().toISOString()
        };
    }
}

export function createFiscalProvider(): IFiscalProvider {
    if (env.FISCAL_PROVIDER === "mock") {
        return new MockFiscalProvider();
    }

    if (
        !env.FISCAL_VSDC_BASE_URL ||
        !env.FISCAL_VSDC_PFX_PATH ||
        !env.FISCAL_VSDC_PFX_PASSWORD ||
        !env.FISCAL_VSDC_PAC ||
        !env.FISCAL_CASHIER_ID ||
        !env.FISCAL_POS_NUMBER
    ) {
        throw new Error(
            "TaxCore V-SDC fiscal provider is missing required configuration."
        );
    }

    let pfx: Buffer;

    try {
        pfx = readFileSync(env.FISCAL_VSDC_PFX_PATH);
    } catch (error) {
        throw new Error(
            `Unable to read FISCAL_VSDC_PFX_PATH: ${
                error instanceof Error ? error.message : "unknown file error"
            }`
        );
    }

    if (pfx.length === 0) {
        throw new Error("FISCAL_VSDC_PFX_PATH points to an empty file.");
    }

    return new TaxCoreFiscalProvider({
        vsdcBaseUrl: env.FISCAL_VSDC_BASE_URL,
        pfx,
        pfxPassword: env.FISCAL_VSDC_PFX_PASSWORD,
        pac: env.FISCAL_VSDC_PAC,
        cashier: env.FISCAL_CASHIER_ID,
        posNumber: env.FISCAL_POS_NUMBER,
        requestTimeoutMs: env.FISCAL_VSDC_TIMEOUT_MS
    });
}
