import { IEmailProvider } from "../Integrations/email/IEmailProvider";
import { Order } from "../Domain/models/Order";
import { env } from "../config/env";

export class EmailService {
    public constructor(
        private provider: IEmailProvider
    ) {}

    public async sendVerification(
        email: string,
        token: string
    ): Promise<void> {
        const url = new URL(
            "/verify-email",
            env.CLIENT_ORIGIN
        );

        url.searchParams.set(
            "token",
            token
        );

        await this.provider.send({
            to: email,
            subject: "Verify your AnglingMaster email",
            text: `Verify your email: ${url.toString()}`
        });
    }

    public async sendPasswordReset(
        email: string,
        token: string
    ): Promise<void> {
        const url = new URL(
            "/reset-password",
            env.CLIENT_ORIGIN
        );

        url.searchParams.set(
            "token",
            token
        );

        await this.provider.send({
            to: email,
            subject: "Reset your AnglingMaster password",
            text: `Reset your password: ${url.toString()}`
        });
    }

    public async sendOrderCreated(
        order: Order
    ): Promise<void> {
        await this.provider.send({
            to: order.customerEmail,
            subject: `Order ${order.orderNumber} received`,
            text:
                `Order ${order.orderNumber} received. ` +
                `Total: ${order.totalAmount} ${order.currency}.`
        });
    }

    public async sendPaymentPaid(
        order: Order
    ): Promise<void> {
        await this.provider.send({
            to: order.customerEmail,
            subject: `Payment confirmed: ${order.orderNumber}`,
            text:
                `Payment for order ${order.orderNumber} ` +
                `has been confirmed.`
        });
    }

    public async sendOrderStatus(
        order: Order
    ): Promise<void> {
        await this.provider.send({
            to: order.customerEmail,
            subject:
                `Order ${order.orderNumber}: ${order.status}`,
            text:
                `Your order status is ${order.status}.`
        });
    }

    public async sendFiscalReceipt(
        email: string,
        orderNumber: string,
        fiscalNumber: string,
        receiptUrl: string | null
    ): Promise<void> {
        const receiptLink = receiptUrl
            ? ` ${receiptUrl}`
            : "";

        await this.provider.send({
            to: email,
            subject: `Fiscal receipt: ${orderNumber}`,
            text:
                `Fiscal receipt ${fiscalNumber}.` +
                receiptLink
        });
    }
}