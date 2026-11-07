import { PoolConnection, ResultSetHeader } from "mysql2/promise";
import { EmailOutboxStatus, EmailTemplate } from "../Domain/enums/Email";
import { Order } from "../Domain/models/Order";
import { OrderItem } from "../Domain/models/OrderItem";
import { Shipment } from "../Domain/models/Shipment";
import { ShipmentStatus } from "../Domain/enums/Shipping";
import { IEmailOutboxRepository } from "../Domain/repositories/IEmailOutboxRepository";
import { EmailMessage } from "../Integrations/email/IEmailProvider";
import { env } from "../config/env";
import { encryptSecret, sha256 } from "../utils/security";

export class EmailService {
    public constructor(
        private outbox: IEmailOutboxRepository
    ) {}

    public async sendContactMessage(
        input: { name: string; email: string; phone: string; message: string },
        idempotencyKey: string
    ): Promise<void> {
        const recipient = env.CONTACT_NOTIFICATION_EMAIL;
        if (!recipient) throw new Error("Contact recipient is not configured.");
        const dedupeKey = `contact/${sha256(JSON.stringify([recipient, idempotencyKey, input]))}`;
        await this.enqueue(
            EmailTemplate.CONTACT_MESSAGE,
            recipient,
            dedupeKey,
            {
                to: recipient,
                replyTo: input.email,
                subject: `Kontakt forma — ${input.name}`,
                text: `Nova poruka sa kontakt forme\n\nIme: ${input.name}\nEmail: ${input.email}\nTelefon: ${input.phone || "Nije naveden"}\n\n${input.message}`,
                html: this.layout("Nova poruka sa kontakt forme", `
                    <p><strong>Ime:</strong> ${this.escape(input.name)}</p>
                    <p><strong>Email:</strong> ${this.escape(input.email)}</p>
                    <p><strong>Telefon:</strong> ${this.escape(input.phone || "Nije naveden")}</p>
                    <p style="white-space:pre-wrap">${this.escape(input.message)}</p>
                    <p>Koristite Reply / Odgovori da odgovorite pošiljaocu. Podaci pošiljaoca nisu verifikovani.</p>
                `)
            }
        );
    }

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

    public async sendAdminLoginCode(
        email: string,
        code: string,
        userId: number
    ): Promise<void> {
        await this.enqueue(
            EmailTemplate.EMAIL_VERIFICATION,
            email,
            `admin-login-code/${userId}/${sha256(`${code}|${Date.now()}`)}`,
            {
                to: email,
                subject: "AnglingMaster admin kod za prijavu",
                text:
                    `Vaš kod za admin prijavu je: ${code}\n\n` +
                    "Kod važi 10 minuta i može da se iskoristi samo jednom. " +
                    "Ako niste pokušali da se prijavite, promenite admin lozinku i proverite aktivne sesije.",
                html: this.layout(
                    "Kod za admin prijavu",
                    `
                    <p>Unesite sledeći kod da završite prijavu u AnglingMaster admin panel:</p>
                    <p style="font-size:32px;font-weight:800;letter-spacing:8px;margin:24px 0;">${this.escape(code)}</p>
                    <p class="muted">Kod važi 10 minuta i može da se iskoristi samo jednom.</p>
                    <p class="muted">Ako niste pokušali da se prijavite, promenite admin lozinku i proverite aktivne sesije.</p>
                    `
                )
            }
        );
    }

    public async sendWholesaleInvitation(email: string, token: string, connection: PoolConnection): Promise<void> {
        const url = new URL("/b2b/aktivacija", env.CLIENT_ORIGIN);
        url.searchParams.set("token", token);
        const link = url.toString();
        await this.enqueue(EmailTemplate.PASSWORD_RESET, email, `b2b-invitation/${sha256(token)}`, {
            to: email, subject: "Vaš AnglingMaster veleprodajni nalog",
            text: `Odobren vam je B2B nalog. Postavite lozinku: ${link}\nLink važi 24 sata i može da se iskoristi jednom.`,
            html: this.layout("Dobrodošli u AnglingMaster veleprodaju", `<p>Odobren vam je B2B nalog. Postavite svoju lozinku, zatim se prijavite na postojeći sajt.</p>${this.button("Postavi lozinku", link)}<p>Link važi 24 sata i može da se iskoristi jednom.</p>`)
        }, connection);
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
        order: Order,
        items: OrderItem[] = [],
        connection?: PoolConnection
    ): Promise<void> {
        const total = this.money(order.totalAmount, order.currency);
        const subtotal = this.money(order.subtotal, order.currency);
        const shipping = this.money(order.shippingCost, order.currency) + (order.wholesale ? " (dogovorena B2B dostava)" : "");
        const address = this.deliveryAddress(order);
        const itemsText = this.itemsText(items, order.currency) + this.wholesaleText(order);
        const itemsHtml = this.itemsHtml(items, order.currency) + this.wholesaleHtml(order);
        const accessText = this.orderAccessText(order);
        const accessHtml = this.orderAccessHtml(order);

        await this.enqueue(
            EmailTemplate.ORDER_CREATED,
            order.customerEmail,
            `order-created/${order.orderNumber}`,
            {
                to: order.customerEmail,
                subject: `Porudžbina ${order.orderNumber} je primljena`,
                text:
                    `Poštovani ${order.customerName},\n\n` +
                    `Primili smo vašu porudžbinu ${order.orderNumber}.\n` +
                    "Status: porudžbina je primljena i evidentirana.\n\n" +
                    `${itemsText ? `Artikli:\n${itemsText}\n\n` : ""}` +
                    `Međuzbir: ${subtotal}\n` +
                    `Dostava: ${shipping}\n` +
                    `Ukupno: ${total}\n` +
                    `Plaćanje: ${this.paymentMethodText(order.paymentMethod)}\n` +
                    `Isporuka: ${address}\n` +
                    `${accessText}` +
                    this.supportText(),
                html: this.layout(
                    `Porudžbina ${order.orderNumber} je primljena`,
                    `
                    <p>Poštovani <strong>${this.escape(order.customerName)}</strong>,</p>
                    <p>Hvala na porudžbini. Evidentirali smo je pod brojem <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    ${itemsHtml}
                    ${this.summaryTable([
                        ["Međuzbir", subtotal],
                        ["Dostava", shipping],
                        ["Ukupno", total, true]
                    ])}
                    <p style="margin:20px 0 0;line-height:1.6;">
                        <strong>Plaćanje:</strong> ${this.escape(this.paymentMethodText(order.paymentMethod))}<br>
                        <strong>Isporuka:</strong> ${this.escape(address)}
                    </p>
                    ${accessHtml}
                    ${this.supportHtml()}
                    `
                )
            },
            connection
        );
    }

    private wholesaleText(order: Order): string {
        const b = order.wholesale;
        if (!b) return "";
        return `\nB2B firma: ${b.company.companyName} · PIB ${b.company.pib} · MB ${b.company.registrationNumber}\nAdresa firme: ${b.company.address}, ${b.company.city}, ${b.company.postalCode}\n` + b.packs.map(p => `${p.count} × ${p.mode === "mixed" ? "Mešoviti" : "Fiksni"} paket (${p.size} kom/paket): ` + p.contents.map(c => `${c.quantity} × ${c.productName} [${c.sku}]`).join(", ")).join("\n");
    }
    private wholesaleHtml(order: Order): string {
        return order.wholesale ? `<p style="white-space:pre-wrap">${this.escape(this.wholesaleText(order))}</p>` : "";
    }

    public async sendOrderApproved(
        order: Order,
        connection?: PoolConnection
    ): Promise<void> {
        const orderUrl = this.orderUrl(order);

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `order-approved/${order.orderNumber}`,
            {
                to: order.customerEmail,
                subject: `Porudžbina ${order.orderNumber} je odobrena`,
                text:
                    `Porudžbina ${order.orderNumber} je odobrena i prosleđena u obradu.` +
                    this.optionalTextLink(orderUrl) +
                    this.supportText(),
                html: this.layout(
                    "Porudžbina je odobrena",
                    `
                    <p>Vaša porudžbina <strong>${this.escape(order.orderNumber)}</strong> je odobrena.</p>
                    <p>Porudžbina je prosleđena u obradu. Sledeće obaveštenje o dostavi dobićete kada pošiljka bude poslata i dobije broj za praćenje.</p>
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
                    ${this.supportHtml()}
                    `
                )
            },
            connection
        );
    }

    public async sendAdminOrderCreated(
        order: Order,
        items: OrderItem[] = [],
        connection?: PoolConnection
    ): Promise<void> {
        const recipient = env.ADMIN_ORDER_NOTIFICATION_EMAIL;
        if (!recipient) return;

        const adminUrl = new URL("/admin/porudzbine", env.CLIENT_ORIGIN);
        adminUrl.searchParams.set("order", String(order.id));
        const total = this.money(order.totalAmount, order.currency);
        const address = this.deliveryAddress(order);
        const itemsText = this.itemsText(items, order.currency) + this.wholesaleText(order);
        const itemsHtml = this.itemsHtml(items, order.currency) + this.wholesaleHtml(order);

        await this.enqueue(
            EmailTemplate.ORDER_CREATED,
            recipient,
            `admin-order-created/${order.orderNumber}`,
            {
                to: recipient,
                subject: `Nova porudžbina ${order.orderNumber} — ${total}`,
                text:
                    `Nova porudžbina ${order.orderNumber}.\n` +
                    `Kupac: ${order.customerName}\n` +
                    `Email: ${order.customerEmail}\n` +
                    `Telefon: ${order.customerPhone}\n` +
                    `Isporuka: ${address}\n` +
                    `Plaćanje: ${this.paymentMethodText(order.paymentMethod)}\n` +
                    `${itemsText ? `Artikli:\n${itemsText}\n` : ""}` +
                    `Ukupno: ${total}\n` +
                    `Admin: ${adminUrl.toString()}`,
                html: this.layout(
                    `Nova porudžbina ${order.orderNumber}`,
                    `
                    <p>Primljena je nova porudžbina.</p>
                    <p style="line-height:1.7;">
                        <strong>Kupac:</strong> ${this.escape(order.customerName)}<br>
                        <strong>Email:</strong> ${this.escape(order.customerEmail)}<br>
                        <strong>Telefon:</strong> ${this.escape(order.customerPhone)}<br>
                        <strong>Isporuka:</strong> ${this.escape(address)}<br>
                        <strong>Plaćanje:</strong> ${this.escape(this.paymentMethodText(order.paymentMethod))}
                    </p>
                    ${itemsHtml}
                    <p style="font-size:18px;margin:20px 0;"><strong>Ukupno: ${this.escape(total)}</strong></p>
                    ${this.button("Otvori porudžbinu u adminu", adminUrl.toString())}
                    `
                )
            },
            connection
        );
    }

    public async sendPaymentPaid(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order);

        await this.enqueue(
            EmailTemplate.PAYMENT_PAID,
            order.customerEmail,
            `payment-paid/${order.orderNumber}`,
            {
                to: order.customerEmail,
                subject: `Plaćanje potvrđeno: ${order.orderNumber}`,
                text:
                    `Plaćanje za porudžbinu ${order.orderNumber} je potvrđeno.\n` +
                    `Iznos: ${this.money(order.totalAmount, order.currency)}\n` +
                    this.optionalTextLink(orderUrl),
                html: this.layout(
                    "Plaćanje je potvrđeno",
                    `
                    <p>Uspešno je potvrđeno plaćanje porudžbine <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    <p>Iznos: <strong>${this.escape(this.money(order.totalAmount, order.currency))}</strong></p>
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
                    `
                )
            }
        );
    }

    public async sendPaymentFailed(
        order: Order
    ): Promise<void> {
        const orderUrl = this.orderUrl(order);

        await this.enqueue(
            EmailTemplate.PAYMENT_FAILED,
            order.customerEmail,
            `payment-failed/${order.orderNumber}/${order.paymentStatus}`,
            {
                to: order.customerEmail,
                subject: `Plaćanje nije uspelo: ${order.orderNumber}`,
                text:
                    `Plaćanje za porudžbinu ${order.orderNumber} nije uspešno završeno.` +
                    this.optionalTextLink(orderUrl),
                html: this.layout(
                    "Plaćanje nije završeno",
                    `
                    <p>Plaćanje za porudžbinu <strong>${this.escape(order.orderNumber)}</strong> nije uspešno završeno.</p>
                    <p>Ako i dalje želite proizvode, proverite status porudžbine i pokušajte ponovo ako je plaćanje još dostupno.</p>
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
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
        const orderUrl = this.orderUrl(order);
        const instructions = order.paymentMethod === "card"
            ? "Vreme kada će sredstva biti vidljiva na kartici zavisi od banke izdavaoca kartice."
            : "Ručni povraćaj sredstava je potvrđen. Za dodatne informacije obratite se našoj podršci.";

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `refund-succeeded/${order.orderNumber}/${refundId}`,
            {
                to: order.customerEmail,
                subject: `Povraćaj sredstava: ${order.orderNumber}`,
                text:
                    `Povraćaj sredstava za porudžbinu ${order.orderNumber} je odobren.\n` +
                    `Iznos: ${this.money(amount, order.currency)}\n${instructions}` +
                    this.optionalTextLink(orderUrl),
                html: this.layout(
                    "Povraćaj sredstava je odobren",
                    `
                    <p>Odobren je povraćaj sredstava za porudžbinu <strong>${this.escape(order.orderNumber)}</strong>.</p>
                    <p>Iznos povraćaja: <strong>${this.escape(this.money(amount, order.currency))}</strong></p>
                    <p class="muted">${this.escape(instructions)}</p>
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
                    `
                )
            }
        );
    }

    public async sendOrderStatus(
        order: Order,
        connection?: PoolConnection
    ): Promise<void> {
        // "processing" is an internal workflow state. Customers already receive
        // the explicit approval email, so do not send a redundant status email.
        if (order.status === "processing") {
            return;
        }

        const orderUrl = this.orderUrl(order);
        const statusText = this.orderStatusText(order.status);

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `order-status/${order.orderNumber}/${order.status}`,
            {
                to: order.customerEmail,
                subject: `Porudžbina ${order.orderNumber}: ${statusText}`,
                text:
                    `Status porudžbine ${order.orderNumber}: ${statusText}.` +
                    this.optionalTextLink(orderUrl),
                html: this.layout(
                    "Promena statusa porudžbine",
                    `
                    <p>Porudžbina <strong>${this.escape(order.orderNumber)}</strong> sada ima status:</p>
                    <p><strong>${this.escape(statusText)}</strong></p>
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
                    `
                )
            },
            connection
        );
    }

    public async sendShipmentUpdate(
        order: Order,
        shipment: Shipment,
        eventId: number
    ): Promise<void> {
        if (shipment.status === ShipmentStatus.LABEL_CREATED) {
            return;
        }

        const orderUrl = this.orderUrl(order);
        const trackingLine = shipment.trackingUrl
            ? `\nPraćenje: ${shipment.trackingUrl}`
            : "";
        const statusText = this.shipmentStatusText(shipment.status);

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            order.customerEmail,
            `shipment-status/${shipment.id}/${eventId}`,
            {
                to: order.customerEmail,
                subject: `Dostava ${order.orderNumber}: ${statusText}`,
                text:
                    `Status dostave za porudžbinu ${order.orderNumber}: ${statusText}.\n` +
                    `Kurirska služba: ${shipment.carrier}\n` +
                    `Broj za praćenje: ${shipment.trackingNumber}${trackingLine}` +
                    this.optionalTextLink(orderUrl),
                html: this.layout(
                    "Promena statusa dostave",
                    `
                    <p>Porudžbina <strong>${this.escape(order.orderNumber)}</strong> ima novu informaciju o dostavi.</p>
                    <p>Status: <strong>${this.escape(statusText)}</strong></p>
                    <p>Kurirska služba: <strong>${this.escape(shipment.carrier)}</strong><br>
                    Broj za praćenje: <strong>${this.escape(shipment.trackingNumber)}</strong></p>
                    ${shipment.trackingUrl ? this.button("Prati pošiljku", shipment.trackingUrl) : ""}
                    ${this.optionalButton("Pregled porudžbine", orderUrl)}
                    ${this.guestOrderNote(order)}
                    `
                )
            }
        );
    }

    public async sendPaymentReconciliationAlert(
        email: string,
        unresolvedCount: number
    ): Promise<void> {
        const dashboardUrl = new URL(
            "/admin/reconciliation",
            env.CLIENT_ORIGIN
        ).toString();
        const fiveMinuteBucket = Math.floor(Date.now() / (5 * 60 * 1000));

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            email,
            `payment-reconciliation-alert/${sha256(email).slice(0, 24)}/${fiveMinuteBucket}`,
            {
                to: email,
                subject: "HITNO: plaćanje zahteva refund/reconciliation",
                text:
                    `${unresolvedCount} payment reconciliation job(s) trenutno zahteva admin proveru.\n` +
                    `Otvori admin panel: ${dashboardUrl}\n\n` +
                    "Ne zatvaraj incident dok refund nije potvrđen i reconciliation job označen kao resolved.",
                html: this.layout(
                    "Plaćanje zahteva admin proveru",
                    `
                    <p><strong>${unresolvedCount}</strong> payment reconciliation job(s) trenutno zahteva proveru.</p>
                    <p>Ovo može značiti da je banka potvrdila uplatu nakon što je porudžbina otkazana ili je stock rezervacija već oslobođena.</p>
                    ${this.button("Otvori reconciliation", dashboardUrl)}
                    <p class="muted">Incident nije završen dok refund nije potvrđen i job označen kao resolved.</p>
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

    public async sendEmailChangeConfirmation(
        newEmail: string,
        token: string
    ): Promise<void> {
        const url = new URL(
            "/confirm-email-change",
            env.CLIENT_ORIGIN
        );
        url.searchParams.set("token", token);

        const link = url.toString();

        await this.enqueue(
            EmailTemplate.EMAIL_VERIFICATION,
            newEmail,
            `email-change-confirm/${sha256(token)}`,
            {
                to: newEmail,
                subject: "Potvrdite novu AnglingMaster email adresu",
                text:
                    `Potvrdite novu email adresu otvaranjem sledećeg linka: ${link}\n\n` +
                    "Link važi 60 minuta. Ako niste tražili ovu promenu, ignorišite poruku.",
                html: this.layout(
                    "Potvrda nove email adrese",
                    `
                    <p>Primili smo zahtev da ova adresa postane nova email adresa vašeg AnglingMaster naloga.</p>
                    ${this.button("Potvrdi novu email adresu", link)}
                    <p class="muted">Link važi 60 minuta. Ako niste tražili ovu promenu, ignorišite poruku.</p>
                    `
                )
            }
        );
    }

    public async sendEmailChangedNotice(
        oldEmail: string,
        newEmail: string
    ): Promise<void> {
        await this.enqueue(
            EmailTemplate.EMAIL_VERIFICATION,
            oldEmail,
            `email-changed/${sha256(`${oldEmail}|${newEmail}`)}`,
            {
                to: oldEmail,
                subject: "AnglingMaster email adresa je promenjena",
                text:
                    `Email adresa vašeg AnglingMaster naloga promenjena je na ${newEmail}.\n\n` +
                    "Ako ovo niste uradili vi, odmah kontaktirajte podršku.",
                html: this.layout(
                    "Email adresa je promenjena",
                    `
                    <p>Email adresa vašeg AnglingMaster naloga promenjena je na <strong>${this.escape(newEmail)}</strong>.</p>
                    <p>Ako ovo niste uradili vi, odmah kontaktirajte podršku.</p>
                    `
                )
            }
        );
    }

    public async sendPasswordChangedNotice(
        email: string
    ): Promise<void> {
        await this.enqueue(
            EmailTemplate.PASSWORD_RESET,
            email,
            `password-changed/${sha256(`${email}|${Date.now()}`)}`,
            {
                to: email,
                subject: "AnglingMaster lozinka je promenjena",
                text:
                    "Lozinka vašeg AnglingMaster naloga je promenjena. Sve postojeće prijave su odjavljene.\n\n" +
                    "Ako ovo niste uradili vi, odmah pokrenite reset lozinke i kontaktirajte podršku.",
                html: this.layout(
                    "Lozinka je promenjena",
                    `
                    <p>Lozinka vašeg AnglingMaster naloga je promenjena.</p>
                    <p>Sve postojeće prijave su odjavljene.</p>
                    <p>Ako ovo niste uradili vi, odmah pokrenite reset lozinke i kontaktirajte podršku.</p>
                    `
                )
            }
        );
    }

    public async sendAccountDeactivatedNotice(
        email: string
    ): Promise<void> {
        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            email,
            `account-deactivated/${sha256(`${email}|${Date.now()}`)}`,
            {
                to: email,
                subject: "AnglingMaster nalog je deaktiviran",
                text:
                    "Vaš AnglingMaster nalog je deaktiviran i sve aktivne prijave su odjavljene.\n\n" +
                    "Ako deaktivaciju niste zatražili vi, kontaktirajte podršku.",
                html: this.layout(
                    "Nalog je deaktiviran",
                    `
                    <p>Vaš AnglingMaster nalog je deaktiviran.</p>
                    <p>Sve aktivne prijave su odjavljene.</p>
                    <p>Ako deaktivaciju niste zatražili vi, kontaktirajte podršku.</p>
                    `
                )
            }
        );
    }


    public async sendAdminAccountStatusNotice(
        email: string,
        isActive: boolean
    ): Promise<void> {
        const statusText = isActive ? "ponovo aktiviran" : "deaktiviran";

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            email,
            `admin-account-status/${sha256(email)}/${isActive}/${Date.now()}`,
            {
                to: email,
                subject: `AnglingMaster nalog je ${statusText}`,
                text:
                    `Administrator je ${statusText} vaš AnglingMaster nalog.\n\n` +
                    "Ako očekujete drugačiji status naloga, kontaktirajte podršku.",
                html: this.layout(
                    "Promena statusa naloga",
                    `
                    <p>Administrator je <strong>${this.escape(statusText)}</strong> vaš AnglingMaster nalog.</p>
                    <p>Ako očekujete drugačiji status naloga, kontaktirajte podršku.</p>
                    `
                )
            }
        );
    }

    public async sendAdminRoleChangedNotice(
        email: string,
        role: string
    ): Promise<void> {
        const roleText = role === "admin" ? "administrator" : "korisnik";

        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            email,
            `admin-role-changed/${sha256(email)}/${role}/${Date.now()}`,
            {
                to: email,
                subject: "Promenjena je uloga AnglingMaster naloga",
                text:
                    `Administrator je promenio ulogu vašeg AnglingMaster naloga na: ${roleText}.\n\n` +
                    "Sve postojeće prijave su opozvane i potrebno je ponovo se prijaviti.",
                html: this.layout(
                    "Promena uloge naloga",
                    `
                    <p>Administrator je promenio ulogu vašeg AnglingMaster naloga na <strong>${this.escape(roleText)}</strong>.</p>
                    <p>Sve postojeće prijave su opozvane i potrebno je ponovo se prijaviti.</p>
                    `
                )
            }
        );
    }

    public async sendAdminSessionsRevokedNotice(
        email: string
    ): Promise<void> {
        await this.enqueue(
            EmailTemplate.ORDER_STATUS,
            email,
            `admin-sessions-revoked/${sha256(email)}/${Date.now()}`,
            {
                to: email,
                subject: "AnglingMaster sesije su opozvane",
                text:
                    "Administrator je opozvao aktivne prijave vašeg AnglingMaster naloga. Potrebno je ponovo se prijaviti.\n\n" +
                    "Ako ovo niste očekivali, kontaktirajte podršku.",
                html: this.layout(
                    "Aktivne prijave su opozvane",
                    `
                    <p>Administrator je opozvao aktivne prijave vašeg AnglingMaster naloga.</p>
                    <p>Potrebno je ponovo se prijaviti.</p>
                    <p>Ako ovo niste očekivali, kontaktirajte podršku.</p>
                    `
                )
            }
        );
    }

    private async enqueue(
        template: EmailTemplate,
        recipient: string,
        dedupeKey: string,
        message: EmailMessage,
        connection?: PoolConnection
    ): Promise<void> {
        const normalizedRecipient = recipient.trim().toLowerCase();

        if (
            !normalizedRecipient ||
            normalizedRecipient.length > 320 ||
            !this.isEmailAddress(normalizedRecipient)
        ) {
            throw new Error("Invalid email recipient.");
        }

        if (!dedupeKey || dedupeKey.length > 160) {
            throw new Error("Invalid email dedupe key.");
        }

        const subject = message.subject.trim();
        const text = message.text.trim();

        if (
            (message.replyTo !== undefined && (
                message.replyTo.length > 254 || !this.isEmailAddress(message.replyTo) || /[,;"]/.test(message.replyTo)
            )) ||
            !subject ||
            subject.length > 250 ||
            /[\r\n]/.test(subject) ||
            !text ||
            text.length > 100_000 ||
            (message.html !== undefined && message.html.length > 250_000)
        ) {
            throw new Error("Invalid email message.");
        }

        const normalizedMessage: EmailMessage = {
            ...message,
            to: normalizedRecipient,
            subject,
            text
        };

        const outboxInput = {
            recipient: normalizedRecipient,
            template,
            encryptedPayload: encryptSecret(JSON.stringify(normalizedMessage)),
            dedupeKey,
            maxAttempts: 8
        };

        if (connection) {
            await connection.query<ResultSetHeader>(
                `
                INSERT INTO email_outbox
                (
                    recipient,
                    template,
                    encrypted_payload,
                    dedupe_key,
                    status,
                    max_attempts
                )
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    email_outbox_id = email_outbox_id
                `,
                [
                    outboxInput.recipient,
                    outboxInput.template,
                    outboxInput.encryptedPayload,
                    outboxInput.dedupeKey,
                    EmailOutboxStatus.PENDING,
                    outboxInput.maxAttempts
                ]
            );
            return;
        }

        await this.outbox.enqueue(outboxInput);
    }

    private isEmailAddress(value: string): boolean {
        return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) &&
            !/[\r\n]/.test(value);
    }

    private orderUrl(order: Order): string | null {
        if (order.userId === null) {
            return null;
        }

        const url = new URL("/nalog/porudzbine", env.CLIENT_ORIGIN);
        url.searchParams.set("order", order.orderNumber);
        return url.toString();
    }

    private optionalTextLink(url: string | null): string {
        return url ? `\nPregled porudžbine: ${url}` : "";
    }

    private optionalButton(label: string, url: string | null): string {
        return url ? this.button(label, url) : "";
    }

    private guestOrderNote(order: Order): string {
        if (order.userId !== null) {
            return "";
        }

        return `<p style="font-size:13px;color:#666;line-height:1.6;margin-top:20px;">Sačuvajte broj porudžbine <strong>${this.escape(order.orderNumber)}</strong>. O svim važnim promenama statusa obavestićemo vas emailom.</p>`;
    }

    private orderAccessText(order: Order): string {
        const url = this.orderUrl(order);

        if (url) {
            return `\nPregled porudžbine: ${url}\n`;
        }

        return `\nSačuvajte broj porudžbine ${order.orderNumber}. O važnim promenama statusa obavestićemo vas emailom.\n`;
    }

    private orderAccessHtml(order: Order): string {
        const url = this.orderUrl(order);

        if (url) {
            return this.button("Pregled porudžbine", url);
        }

        return this.guestOrderNote(order);
    }

    private paymentMethodText(method: string): string {
        return method === "cash" ? "Pouzećem" : "Kartično plaćanje";
    }

    private deliveryAddress(order: Order): string {
        if (order.shippingMethod === "store") {
            return "Preuzimanje u prodavnici";
        }

        return [order.addressLine, order.postalCode, order.city, order.countryCode]
            .filter((value): value is string => Boolean(value?.trim()))
            .join(", ") || "Adresa nije dostupna";
    }

    private money(value: string, currency: string): string {
        const numeric = Number(value);

        if (!Number.isFinite(numeric)) {
            return `${value} ${currency}`;
        }

        return `${new Intl.NumberFormat("sr-RS", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(numeric)} ${currency}`;
    }

    private itemsText(items: OrderItem[], currency: string): string {
        return items
            .map((item) => {
                const lineTotal = Number(item.unitPrice) * item.quantity;
                const total = Number.isFinite(lineTotal)
                    ? this.money(lineTotal.toFixed(2), currency)
                    : this.money(item.unitPrice, currency);
                return `${item.quantity} × ${item.productName} (${item.sku}) — ${total}`;
            })
            .join("\n");
    }

    private itemsHtml(items: OrderItem[], currency: string): string {
        if (items.length === 0) {
            return "";
        }

        const rows = items.map((item) => {
            const lineTotal = Number(item.unitPrice) * item.quantity;
            const total = Number.isFinite(lineTotal)
                ? this.money(lineTotal.toFixed(2), currency)
                : this.money(item.unitPrice, currency);

            return `
                <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #eee;vertical-align:top;">
                        <strong>${this.escape(item.productName)}</strong><br>
                        <span style="font-size:12px;color:#777;">${this.escape(item.sku)}</span>
                    </td>
                    <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:center;vertical-align:top;white-space:nowrap;">${item.quantity} ×</td>
                    <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right;vertical-align:top;white-space:nowrap;">${this.escape(total)}</td>
                </tr>`;
        }).join("");

        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:22px 0;">${rows}</table>`;
    }

    private summaryTable(rows: Array<[string, string, boolean?]>): string {
        const html = rows.map(([label, value, strong]) => `
            <tr>
                <td style="padding:6px 0;${strong ? "font-weight:700;font-size:17px;" : ""}">${this.escape(label)}</td>
                <td style="padding:6px 0;text-align:right;${strong ? "font-weight:700;font-size:17px;" : ""}">${this.escape(value)}</td>
            </tr>`).join("");

        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:18px 0;">${html}</table>`;
    }

    private supportText(): string {
        return env.EMAIL_REPLY_TO
            ? `\nZa pitanja odgovorite na ovaj email ili pišite na ${env.EMAIL_REPLY_TO}.`
            : "";
    }

    private supportHtml(): string {
        if (!env.EMAIL_REPLY_TO) {
            return "";
        }

        return `<p style="font-size:13px;color:#666;line-height:1.6;margin-top:24px;">Za pitanja odgovorite na ovaj email ili pišite na <strong>${this.escape(env.EMAIL_REPLY_TO)}</strong>.</p>`;
    }

    private shipmentStatusText(status: ShipmentStatus): string {
        const labels: Record<ShipmentStatus, string> = {
            [ShipmentStatus.LABEL_CREATED]: "pripremljena za slanje",
            [ShipmentStatus.IN_TRANSIT]: "u transportu",
            [ShipmentStatus.OUT_FOR_DELIVERY]: "kod kurira za isporuku",
            [ShipmentStatus.DELIVERED]: "isporučena",
            [ShipmentStatus.EXCEPTION]: "zabeležen je problem u dostavi",
            [ShipmentStatus.RETURNED]: "vraćena pošiljaocu",
            [ShipmentStatus.CANCELLED]: "otkazana"
        };

        return labels[status];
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
