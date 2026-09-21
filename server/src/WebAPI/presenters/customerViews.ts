import { FiscalReceiptRecord } from "../../Domain/repositories/IFiscalReceiptRepository";
import { ShipmentWithEvents } from "../../Domain/models/Shipment";
import { PaymentView } from "../../Services/PaymentService";
import { RefundView } from "../../Services/RefundService";

export function customerPaymentView(
    payment: PaymentView | null
) {
    if (!payment) {
        return null;
    }

    return {
        paymentId: payment.paymentId,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt
    };
}

export function customerRefundView(
    refund: RefundView
) {
    return {
        refundId: refund.refundId,
        orderId: refund.orderId,
        operation: refund.operation,
        itemsAmount: refund.itemsAmount,
        shippingAmount: refund.shippingAmount,
        amount: refund.amount,
        currency: refund.currency,
        reason: refund.reason,
        status: refund.status,
        completedAt: refund.completedAt,
        createdAt: refund.createdAt,
        updatedAt: refund.updatedAt,
        items: refund.items.map((item) => ({
            orderItemId: item.orderItemId,
            sku: item.sku,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice
        }))
    };
}

export function customerFiscalView(
    receipt: FiscalReceiptRecord
) {
    return {
        id: receipt.id,
        orderId: receipt.orderId,
        refundId: receipt.refundId,
        type: receipt.type,
        fiscalNumber: receipt.fiscalNumber,
        receiptUrl: receipt.receiptUrl,
        amount: receipt.amount,
        currency: receipt.currency,
        status: receipt.status,
        issuedAt: receipt.issuedAt,
        createdAt: receipt.createdAt,
        updatedAt: receipt.updatedAt
    };
}

export function customerShipmentView(
    value: ShipmentWithEvents
) {
    return {
        shipment: {
            id: value.shipment.id,
            orderId: value.shipment.orderId,
            carrier: value.shipment.carrier,
            trackingNumber: value.shipment.trackingNumber,
            trackingUrl: value.shipment.trackingUrl,
            status: value.shipment.status,
            shippedAt: value.shipment.shippedAt,
            deliveredAt: value.shipment.deliveredAt,
            cancelledAt: value.shipment.cancelledAt,
            createdAt: value.shipment.createdAt,
            updatedAt: value.shipment.updatedAt
        },
        events: value.events.map((event) => ({
            status: event.status,
            description: event.description,
            location: event.location,
            occurredAt: event.occurredAt,
            createdAt: event.createdAt
        }))
    };
}
