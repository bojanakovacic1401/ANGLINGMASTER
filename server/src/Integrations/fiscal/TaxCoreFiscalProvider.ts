import { createHash } from "crypto";
import https from "https";
import {
    FiscalIssueInput,
    FiscalIssueResult,
    FiscalProviderError,
    IFiscalProvider
} from "./IFiscalProvider";

type TaxCoreInvoiceResult = Record<string, unknown> & {
    invoiceNumber?: unknown;
    verificationUrl?: unknown;
    sdcDateTime?: unknown;
    totalAmount?: unknown;
    messages?: unknown;
};

type TaxCoreHttpResult = {
    status: number;
    body: Record<string, unknown>;
    rawBody: string;
};

export type TaxCoreFiscalProviderConfig = {
    vsdcBaseUrl: string;
    pfx: Buffer;
    pfxPassword: string;
    pac: string;
    cashier: string;
    posNumber: string;
    requestTimeoutMs?: number;
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export class TaxCoreFiscalProvider implements IFiscalProvider {
    public readonly name = "taxcore-vsdc";
    private readonly invoiceUrl: URL;
    private readonly timeoutMs: number;

    public constructor(
        private readonly config: TaxCoreFiscalProviderConfig
    ) {
        this.invoiceUrl = this.buildInvoiceUrl(config.vsdcBaseUrl);
        this.timeoutMs = config.requestTimeoutMs ?? 15_000;
    }

    public issueSale(input: FiscalIssueInput): Promise<FiscalIssueResult> {
        return this.issue("Sale", input);
    }

    public issueRefund(input: FiscalIssueInput): Promise<FiscalIssueResult> {
        if (!input.referencedFiscalNumber) {
            throw new FiscalProviderError(
                "TaxCore refund requires the original SDC invoice number.",
                false
            );
        }

        if (!input.buyerId?.trim()) {
            throw new FiscalProviderError(
                "TaxCore refund requires buyer identification (buyerId).",
                false
            );
        }

        return this.issue("Refund", input);
    }

    private async issue(
        transactionType: "Sale" | "Refund",
        input: FiscalIssueInput
    ): Promise<FiscalIssueResult> {
        this.validateInput(input);

        const requestId = this.requestId(input.idempotencyKey);

        if (input.referencedFiscalNumber && input.referencedFiscalNumber.length > 50) {
            throw new FiscalProviderError(
                "Referenced fiscal number exceeds the TaxCore 50-character limit.",
                false
            );
        }

        // If this application-level idempotency key has already reached the SDC,
        // return the signed invoice instead of creating a duplicate on a retry.
        if (input.recoveryLookupFirst) {
            const recovered = await this.tryRecover(requestId, input);
            if (recovered) {
                return recovered;
            }
        }

        const body = this.buildRequest(transactionType, input);

        try {
            const response = await this.requestJson(
                "POST",
                this.invoiceUrl,
                requestId,
                body
            );

            if (!this.isSuccessful(response.status)) {
                throw this.httpError("create invoice", response);
            }

            return this.parseInvoiceResult(response.body, input);
        } catch (error) {
            if (error instanceof FiscalProviderError && !error.retryable) {
                throw error;
            }

            // A POST can succeed at V-SDC while the connection dies before the
            // response arrives. TaxCore explicitly provides GET-by-RequestId for
            // this recovery case, so always check before allowing a retry.
            try {
                const recovered = await this.tryRecover(requestId, input);
                if (recovered) {
                    return recovered;
                }
            } catch (recoveryError) {
                if (
                    recoveryError instanceof FiscalProviderError &&
                    !recoveryError.retryable
                ) {
                    throw recoveryError;
                }
            }

            if (error instanceof FiscalProviderError) {
                throw error;
            }

            throw new FiscalProviderError(
                `TaxCore V-SDC request failed: ${this.errorMessage(error)}`,
                true
            );
        }
    }

    private buildRequest(
        transactionType: "Sale" | "Refund",
        input: FiscalIssueInput
    ): Record<string, unknown> {
        const request: Record<string, unknown> = {
            dateAndTimeOfIssue: new Date().toISOString(),
            cashier: this.config.cashier,
            invoiceType: "Normal",
            transactionType,
            payment: [
                {
                    amount: this.decimal(input.amount, "fiscal amount"),
                    paymentType: input.paymentMethod === "card"
                        ? "Card"
                        : input.paymentMethod === "transfer"
                            ? "WireTransfer"
                            : "Cash"
                }
            ],
            invoiceNumber: this.config.posNumber,
            options: {
                omitQRCodeGen: "1",
                omitTextualRepresentation: "0"
            },
            items: input.items.map((item) => ({
                name: this.lineName(item.sku, item.name),
                quantity: item.quantity,
                labels: [item.taxLabel],
                unitPrice: this.decimal(item.unitPrice, "unit price"),
                totalAmount: this.decimal(item.totalAmount, "line total")
            }))
        };

        if (input.buyerId?.trim()) {
            request.buyerId = input.buyerId.trim();
        }

        if (transactionType === "Refund") {
            request.referentDocumentNumber = input.referencedFiscalNumber;

            if (input.referencedFiscalIssuedAt) {
                request.referentDocumentDT = input.referencedFiscalIssuedAt;
            }
        }

        return request;
    }

    private async tryRecover(
        requestId: string,
        input: FiscalIssueInput
    ): Promise<FiscalIssueResult | null> {
        const lookupUrl = new URL(
            `${this.invoiceUrl.pathname.replace(/\/$/, "")}/${encodeURIComponent(requestId)}`,
            this.invoiceUrl
        );
        lookupUrl.search = "";
        lookupUrl.hash = "";

        let response: TaxCoreHttpResult;

        try {
            response = await this.requestJson(
                "GET",
                lookupUrl,
                requestId
            );
        } catch (error) {
            throw new FiscalProviderError(
                `TaxCore recovery lookup failed: ${this.errorMessage(error)}`,
                true
            );
        }

        // TaxCore uses 204/404 to mean that no signed invoice exists yet.
        // Handle those before the generic 2xx branch so an empty 204 response
        // is not parsed as a completed fiscal invoice.
        if (response.status === 404 || response.status === 204) {
            return null;
        }

        if (this.isSuccessful(response.status)) {
            return this.parseInvoiceResult(response.body, input);
        }

        throw this.httpError("invoice recovery lookup", response);
    }

    private requestJson(
        method: "GET" | "POST",
        url: URL,
        requestId: string,
        body?: Record<string, unknown>
    ): Promise<TaxCoreHttpResult> {
        return new Promise((resolve, reject) => {
            const payload = body ? Buffer.from(JSON.stringify(body), "utf8") : null;

            const request = https.request(
                url,
                {
                    method,
                    pfx: this.config.pfx,
                    passphrase: this.config.pfxPassword,
                    rejectUnauthorized: true,
                    headers: {
                        "Accept": "application/json",
                        "Accept-Language": "sr-Latn-RS;sr-Cyrl-RS;en-US",
                        "PAC": this.config.pac,
                        "RequestId": requestId,
                        ...(payload
                            ? {
                                "Content-Type": "application/json",
                                "Content-Length": String(payload.byteLength)
                            }
                            : {})
                    }
                },
                (response) => {
                    const chunks: Buffer[] = [];
                    let bytes = 0;

                    response.on("data", (chunk: Buffer | string) => {
                        const buffer = Buffer.isBuffer(chunk)
                            ? chunk
                            : Buffer.from(chunk);

                        bytes += buffer.byteLength;

                        if (bytes > MAX_RESPONSE_BYTES) {
                            request.destroy(
                                new Error("TaxCore response exceeded the size limit.")
                            );
                            return;
                        }

                        chunks.push(buffer);
                    });

                    response.on("end", () => {
                        const rawBody = Buffer.concat(chunks).toString("utf8");
                        const status = response.statusCode ?? 0;
                        let parsed: Record<string, unknown> = {};

                        if (rawBody.trim()) {
                            try {
                                const value = JSON.parse(rawBody) as unknown;
                                if (value && typeof value === "object" && !Array.isArray(value)) {
                                    parsed = value as Record<string, unknown>;
                                }
                            } catch {
                                // Error responses are not guaranteed to be JSON.
                            }
                        }

                        resolve({ status, body: parsed, rawBody });
                    });
                }
            );

            request.setTimeout(this.timeoutMs, () => {
                request.destroy(new Error("TaxCore V-SDC request timed out."));
            });

            request.on("error", reject);

            if (payload) {
                request.write(payload);
            }

            request.end();
        });
    }

    private parseInvoiceResult(
        raw: Record<string, unknown>,
        input: FiscalIssueInput
    ): FiscalIssueResult {
        const result = raw as TaxCoreInvoiceResult;
        const invoiceNumber = this.stringValue(result.invoiceNumber);
        const verificationUrl = this.stringValue(result.verificationUrl);
        const sdcDateTime = this.stringValue(result.sdcDateTime);

        if (!invoiceNumber) {
            throw new FiscalProviderError(
                "TaxCore response does not contain an SDC invoice number.",
                true
            );
        }

        if (!verificationUrl) {
            throw new FiscalProviderError(
                "TaxCore response does not contain a verification URL.",
                true
            );
        }

        if (!sdcDateTime || Number.isNaN(Date.parse(sdcDateTime))) {
            throw new FiscalProviderError(
                "TaxCore response does not contain a valid SDC date/time.",
                true
            );
        }

        const responseTotal = this.numberValue(result.totalAmount);
        const expectedTotal = this.decimal(input.amount, "fiscal amount");

        if (
            responseTotal !== null &&
            Math.abs(responseTotal - expectedTotal) > 0.005
        ) {
            throw new FiscalProviderError(
                "TaxCore response total does not match the requested fiscal amount.",
                false
            );
        }

        return {
            externalId: invoiceNumber,
            fiscalNumber: invoiceNumber,
            receiptUrl: verificationUrl,
            providerIssuedAt: sdcDateTime
        };
    }

    private httpError(
        operation: string,
        response: TaxCoreHttpResult
    ): FiscalProviderError {
        const details =
            this.stringValue(response.body.message) ??
            this.stringValue(response.body.messages) ??
            this.stringValue(response.body.error) ??
            this.truncate(response.rawBody, 300) ??
            "No error details returned.";

        const retryable =
            response.status === 408 ||
            response.status === 425 ||
            response.status === 429 ||
            response.status >= 500 ||
            response.status === 0;

        return new FiscalProviderError(
            `TaxCore ${operation} failed (${response.status}): ${details}`,
            retryable
        );
    }

    private validateInput(input: FiscalIssueInput): void {
        if (input.currency !== "RSD") {
            throw new FiscalProviderError(
                "TaxCore fiscalization currently supports RSD orders only.",
                false
            );
        }

        if (!input.items.length) {
            throw new FiscalProviderError(
                "TaxCore invoice must contain at least one item.",
                false
            );
        }

        if (input.buyerId) {
            const buyerId = input.buyerId.trim();

            if (buyerId.length > 20 || /[\r\n]/.test(buyerId)) {
                throw new FiscalProviderError(
                    "TaxCore buyerId exceeds the allowed format or 20-character limit.",
                    false
                );
            }
        }

        for (const item of input.items) {
            if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
                throw new FiscalProviderError(
                    "TaxCore item quantity must be positive.",
                    false
                );
            }

            if (!item.taxLabel.trim()) {
                throw new FiscalProviderError(
                    "TaxCore item is missing a tax label.",
                    false
                );
            }
        }
    }

    private requestId(idempotencyKey: string): string {
        return createHash("sha256")
            .update(`anglingmaster-taxcore:${idempotencyKey}`, "utf8")
            .digest("hex")
            .slice(0, 32);
    }

    private buildInvoiceUrl(raw: string): URL {
        const url = new URL(raw);

        if (url.protocol !== "https:") {
            throw new Error("TaxCore V-SDC URL must use HTTPS.");
        }

        const cleanPath = url.pathname.replace(/\/+$/, "");

        if (!cleanPath.endsWith("/api/v3/invoices")) {
            url.pathname = `${cleanPath}/api/v3/invoices`.replace(/\/+/g, "/");
        }

        url.search = "";
        url.hash = "";
        return url;
    }

    private lineName(sku: string, name: string): string {
        const cleanSku = sku.trim();
        const cleanName = name.trim();
        const combined = cleanSku
            ? `${cleanSku} | ${cleanName}`
            : cleanName;

        return combined.slice(0, 2048);
    }

    private decimal(value: string, label: string): number {
        if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
            throw new FiscalProviderError(
                `Invalid ${label} for TaxCore.`,
                false
            );
        }

        const parsed = Number(value);

        if (!Number.isFinite(parsed) || parsed < 0) {
            throw new FiscalProviderError(
                `Invalid ${label} for TaxCore.`,
                false
            );
        }

        return parsed;
    }

    private stringValue(value: unknown): string | null {
        return typeof value === "string" && value.trim()
            ? value.trim()
            : null;
    }

    private numberValue(value: unknown): number | null {
        if (typeof value === "number" && Number.isFinite(value)) {
            return value;
        }

        if (typeof value === "string" && value.trim()) {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
        }

        return null;
    }

    private truncate(value: string, max: number): string | null {
        const clean = value.trim();
        return clean ? clean.slice(0, max) : null;
    }

    private isSuccessful(status: number): boolean {
        return status >= 200 && status < 300;
    }

    private errorMessage(error: unknown): string {
        return error instanceof Error
            ? error.message
            : "Unknown TaxCore error.";
    }
}
