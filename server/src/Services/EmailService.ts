import { EmailTemplate } from "../Domain/enums/Email";
import { Order } from "../Domain/models/Order";
import { IEmailOutboxRepository } from "../Domain/repositories/IEmailOutboxRepository";
import { EmailMessage } from "../Integrations/email/IEmailProvider";
import { env } from "../config/env";
import { encryptSecret, sha256 } from "../utils/security";

export class EmailService {
    public constructor(
        private outbox: IEmailOutboxRepository
    ) {}

    public async sendVerification(
        email: string,
        token: string
    ): Promise<void> {
        const url = new URL("/verify-email", env.CLIENT_ORIGIN);
        url.searchParams.set("token", token);

        const link = url.toString();

        await this.enqueue(
            EmailTemplate.EMAIL_VERIFICATION,
            email,
            `email-verification/${sha256(token)}`,
            {
                to: email,
                subject: "Potvrdite AnglingMaster email adresu",
                text:
                    `Potvrdite svoju email adresu otvaranjem sledećeg linka: ${link}\n\n` +
                    "Link važi 24 sata. Ako niste napravili nalog, ignorišite ovu poruku.",
                html: this.layout(
                    "Potvrda email adrese",
                    `
                    <p>Potvrdite svoju email adresu kako biste završili podešavanje AnglingMaster naloga.</p>
                    ${this.button("Potvrdi email", link)}
                    <p class="muted">Link važi 24 sata. Ako niste napravili nalog, ignorišite ovu poruku.</p>
                    `
                )
            }
        );
    }

    public async sendPasswordReset(
        email: string,
        token: string
    ): Promise<void> {
        const url = new URL("/reset-password", env.CLIENT_ORIGIN);
        url.searchParams.set("token", token);

        const link = url.toString();

        await this.enqueue(
            EmailTemplate.PASSWORD_RESET,
            email,
            `password-reset/${sha256(token)}`,
            {
                to: email,
                subject: "Promena AnglingMaster lozinke",
                text:
                    `Za promenu lozinke otvorite: ${link}\n\n` +
                    "Link važi 60 minuta. Ako niste tražili promenu lozinke, ignorišite ovu poruku.",
                html: this.layout(
                    "Promena lozinke",
                    `
                    <p>Primili smo zahtev za promenu lozinke vašeg AnglingMaster naloga.</p>
                    ${this.button("Promeni lozinku", link)}
                    <p class="muted">Link važi 60 minuta. Ako niste tražili promenu lozinke, ignorišite ovu poruku.</p>
                    `
                )
            }
        );
    }

    public async sendOrderCreated(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order.id);
        const total = `${order.totalAmount} ${order.currency}`;

        await this.enqueue(
            EmailTemplate.ORDER_CREATED,
            order.customerEmail,
            `order-created/${order.orderNumber}`,
            {
                to: order.customerEmail,
                subject: `Primljena porudžbina ${order.orderNumber}`,
                text:
                    `Porudžbina ${order.orderNumber} je primljena.\n` +
                    `Ukupno: ${total}\n` +
                    `Status: ${order.status}\n` +
                    `Pregled: ${orderUrl}`,
                html: this.layout(
                    "Porudžbina je primljena",
                    `
                    <p>Primili smo vašu porudžbinu <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    <p>Ukupan iznos: <strong>${this.escape(total)}</strong></p>
                    ${this.button("Pregled porudžbine", orderUrl)}
                    `
                )
            }
        );
    }

    public async sendPaymentPaid(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order.id);

        await this.enqueue(
            EmailTemplate.PAYMENT_PAID,
            order.customerEmail,
            `payment-paid/${order.orderNumber}`,
            {
                to: order.customerEmail,
                subject: `Plaćanje potvrđeno: ${order.orderNumber}`,
                text:
                    `Plaćanje za porudžbinu ${order.orderNumber} je potvrđeno.\n` +
                    `Iznos: ${order.totalAmount} ${order.currency}\n` +
                    `Pregled: ${orderUrl}`,
                html: this.layout(
                    "Plaćanje je potvrđeno",
                    `
                    <p>Uspešno je potvrđeno plaćanje porudžbine <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    <p>Iznos: <strong>${this.escape(`${order.totalAmount} ${order.currency}`)}</strong></p>
                    ${this.button("Pregled porudžbine", orderUrl)}
                    `
                )
            }
        );
    }

    public async sendPaymentFailed(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order.id);

        await this.enqueue(
            EmailTemplate.PAYMENT_FAILED,
            order.customerEmail,
            `payment-failed/${order.orderNumber}/${order.paymentStatus}`,
            {
                to: order.customerEmail,
                subject: `Plaćanje nije uspelo: ${order.orderNumber}`,
                text:
                    `Plaćanje za porudžbinu ${order.orderNumber} nije uspešno završeno.\n` +
                    `Pregled: ${orderUrl}`,
                html: this.layout(
                    "Plaćanje nije završeno",
                    `
                    <p>Plaćanje za porudžbinu <strong>${this.escape(order.orderNumber)}</strong> nije uspešno završeno.</p>
                    <p>Ako i dalje želite proizvode, proverite status porudžbine i pokušajte ponovo ako je plaćanje još dostupno.</p>
                    ${this.button("Pregled porudžbine", orderUrl)}
                    `
                )
            }
        );
    }

    public async sendRefundSucceeded(
        order: Order,
        amount: string,
        refundId: number
    ): Promise<void> {
        const orderUrl = this.orderUrl(order.id);

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `refund-succeeded/${order.orderNumber}/${refundId}`,
            {
                to: order.customerEmail,
                subject: `Povraćaj sredstava: ${order.orderNumber}`,
                text:
                    `Povraćaj sredstava za porudžbinu ${order.orderNumber} je odobren.\n` +
                    `Iznos: ${amount} ${order.currency}\n` +
                    `Pregled: ${orderUrl}`,
                html: this.layout(
                    "Povraćaj sredstava je odobren",
                    `
                    <p>Odobren je povraćaj sredstava za porudžbinu <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    <p>Iznos povraćaja: <strong>${this.escape(`${amount} ${order.currency}`)}</strong></p>
                    <p class="muted">Vreme kada će sredstva biti vidljiva na kartici zavisi od banke izdavaoca kartice.</p>
                    ${this.button("Pregled porudžbine", orderUrl)}
                    `
                )
            }
        );
    }

    public async sendOrderStatus(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order.id);
        const statusText = this.orderStatusText(order.status);

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `order-status/${order.orderNumber}/${order.status}`,
            {
                to: order.customerEmail,
                subject: `Porudžbina ${order.orderNumber}: ${statusText}`,
                text:
                    `Status porudžbine ${order.orderNumber}: ${statusText}.\n` +
                    `Pregled: ${orderUrl}`,
                html: this.layout(
                    "Promena statusa porudžbine",
                    `
                    <p>Porudžbina <strong>${this.escape(order.orderNumber)}</strong> sada ima status:</p>
                    <p><strong>${this.escape(statusText)}</strong></p>
                    ${this.button("Pregled porudžbine", orderUrl)}
                    `
                )
            }
        );
    }

    public async sendFiscalReceipt(
        email: string,
        orderNumber: string,
        fiscalNumber: string,
        receiptUrl: string | null
    ): Promise<void> {
        const safeReceiptUrl = receiptUrl?.trim() || null;
        const textLink = safeReceiptUrl
            ? `\nFiskalni račun: ${safeReceiptUrl}`
            : "";

        await this.enqueue(
            EmailTemplate.FISCAL_RECEIPT,
            email,
            `fiscal-receipt/${orderNumber}/${fiscalNumber}`,
            {
                to: email,
                subject: `Fiskalni račun: ${orderNumber}`,
                text:
                    `Fiskalni račun za porudžbinu ${orderNumber}: ${fiscalNumber}.${textLink}`,
                html: this.layout(
                    "Fiskalni račun",
                    `
                    <p>Fiskalni račun za porudžbinu <strong>${this.escape(orderNumber)}</strong> je izdat.</p>
                    <p>Broj računa: <strong>${this.escape(fiscalNumber)}</strong></p>
                    ${safeReceiptUrl ? this.button("Otvori fiskalni račun", safeReceiptUrl) : ""}
                    `
                )
            }
        );
    }

    private async enqueue(
        template: EmailTemplate,
        recipient: string,
        dedupeKey: string,
        message: EmailMessage
    ): Promise<void> {
        const normalizedRecipient = recipient.trim().toLowerCase();

        if (!normalizedRecipient || normalizedRecipient.length > 320) {
            throw new Error("Invalid email recipient.");
        }

        if (!dedupeKey || dedupeKey.length > 160) {
            throw new Error("Invalid email dedupe key.");
        }

        await this.outbox.enqueue({
            recipient: normalizedRecipient,
            template,
            encryptedPayload: encryptSecret(JSON.stringify(message)),
            dedupeKey,
            maxAttempts: 8
        });
    }

    private orderUrl(orderId: number): string {
        return new URL(`/account/orders/${orderId}`, env.CLIENT_ORIGIN).toString();
    }

    private orderStatusText(status: string): string {
        const labels: Record<string, string> = {
            pending: "na čekanju",
            confirmed: "potvrđena",
            processing: "u obradi",
            shipped: "poslata",
            delivered: "isporučena",
            cancelled: "otkazana"
        };

        return labels[status] ?? status;
    }

    private layout(title: string, content: string): string {
        return `<!doctype html>
<html lang="sr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${this.escape(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;color:#222;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f4;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border-radius:10px;padding:32px;">
<tr><td>
<h1 style="font-size:24px;margin:0 0 20px;">${this.escape(title)}</h1>
${content}
<hr style="border:0;border-top:1px solid #e5e5e5;margin:28px 0;">
<p style="font-size:12px;color:#666;margin:0;">AnglingMaster — automatska transakciona poruka.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
    }

    private button(label: string, url: string): string {
        return `<p style="margin:24px 0;"><a href="${this.escape(url)}" style="display:inline-block;padding:12px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px;">${this.escape(label)}</a></p>`;
    }

    private escape(value: string): string {
        return value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }
}
